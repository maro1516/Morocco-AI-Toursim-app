-- Enforces the retention periods stated in the privacy policy (daily, 03:15 UTC).
create extension if not exists pg_cron;

create or replace function private.purge_expired_telemetry()
returns void language sql security definer set search_path = '' as $$
  delete from public.analytics_events where created_at < now() - interval '13 months';
  delete from public.client_errors    where created_at < now() - interval '90 days';
  delete from public.ai_usage         where created_at < now() - interval '12 months';
$$;
revoke execute on function private.purge_expired_telemetry() from public;

select cron.schedule('purge-expired-telemetry', '15 3 * * *', 'select private.purge_expired_telemetry()');
