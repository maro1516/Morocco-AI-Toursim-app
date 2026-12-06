-- RLS and storage isolation checks (S1-11 / MSJ-44, S2-05, S2-02, MSJ-61).
-- Each block creates throwaway users inside a transaction and ends with RAISE EXCEPTION 'RESULT …',
-- so nothing is ever kept. Run each block with psql or the Supabase SQL editor and compare the
-- RESULT line with the "expect" comment. Never point it at real accounts.

-- 1. Expenses: policy decided by the database; another user sees nothing; no self-approval.
-- expect: hotel_over_cap_compliant=false, other_user_sees=0, self_approve_blocked=true
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid; e public.expenses; seen int; blocked boolean := false;
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-' || id || '@example.invalid', '', now(), now(), '{}', '{}' from unnest(array[a, b]) id;
  insert into public.companies(name) values ('RLS test (rolled back)') returning id into c;
  insert into public.policy_groups(company_id, name, is_default, max_hotel_price_per_night, max_flight_price) values (c, 'Company policy', true, 800, 3000);
  insert into public.profiles(id, email, name, company_id) values (a, 'a@example.invalid', 'a', c), (b, 'b@example.invalid', 'b', null)
    on conflict (id) do update set company_id = excluded.company_id;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.expenses(amount, category, expense_date, is_compliant) values (1200, 'Hotel', current_date, true) returning * into e;
  begin update public.expenses set status = 'approved' where id = e.id; exception when others then blocked := true; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into seen from public.expenses where id = e.id;
  reset role;
  raise exception 'RESULT %', jsonb_build_object('hotel_over_cap_compliant', e.is_compliant, 'other_user_sees', seen, 'self_approve_blocked', blocked);
end $$;

-- 2. Receipts bucket: own folder only.
-- expect: owner_can_upload_own_folder=true, upload_into_other_folder_blocked=true, other_user_sees=0
do $$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); own_ok boolean := false; blocked boolean := false; b_sees int;
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-' || id || '@example.invalid', '', now(), now(), '{}', '{}' from unnest(array[a, b]) id;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into storage.objects(bucket_id, name, owner_id) values ('receipts', a::text || '/test.png', a::text); own_ok := true; exception when others then own_ok := false; end;
  begin insert into storage.objects(bucket_id, name, owner_id) values ('receipts', b::text || '/x.png', a::text); exception when others then blocked := true; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into b_sees from storage.objects where bucket_id = 'receipts' and name like a::text || '/%';
  reset role;
  raise exception 'RESULT %', jsonb_build_object('owner_can_upload_own_folder', own_ok, 'upload_into_other_folder_blocked', blocked, 'other_user_sees', b_sees);
end $$;

-- 3. Feedback and admin-only RPCs.
-- expect: guest_can_rate=true, guest_read=-2 (refused), forged_user_blocked=true, non_admin_metrics_denied=true
do $$
declare a uuid := gen_random_uuid(); guest_ok boolean := false; guest_read int := -1; forged boolean := false; denied boolean := false;
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  values (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-' || a || '@example.invalid', '', now(), now(), '{}', '{}');
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin insert into public.feedback(rating) values (5); guest_ok := true; exception when others then guest_ok := false; end;
  begin select count(*) into guest_read from public.feedback; exception when others then guest_read := -2; end;
  begin insert into public.feedback(user_id, rating) values (a, 1); exception when others then forged := true; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform * from public.weekly_metrics(1); exception when others then denied := true; end;
  reset role;
  raise exception 'RESULT %', jsonb_build_object('guest_can_rate', guest_ok, 'guest_read', guest_read, 'forged_user_blocked', forged, 'non_admin_metrics_denied', denied);
end $$;

-- 9. Super admin: only a super admin grants or removes admin/super_admin; admins manage other roles.
-- expect: admin_grants_admin_blocked=true, admin_grants_editor=true, super_grants_admin=true, admin_removes_super_blocked=true
do $$
declare adm uuid := gen_random_uuid(); sup uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  a_adm_blocked boolean := false; a_editor boolean := false; s_adm boolean := false; a_del_blocked boolean := false; n int;
begin
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
  select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-' || id || '@example.invalid', '', now(), now(), '{}', '{}' from unnest(array[adm, sup, x]) id;
  insert into public.user_roles(user_id, role) values (adm, 'admin'), (sup, 'super_admin'), (sup, 'admin') on conflict do nothing;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.user_roles(user_id, role) values (x, 'admin'); exception when others then a_adm_blocked := true; end;
  begin insert into public.user_roles(user_id, role) values (x, 'editor'); a_editor := true; exception when others then a_editor := false; end;
  delete from public.user_roles where user_id = sup and role = 'super_admin';
  get diagnostics n = row_count; a_del_blocked := (n = 0);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', sup, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.user_roles(user_id, role) values (x, 'admin'); s_adm := true; exception when others then s_adm := false; end;
  reset role;
  raise exception 'RESULT %', jsonb_build_object('admin_grants_admin_blocked', a_adm_blocked, 'admin_grants_editor', a_editor, 'super_grants_admin', s_adm, 'admin_removes_super_blocked', a_del_blocked);
end $$;
