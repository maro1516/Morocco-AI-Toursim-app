-- Logged-out visitors may only read the public stall directory.
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
grant select on public.stalls to anon;

-- New tables are not exposed to anon unless a later migration grants it explicitly.
alter default privileges for role postgres in schema public revoke all on tables    from anon;
alter default privileges for role postgres in schema public revoke all on sequences from anon;

-- Keep the auto-enable-RLS event trigger, but stop it being callable over the API.
-- Guarded: a fresh project (preprod) has no rls_auto_enable(), and the bare revoke failed there.
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- One policy per action on companies (was a FOR ALL policy overlapping SELECT).
drop policy companies_write on public.companies;
create policy companies_insert on public.companies for insert to authenticated
  with check ((select private.is_admin()));
create policy companies_update on public.companies for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy companies_delete on public.companies for delete to authenticated
  using ((select private.is_admin()));
