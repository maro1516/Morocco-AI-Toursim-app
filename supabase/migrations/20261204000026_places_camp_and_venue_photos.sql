-- MSJ-287 / MSJ-277 / MSJ-279 / MSJ-281: align the live catalogue with data/morocco.json.
-- NOT APPLIED BY THE AGENT: listed for owner approval (MSJ-233). Idempotent.
-- Revert: restore the previous check (without 'Camp'), set p-mer-01 back to 'Hotel' and re-run supabase/seed/morocco_seed.sql from the previous commit.

-- 1. Desert camps get their own type (they are not hotels).
alter table public.places drop constraint if exists places_category_check;
alter table public.places add constraint places_category_check
  check (category in ('Activity', 'Hotel', 'Camp', 'Restaurant', 'Landmark'));
update public.places set category = 'Camp' where id = 'p-mer-01' and category = 'Hotel';

-- 2. Named venues no longer show photos of other places; their cards show an icon instead.
update public.places set image_url = null where category <> 'Landmark' and image_url is not null;

-- 3. One spelling per place (highlights and landmark names).
update public.cities set highlights = array_replace(highlights, 'Oudaya Kasbah', 'Kasbah of the Udayas') where id = 'rab-06';
update public.cities set highlights = array_replace(array_replace(highlights, 'Hercules Caves', 'Caves of Hercules'), 'Cape Spartel', 'Cap Spartel') where id = 'tan-08';
update public.cities set highlights = array_replace(highlights, 'Atlas Studios', 'Atlas Film Studios') where id = 'ouar-10';
update public.cities set highlights = array_replace(highlights, 'Fes el-Bali', 'Fès el-Bali') where id = 'fes-02';

-- 4. Only the four imperial cities are typed "Imperial City".
update public.cities set category = 'Historic Town'
where id in ('ouj-37', 'tar-28', 'tet-13', 'vol-12') and category = 'Imperial City';
