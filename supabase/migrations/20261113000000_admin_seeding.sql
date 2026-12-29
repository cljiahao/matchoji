-- Admin seeding: approve a café with its drinks, rename and move pending submissions, and drop
-- the "iced latte" style (serving already says hot or iced). Idempotent: safe to run twice.
--
-- The owner applies this by hand in the Supabase SQL editor, before the app deploy, because the
-- app calls approve_cafe_with_drinks and no longer knows the iced_latte style.

-- === 1. serving alone carries temperature ===
-- Existing rows first: the tighter check below would refuse them.
update public.drinks set style = 'latte', serving = 'iced' where style = 'iced_latte';

alter table public.drinks drop constraint if exists drinks_style_check;
alter table public.drinks
add constraint drinks_style_check check (style in ('latte', 'straight', 'float', 'other'));

-- === 2. a pending submission's slug follows its name ===
-- An approved slug never changes, because the link may already be posted. The row's own slug
-- is left out of the collision check so a re-save does not number it.
create or replace function public.set_cafe_slug () returns trigger language plpgsql
security definer set search_path = '' as $$
declare
  base text := coalesce(
    nullif(public.slugify (new.name || ' ' || coalesce(new.area, '')), ''), 'cafe'
  );
  candidate text := base;
  n integer := 1;
begin
  -- Two simultaneous writes of one name would otherwise both pick the same free slug.
  perform pg_advisory_xact_lock (hashtext ('cafe-slug:' || base));
  while exists (select 1 from public.cafes where slug = candidate and id <> new.id) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;

create or replace function public.set_drink_slug () returns trigger language plpgsql
security definer set search_path = '' as $$
declare
  base text := coalesce(nullif(public.slugify (new.name), ''), 'drink');
  candidate text := base;
  n integer := 1;
begin
  perform pg_advisory_xact_lock (hashtext ('drink-slug:' || new.cafe_id::text || ':' || base));
  while exists (
    select 1 from public.drinks
    where cafe_id = new.cafe_id and slug = candidate and id <> new.id
  ) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  new.slug := candidate;
  return new;
end;
$$;

revoke execute on function public.set_cafe_slug () from public, anon, authenticated;
revoke execute on function public.set_drink_slug () from public, anon, authenticated;

drop trigger if exists cafes_rename_slug on public.cafes;
create trigger cafes_rename_slug before update of name, area on public.cafes
for each row
when (
  old.status = 'pending'
  and (new.name is distinct from old.name or new.area is distinct from old.area)
)
execute function public.set_cafe_slug ();

drop trigger if exists drinks_rename_slug on public.drinks;
create trigger drinks_rename_slug before update of name on public.drinks
for each row
when (old.status = 'pending' and new.name is distinct from old.name)
execute function public.set_drink_slug ();

