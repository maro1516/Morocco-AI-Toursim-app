-- Rollback for 20261207000054_booking_host_traveler_flow.sql (restores the 053 traveller view).
begin;
drop function if exists public.rate_booking(text, int, text);
drop function if exists public.traveler_respond_booking(text, text);
drop function if exists public.host_respond_booking(text, text, text, text, text, date, date, text);
drop function if exists public.admin_pending_booking_requests();
drop function if exists public.host_booking_request(text, text);
drop function if exists public.issue_host_review_token(text);
drop function if exists private.guest_last_day(public.guest_booking_requests);
drop function if exists public.booking_requests_by_tokens(text[]);
create function public.booking_requests_by_tokens(_tokens text[])
returns table (ref text, token_hash text, status text, kind text, items jsonb, start_date date, end_date date, guests int,
               host_note text, proposed_start date, proposed_end date, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select g.ref, g.token_hash, g.status, g.kind, g.items, g.start_date, g.end_date, g.guests,
         g.host_note, g.proposed_start, g.proposed_end, g.created_at, g.updated_at
    from public.guest_booking_requests g
   where g.token_hash in (select private.guest_token_hash(t) from unnest(coalesce(_tokens, '{}')) as t limit 50)
   order by g.created_at desc;
$$;
revoke all on function public.booking_requests_by_tokens(text[]) from public;
grant execute on function public.booking_requests_by_tokens(text[]) to anon, authenticated;
alter table public.guest_booking_requests
  drop column host_token_hash, drop column meeting_point, drop column host_whatsapp, drop column decided_at,
  drop column confirmed_at, drop column rating, drop column rating_comment, drop column rated_at;
delete from supabase_migrations.schema_migrations where version = '20261207000054';
commit;
