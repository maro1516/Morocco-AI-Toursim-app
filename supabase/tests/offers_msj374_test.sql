-- MSJ-374 checks: offers mirror listings and bazaar products; bookings link to the offer; RLS.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r374 (n serial, test text, passed boolean, detail text);
grant all on r374 to anon, authenticated;

insert into public.partners (id, name, kind, published) values ('e3740000-0000-4000-8000-0000000000a1', 'Riad T374', 'riad', true);
insert into public.listings (id, partner_id, kind, name, capacity, price_mad, published) values
  ('e3740000-0000-4000-8000-0000000000f1', 'e3740000-0000-4000-8000-0000000000a1', 'room', 'Blue room T374', 2, 900, true),
  ('e3740000-0000-4000-8000-0000000000f2', 'e3740000-0000-4000-8000-0000000000a1', 'room', 'Draft room T374', 2, null, false);
insert into public.stalls (id, name, products) values ('e3740000-0000-4000-8000-0000000000b1', 'Bazaar T374',
  '[{"id":"x1","name":"Copper lamp T374","price":120},{"id":"x2","name":"Rug T374","price":"n/a"}]');

insert into r374 (test, passed, detail)
select 'listings mirrored as offers', count(*) = 2, count(*)::text from public.offers where organisation_id = 'e3740000-0000-4000-8000-0000000000a1';
insert into r374 (test, passed, detail)
select 'partner price is verified', price_verified and price_amount = 900, price_amount::text from public.offers where id = 'e3740000-0000-4000-8000-0000000000f1';
insert into r374 (test, passed, detail)
select 'bazaar products mirrored, prices not verified', count(*) = 2 and bool_and(not price_verified), count(*)::text
from public.offers where organisation_id = 'e3740000-0000-4000-8000-0000000000b1';
insert into r374 (test, passed, detail)
select 'non-numeric price stays null', price_amount is null, coalesce(price_amount::text, '<null>') from public.offers where name = 'Rug T374';

update public.listings set name = 'Sea room T374' where id = 'e3740000-0000-4000-8000-0000000000f1';
insert into r374 (test, passed, detail)
select 'listing rename follows', name = 'Sea room T374', name from public.offers where id = 'e3740000-0000-4000-8000-0000000000f1';
update public.stalls set products = '[{"id":"x1","name":"Copper lamp T374","price":130}]' where id = 'e3740000-0000-4000-8000-0000000000b1';
insert into r374 (test, passed, detail)
select 'removed product removed', count(*) = 1, count(*)::text from public.offers where organisation_id = 'e3740000-0000-4000-8000-0000000000b1';

insert into auth.users (id, email, aud, role) values ('e3740000-0000-4000-8000-000000000001', 'u@t374.local', 'authenticated', 'authenticated');
insert into public.bookings (user_id, type, item_name, booking_date, amount, customer_name, adult_confirmed)
values ('e3740000-0000-4000-8000-000000000001', 'bazaar', 'copper lamp t374', now(), 0, 'U', true);
insert into r374 (test, passed, detail)
select 'bazaar booking linked to the product offer', o.name = 'Copper lamp T374', coalesce(o.name, '<null>')
from public.bookings b left join public.offers o on o.id = b.offer_id where b.user_id = 'e3740000-0000-4000-8000-000000000001';

create function pg_temp.count_as(who text, r text, q text) returns int language plpgsql as $$
declare n int;
begin
  if who is not null then perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', r)::text, true); end if;
  execute format('set local role %I', r);
  execute q into n;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return n;
end $$;
insert into r374 (test, passed, detail)
select 'anon sees published offers only', n = 2, n::text
from (select pg_temp.count_as(null, 'anon', $q$select count(*) from public.offers where name like '%T374'$q$) n) x;

do $$
declare ok boolean := false;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'e3740000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.offers (id, organisation_id, kind, name, source) values (gen_random_uuid(), 'e3740000-0000-4000-8000-0000000000a1', 'room', 'Sneaky', 'listing');
  exception when others then ok := true; end;
  reset role;
  insert into r374 (test, passed, detail) values ('users cannot write offers directly', ok, '');
end $$;

delete from public.partners where id = 'e3740000-0000-4000-8000-0000000000a1';
insert into r374 (test, passed, detail)
select 'deleting the partner deletes its offers', not exists (select 1 from public.offers where name like '%room T374'), '';

select test, case when passed then 'PASS' else 'FAIL' end as result, detail from r374 order by n;
rollback;
