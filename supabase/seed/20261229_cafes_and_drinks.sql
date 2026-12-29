-- Hojicha and matcha cafés in Singapore and Johor Bahru, with drinks a published source names.
--
-- Everything goes in as 'pending', so nothing is public until an admin approves it in /admin.
-- No ratings, reviews or coordinates: those only come from people who tasted the drink or
-- checked the map.
--
-- Rules used:
--   * A drink is listed only when a source says how it is served (hot, iced or both).
--   * A price is the listed one, before any service charge or tax. It stays empty when sources
--     disagree, only give a "from" price, or carry no recent date. Where hot and iced cost
--     different amounts it is the hot price.
--   * Where one menu uses a name twice, the drink type is added to tell the two apart.
--
-- Sources, read on 2026-12-29:
--   Hvala             Odeon menu PDF on hvala.com.sg (file dated 5 Sep 2025)
--   KOKO Kawane       menu PDF on kokokawane.sg
--   Matsu Matcha, Matchaya
--                     misslobang.com/article/best-matcha-cafes-singapore-2026 (23 Dec 2026)
--   Kurasu, Kyo Kohee, Calligraph Coffee, Haus Coffee
--                     eatbook.sg/best-matcha-cafes-singapore (14 Oct 2026; all ordered iced)
--   SYIP              the same Eatbook list, and eatbook.sg/syip for "cold"
--   Tsujiri           thepeakmagazine.com.sg (19 May 2026)
--   Johor Bahru       eatbook.sg/johor-bahru-cafes (22 Sep 2026) and
--                     sethlui.com/matcha-spots-guide-johor-bahru-malaysia (26 Nov 2026)
--   Slow Day Cafe (Signature Matcha), Alley & Daisy, Grind.jb
--                     "iced" comes from customer posts only, so check these first
--
-- Safe to rerun: a café already present by name and area, or by address, is skipped, and so is a
-- drink its café already has. A drink is matched by café and name, so a drink an admin renamed
-- is added back on a rerun. Drinks are never added to a café that was merged into another; a
-- drink only changes café through such a merge.

begin;

insert into public.cafes
  (name, city_slug, area, address, instagram_handle, website_url, status)
select t.name, t.city_slug, t.area, t.address, t.instagram_handle, t.website_url, 'pending'
from (
  values
    ('Hvala', 'singapore', 'City Hall', '333 North Bridge Road, #01-11, Odeon Towers 333, Singapore 188721', 'hvala_sg', 'https://www.hvala.com.sg/'),
    ('KOKO Kawane', 'singapore', 'Buona Vista', '1 Vista Exchange Green, #01-02, The Star Vista, Singapore 138617', 'kokokawane.sg', 'https://kokokawane.sg/'),
    ('Kurasu', 'singapore', 'Waterloo Street', '261 Waterloo Street, #01-24, Waterloo Centre, Singapore 180261', 'kurasusg', 'https://kurasu.sg/'),
    ('Kyo Kohee', 'singapore', 'Robinson Road', '112 Robinson Road, #01-01, Singapore 068902', null, 'https://www.kyokohee.com/'),
    ('Matsu Matcha', 'singapore', 'Tanjong Pagar', '7 Wallich Street, #B1-08, Guoco Tower, Singapore 078884', 'matsu_matcha', 'https://order.matsumatcha.com/'),
    ('Matchaya', 'singapore', 'Tiong Bahru', '82 Tiong Poh Road, #01-05, Singapore 160082', 'matchayasg', 'https://matchaya.sg/'),
    ('Tsujiri', 'singapore', 'Holland Village', '7 Holland Village Way, #02-25/26, One Holland Village, Singapore 275748', 'tsujiri_sg', 'https://tsujiri.sg/'),
    ('Calligraph Coffee', 'singapore', 'Bugis', '7 Fraser Street, #01-57, Duo Galleria, Singapore 189356', 'calligraphcoffee', 'https://calligraphcoffee.com/'),
    ('Haus Coffee', 'singapore', 'Beach Road', '6001 Beach Road, #01-57, Golden Mile Tower, Singapore 199589', 'hauscoffeesg', null),
    ('SYIP', 'singapore', 'Bendemeer', '72 Bendemeer Road, #01-05, Luzerne, Singapore 339941', 'syip.sg', null),
    ('KACJ Coffee', 'johor-bahru', 'Taman Pelangi', '32, Jalan Sri Pelangi 4, Taman Pelangi, 80400 Johor Bahru', 'kacjcoffee', null),
    ('Furiku', 'johor-bahru', 'Taman Sutera Utama', 'G-027A, Sutera Mall, Taman Sutera Utama, 81300 Johor Bahru', 'furiku.official', 'https://furiku.com.my/'),
    ('off day cafe', 'johor-bahru', 'Gelang Patah', '57, Jalan Eko Botani 3/7, 79100 Gelang Patah', 'offdaycafe', null),
    ('Slow Day Cafe', 'johor-bahru', 'Taman Mount Austin', 'No. 2-01, Jalan Austin Heights 7/8, Taman Mount Austin, 81100 Johor Bahru', 'slowday.cafe', 'https://slowdaycafe.com/'),
    ('Re Patisserie', 'johor-bahru', 'Taman Melodies', '77, Jalan Kemuning, Taman Melodies, 80250 Johor Bahru', 'repatisseriemy', null),
    ('Niko Niko Onigiri', 'johor-bahru', 'Taman Johor Jaya', '28, Jalan Dedap 7, Taman Johor Jaya, 81100 Johor Bahru', 'nikoniko.onigiri', null),
    ('Alley & Daisy', 'johor-bahru', 'Jalan Trus', '128, Jalan Trus, 80000 Johor Bahru', 'alleyanddaisy', null),
    ('Grind.jb', 'johor-bahru', 'Taman Sentosa', '222, Jalan Sutera, Taman Sentosa, 80150 Johor Bahru', 'grind.jb', null),
    ('Keijometo', 'johor-bahru', 'Taman Melodies', '3, Jalan Chengai, Taman Melodies, 80250 Johor Bahru', 'keijometo', null)
) as t (name, city_slug, area, address, instagram_handle, website_url)
where not exists (
  select 1
  from public.cafes c
  where c.city_slug = t.city_slug
    and (
      (lower(c.name) = lower(t.name) and lower(coalesce(c.area, '')) = lower(t.area))
      or lower(c.address) = lower(t.address)
    )
);

