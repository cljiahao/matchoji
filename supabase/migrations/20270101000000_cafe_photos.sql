-- One main photo per café (docs/superpowers/specs/2026-12-31-cafe-photos-design.md §7). The file
-- lives in the product-images bucket under cafes/<cafe id>/; this table records which one and who
-- to credit. Additive and idempotent: safe to run twice.
--
-- The owner applies this by hand in the Supabase SQL editor. The site works before it is applied:
-- it shows no café photos, and the admin control says the database update is needed.

create table if not exists public.cafe_photos (
  cafe_id uuid primary key references public.cafes (id) on delete cascade,
  -- Only a file in this café's own folder, so a row can never point at another entity's photo.
  path text not null check (
    path ~ (
      '^cafes/' || cafe_id::text ||
      '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
    )
  ),
  credit text not null check (char_length(btrim(credit, E' \t\r\n')) between 1 and 200),
  updated_at timestamptz not null default now()
);

alter table public.cafe_photos enable row level security;

revoke all on public.cafe_photos from anon, authenticated;
grant select on public.cafe_photos to anon, authenticated;
grant insert, update, delete on public.cafe_photos to authenticated;

-- The subquery runs under the reader's own rules on cafes, so a photo shows exactly where its
-- café does. Policies anon evaluates must not call is_admin(), which anon cannot execute.
drop policy if exists "café photos are viewable with their café" on public.cafe_photos;
create policy "café photos are viewable with their café"
  on public.cafe_photos for select
  to anon, authenticated
  using (exists (select 1 from public.cafes c where c.id = cafe_photos.cafe_id));

drop policy if exists "admins add café photos" on public.cafe_photos;
create policy "admins add café photos"
  on public.cafe_photos for insert
  to authenticated
  with check (public.is_admin ());

drop policy if exists "admins change café photos" on public.cafe_photos;
create policy "admins change café photos"
  on public.cafe_photos for update
  to authenticated
  using (public.is_admin ())
  with check (public.is_admin ());

drop policy if exists "admins remove café photos" on public.cafe_photos;
create policy "admins remove café photos"
  on public.cafe_photos for delete
  to authenticated
  using (public.is_admin ());

drop trigger if exists cafe_photos_touch_updated_at on public.cafe_photos;
create trigger cafe_photos_touch_updated_at before insert or update on public.cafe_photos
for each row execute function public.touch_updated_at ();

drop trigger if exists audit_cafe_photos on public.cafe_photos;
create trigger audit_cafe_photos
after insert or update or delete on public.cafe_photos
for each row execute function public.audit_row_change ();