-- === 3. rejecting a café rejects the drinks waiting under it ===
-- They could never be approved, and their adders would otherwise hear nothing. The status
-- change sends each of them the reason through drinks_notify_review.
create or replace function public.review_cafe (cafe uuid, decision text, note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin ();
  if decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected.' using errcode = '22023';
  end if;
  if exists (select 1 from public.cafes where id = cafe and merged_into is not null) then
    raise exception 'This café was merged into another one and cannot be reviewed.'
      using errcode = '22023';
  end if;
  begin
    update public.cafes
    set status = decision, reviewed_at = now(), review_note = nullif(btrim(note), '')
    where id = cafe;
  exception when unique_violation then
    raise exception 'Another live café already has this name and area.' using errcode = '23505';
  end;
  if not found then
    raise exception 'No such café.' using errcode = 'P0002';
  end if;
  if decision = 'rejected' then
    update public.drinks
    set status = 'rejected', reviewed_at = now(), review_note = nullif(btrim(note), '')
    where cafe_id = cafe and status = 'pending' and merged_into is null;
  end if;
end;
$$;

revoke execute on function public.review_cafe (uuid, text, text) from public, anon;
grant execute on function public.review_cafe (uuid, text, text) to authenticated;

-- === 4. approve a pending café with its drinks, all or nothing ===
-- The caller names the drinks, so one suggested after the admin's page loaded is never
-- approved unseen: it stays in the queue. Any failure rolls the whole call back.
create or replace function public.approve_cafe_with_drinks (cafe uuid, drink_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  item uuid;
begin
  perform public.require_admin ();
  perform 1 from public.cafes
  where id = cafe and status = 'pending' and merged_into is null
  for update;
  if not found then
    raise exception 'This café is no longer waiting for review.' using errcode = '22023';
  end if;
  perform public.review_cafe (cafe, 'approved');
  foreach item in array coalesce(drink_ids, '{}'::uuid[]) loop
    -- Locked, so a second admin's reject or merge cannot land between the check and the review.
    perform 1 from public.drinks
    where id = item and cafe_id = cafe and status = 'pending' and merged_into is null
    for update;
    if not found then
      raise exception 'A drink in this list is no longer waiting at this café. Reload and try again.'
        using errcode = '22023';
    end if;
    perform public.review_drink (item, 'approved');
  end loop;
end;
$$;

revoke execute on function public.approve_cafe_with_drinks (uuid, uuid[]) from public, anon;
grant execute on function public.approve_cafe_with_drinks (uuid, uuid[]) to authenticated;

-- === 5. a pending café's city can be corrected ===
-- Only while pending: drink prices are read in the city's currency, and an approved café is
-- already listed under its city.
create or replace function public.update_cafe (cafe uuid, fields jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  allowed text[] := array[
    'name', 'city_slug', 'area', 'address', 'lat', 'lng', 'instagram_handle', 'website_url'
  ];
  unknown text;
  new_name text;
  new_lat numeric;
  new_lng numeric;
  new_city text;
  old_city text;
  old_status text;
begin
  perform public.require_admin ();
  if jsonb_typeof(fields) is distinct from 'object' then
    raise exception 'Fields must be an object.' using errcode = '22023';
  end if;
  select k into unknown from jsonb_object_keys (fields) k where k <> all (allowed) limit 1;
  if unknown is not null then
    raise exception 'Cannot edit %.', unknown using errcode = '22023';
  end if;
  if fields ? 'name' then
    new_name := btrim(fields ->> 'name');
    if new_name is null or char_length(new_name) not between 1 and 120 then
      raise exception 'Name must be 1 to 120 characters.' using errcode = '22023';
    end if;
  end if;
  if fields ? 'lat' then
    new_lat := internal.json_number (fields, 'lat');
    if new_lat not between -90 and 90 then
      raise exception 'lat must be between -90 and 90.' using errcode = '22023';
    end if;
  end if;
  if fields ? 'lng' then
    new_lng := internal.json_number (fields, 'lng');
    if new_lng not between -180 and 180 then
      raise exception 'lng must be between -180 and 180.' using errcode = '22023';
    end if;
  end if;
  select city_slug, status into old_city, old_status
  from public.cafes where id = cafe for update;
  if not found then
    raise exception 'No such café.' using errcode = 'P0002';
  end if;
  new_city := old_city;
  if fields ? 'city_slug' then
    new_city := fields ->> 'city_slug';
    if not exists (select 1 from public.cities where slug = new_city) then
      raise exception 'That city is not listed.' using errcode = '22023';
    end if;
    if new_city <> old_city and old_status <> 'pending' then
      raise exception 'The city cannot be changed after review.' using errcode = '22023';
    end if;
  end if;
  begin
    update public.cafes
    set
      name = case when fields ? 'name' then new_name else name end,
      city_slug = new_city,
      area = case when fields ? 'area' then nullif(btrim(fields ->> 'area'), '') else area end,
      address = case when fields ? 'address' then nullif(btrim(fields ->> 'address'), '') else address end,
      lat = case when fields ? 'lat' then new_lat::double precision else lat end,
      lng = case when fields ? 'lng' then new_lng::double precision else lng end,
      instagram_handle = case
        when fields ? 'instagram_handle' then nullif(btrim(fields ->> 'instagram_handle'), '')
        else instagram_handle
      end,
      website_url = case
        when fields ? 'website_url' then nullif(btrim(fields ->> 'website_url'), '')
        else website_url
      end
    where id = cafe;
  exception
    when unique_violation then
      raise exception 'Another live café already has this name and area.' using errcode = '23505';
    when check_violation then
      raise exception 'That value is not allowed for this café.' using errcode = '22023';
  end;
  if new_city <> old_city then
    update public.drinks
    set currency = (select currency from public.cities where slug = new_city)
    where cafe_id = cafe;
  end if;
end;
$$;

revoke execute on function public.update_cafe (uuid, jsonb) from public, anon;
grant execute on function public.update_cafe (uuid, jsonb) to authenticated;