insert into public.drinks (cafe_id, name, base, style, serving, price, status)
select c.id, t.name, t.base, t.style, t.serving, t.price, 'pending'
from (
  values
    ('Hvala', 'singapore', 'City Hall', 'Hojicha Latte', 'hojicha', 'latte', 'both', 7.50),
    ('Hvala', 'singapore', 'City Hall', 'Hojicha Goma Latte', 'hojicha', 'latte', 'both', 7.80),
    ('Hvala', 'singapore', 'City Hall', 'Panda Matcha Latte', 'matcha', 'latte', 'both', 7.50),
    ('Hvala', 'singapore', 'City Hall', 'Hojicha Karigane', 'hojicha', 'straight', 'both', 5.90),
    ('Hvala', 'singapore', 'City Hall', 'Hojicha', 'hojicha', 'straight', 'hot', 5.90),
    ('KOKO Kawane', 'singapore', 'Buona Vista', 'Hojicha Latte', 'hojicha', 'latte', 'both', 8),
    ('KOKO Kawane', 'singapore', 'Buona Vista', 'House Blend Matcha Latte', 'matcha', 'latte', 'both', 8.50),
    ('KOKO Kawane', 'singapore', 'Buona Vista', 'Okumidori Latte', 'matcha', 'latte', 'both', 12.50),
    ('KOKO Kawane', 'singapore', 'Buona Vista', 'Soemon Blend Latte', 'matcha', 'latte', 'both', 13.50),
    ('KOKO Kawane', 'singapore', 'Buona Vista', 'Karigane Hojicha', 'hojicha', 'straight', 'both', 7),
    ('KOKO Kawane', 'singapore', 'Buona Vista', 'Kasuga Hojicha', 'hojicha', 'straight', 'both', 7),
    ('KOKO Kawane', 'singapore', 'Buona Vista', 'Okumidori Usucha', 'matcha', 'straight', 'both', 7),
    ('KOKO Kawane', 'singapore', 'Buona Vista', 'Tsuyuhikari Usucha', 'matcha', 'straight', 'both', 7),
    ('Kurasu', 'singapore', 'Waterloo Street', 'Iced Hojicha Latte', 'hojicha', 'latte', 'iced', 7.50),
    ('Kurasu', 'singapore', 'Waterloo Street', 'Iced Matcha Latte', 'matcha', 'latte', 'iced', 7.50),
    ('Kyo Kohee', 'singapore', 'Robinson Road', 'Okumidori Matcha Latte', 'matcha', 'latte', 'iced', 10.90),
    ('Matsu Matcha', 'singapore', 'Tanjong Pagar', 'Uji Matcha Latte', 'matcha', 'latte', 'both', 7.90),
    ('Matchaya', 'singapore', 'Tiong Bahru', 'Matcha Latte', 'matcha', 'latte', 'both', 6.50),
    ('Matchaya', 'singapore', 'Tiong Bahru', 'Okumidori Koicha Latte', 'matcha', 'latte', 'both', 10),
    ('Matchaya', 'singapore', 'Tiong Bahru', 'Dirty Matcha', 'matcha', 'other', 'iced', 8),
    ('Tsujiri', 'singapore', 'Holland Village', 'Tsujiri Matcha Latte', 'matcha', 'latte', 'both', null),
    ('Calligraph Coffee', 'singapore', 'Bugis', 'Iced Sen Hojicha Latte', 'hojicha', 'latte', 'iced', 7.60),
    ('Calligraph Coffee', 'singapore', 'Bugis', 'Iced Ryokan Matcha Latte', 'matcha', 'latte', 'iced', 12.90),
    ('Calligraph Coffee', 'singapore', 'Bugis', 'Iced Coconut Matcha Usucha', 'matcha', 'other', 'iced', null),
    ('Haus Coffee', 'singapore', 'Beach Road', 'Iced Matcha Latte', 'matcha', 'latte', 'iced', 7),
    ('Haus Coffee', 'singapore', 'Beach Road', 'Iced Strawberry Matcha', 'matcha', 'other', 'iced', 7.50),
    ('Haus Coffee', 'singapore', 'Beach Road', 'Banana Pudding Matcha', 'matcha', 'other', 'iced', 9.50),
    ('SYIP', 'singapore', 'Bendemeer', 'Hojicha Goma', 'hojicha', 'latte', 'iced', null),
    ('KACJ Coffee', 'johor-bahru', 'Taman Pelangi', 'Iced Hojicha Latte', 'hojicha', 'latte', 'iced', 17),
    ('Furiku', 'johor-bahru', 'Taman Sutera Utama', 'Houjicha Latte', 'hojicha', 'latte', 'iced', null),
    ('Furiku', 'johor-bahru', 'Taman Sutera Utama', 'Iced Kaze Matcha Latte', 'matcha', 'latte', 'iced', 11),
    ('off day cafe', 'johor-bahru', 'Gelang Patah', 'Houjicha Latte with Oatmilk', 'hojicha', 'latte', 'iced', null),
    ('off day cafe', 'johor-bahru', 'Gelang Patah', 'Matcha Latte', 'matcha', 'latte', 'iced', null),
    ('Slow Day Cafe', 'johor-bahru', 'Taman Mount Austin', 'Cold Matcha Espresso', 'matcha', 'other', 'iced', 17.90),
    ('Slow Day Cafe', 'johor-bahru', 'Taman Mount Austin', 'Signature Matcha', 'matcha', 'latte', 'iced', null),
    ('Re Patisserie', 'johor-bahru', 'Taman Melodies', 'Iced Espresso Matcha', 'matcha', 'other', 'iced', null),
    ('Niko Niko Onigiri', 'johor-bahru', 'Taman Johor Jaya', 'Matcha Latte', 'matcha', 'latte', 'hot', null),
    ('Alley & Daisy', 'johor-bahru', 'Jalan Trus', 'Matcha Latte', 'matcha', 'latte', 'iced', 14),
    ('Grind.jb', 'johor-bahru', 'Taman Sentosa', 'Matcha Latte', 'matcha', 'latte', 'iced', 12),
    ('Keijometo', 'johor-bahru', 'Taman Melodies', 'Watermelon Matcha Iced Latte', 'matcha', 'latte', 'iced', 17)
) as t (cafe_name, city_slug, area, name, base, style, serving, price)
join public.cafes c
  on lower(c.name) = lower(t.cafe_name)
  and c.city_slug = t.city_slug
  and lower(coalesce(c.area, '')) = lower(t.area)
  and c.merged_into is null
where not exists (
  select 1 from public.drinks d where d.cafe_id = c.id and lower(d.name) = lower(t.name)
);

commit;
