-- MSJ-40: invites are kept 90 days (pending or accepted), then deleted.
create or replace function private.purge_old_invites()
returns void language sql security definer set search_path = '' as $$
  delete from public.company_invites where created_at < now() - interval '90 days';
$$;
revoke execute on function private.purge_old_invites() from public;
select cron.schedule('purge-old-invites', '25 3 * * *', 'select private.purge_old_invites()');
