-- Saved drinks and the drink list's order (docs/superpowers/specs/2026-12-30-cafe-guide-redesign-design.md
-- §7.3, §7.4 and §8). It adds the drink_wishlist table, removes a saved row when its drink is
-- rated, carries saved rows through a drink merge, and appends the columns the Drinks page
-- filters and orders by to drink_ranks. Additive and idempotent: safe to run twice.
-- Once it is applied, do not rerun 20261112000000_cafe_read_perf.sql: it stops with "cannot drop
-- columns from view" and changes nothing.
--
-- The owner applies this by hand in the Supabase SQL editor, as one file, BEFORE the later slices
-- of the redesign that read the new table or columns are merged. Nothing falls back for a missing
-- column.

-- === 1. saved drinks ===
create table if not exists public.drink_wishlist (
  user_id uuid not null references public.profiles (id) on delete cascade,
  drink_id uuid not null references public.drinks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, drink_id)
);

-- The primary key leads with user_id; the cascade and the merge look up by drink.
create index if not exists drink_wishlist_drink_id_idx on public.drink_wishlist (drink_id);

alter table public.drink_wishlist enable row level security;

revoke all on public.drink_wishlist from anon, authenticated;
grant select, insert, delete on public.drink_wishlist to authenticated;

drop policy if exists "saved drinks are viewable by their owner" on public.drink_wishlist;
create policy "saved drinks are viewable by their owner"
  on public.drink_wishlist for select
  to authenticated
  using (auth.uid () = user_id);

-- Statuses are spelled out because a person can read their own pending drinks, which are not
-- yet on the site and so cannot be saved.
drop policy if exists "people save listed drinks for themselves" on public.drink_wishlist;
create policy "people save listed drinks for themselves"
  on public.drink_wishlist for insert
  to authenticated
  with check (
    auth.uid () = user_id
    and exists (
      select 1
      from public.drinks d
      join public.cafes c on c.id = d.cafe_id
      where d.id = drink_wishlist.drink_id
        and d.status = 'approved' and d.merged_into is null
        and c.status = 'approved' and c.merged_into is null
    )
  );

drop policy if exists "saved drinks are deletable by their owner" on public.drink_wishlist;
create policy "saved drinks are deletable by their owner"
  on public.drink_wishlist for delete
  to authenticated
  using (auth.uid () = user_id);

drop trigger if exists drink_wishlist_stamp_created_at on public.drink_wishlist;
create trigger drink_wishlist_stamp_created_at before insert on public.drink_wishlist
for each row execute function public.stamp_created_at ();

drop trigger if exists audit_drink_wishlist on public.drink_wishlist;
create trigger audit_drink_wishlist
after insert or update or delete on public.drink_wishlist
for each row execute function public.audit_row_change ();

-- === 2. rating a drink takes it off the list ===
-- Definer-rights so it works whoever inserts the review. A failure here is only warned about:
-- a leftover saved row is harmless, a lost rating is not.
create or replace function public.clear_saved_drink () returns trigger language plpgsql
security definer set search_path = '' as $$
begin
  begin
    delete from public.drink_wishlist where user_id = new.user_id and drink_id = new.drink_id;
  exception when others then
    raise warning 'Could not clear a saved drink: %', sqlerrm;
  end;
  return null;
end;
$$;

revoke execute on function public.clear_saved_drink () from public, anon, authenticated;

drop trigger if exists reviews_clear_saved_drink on public.reviews;
create trigger reviews_clear_saved_drink
after insert on public.reviews
for each row when (new.drink_id is not null and new.user_id is not null)
execute function public.clear_saved_drink ();

-- === 3. merging a drink keeps what people saved ===
-- As before, plus the saved rows: those whose owner had not also saved the survivor move to it,
-- keeping their date, and the rest are dropped.
create or replace function internal.merge_drink_into (duplicate uuid, keep uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  kept_name text;
begin
  select name into kept_name from public.drinks where id = keep;

  update public.reviews set drink_id = keep where drink_id = duplicate;
  update public.notifications set drink_id = keep where drink_id = duplicate;
  update public.drink_wishlist w
  set drink_id = keep
  where w.drink_id = duplicate
    and not exists (
      select 1 from public.drink_wishlist k where k.user_id = w.user_id and k.drink_id = keep
    );
  delete from public.drink_wishlist where drink_id = duplicate;
  update public.drinks
  set tea_product_id = coalesce(
    tea_product_id, (select tea_product_id from public.drinks where id = duplicate)
  )
  where id = keep;
  update public.drinks set merged_into = keep where merged_into = duplicate;

  update public.drinks
  set
    status = 'rejected',
    reviewed_at = now(),
    merged_into = keep,
    review_note = 'Duplicate of ' || kept_name
  where id = duplicate;
end;
$$;

revoke execute on function internal.merge_drink_into (uuid, uuid) from public, anon, authenticated;

-- === 4. drink_ranks: area filter and list order ===
-- Columns are only appended, so the top lists and similar drinks keep their order and grants.
-- The drink list orders by qualifies, has_taster, list_score, list_count, list_priced, name,
-- drink_id (all descending but the last two). list_score and list_count are zero until a drink
-- qualifies, so one or two community ratings move nothing; list_priced puts priced drinks first
-- among the rest only.
create or replace view public.drink_ranks
with (security_invoker = false) as
select
  d.id as drink_id,
  d.cafe_id,
  c.city_slug,
  d.base,
  d.style,
  d.name,
  (g.taster_count >= 1 or g.community_count >= 3) as qualifies,
  (g.taster_count > 0) as has_taster,
  coalesce(case when g.taster_count > 0 then g.taster_avg else g.community_avg end, 0)
    as rank_score,
  (case when g.taster_count > 0 then g.taster_count else g.community_count end)::integer
    as rank_count,
  c.area,
  case
    when g.taster_count > 0 then g.taster_avg
    when g.community_count >= 3 then g.community_avg
    else 0
  end as list_score,
  (case
    when g.taster_count > 0 then g.taster_count
    when g.community_count >= 3 then g.community_count
    else 0
  end)::integer as list_count,
  (g.taster_count >= 1 or g.community_count >= 3 or d.price is not null) as list_priced
from public.drinks d
join public.cafes c on c.id = d.cafe_id and c.status = 'approved' and c.merged_into is null
join public.drink_ratings g on g.drink_id = d.id
where d.status = 'approved' and d.merged_into is null;

revoke all on public.drink_ranks from anon, authenticated;
grant select on public.drink_ranks to anon, authenticated;
