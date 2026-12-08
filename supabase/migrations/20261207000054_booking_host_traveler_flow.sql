-- MSJ-412 (MSJ-421, MSJ-422, MSJ-423): host answer, traveller confirmation, Digital Trip Pass, post-trip rating.
-- Builds on migration 053 (guest_booking_requests).
--   * Host side (MSJ-421): an admin issues a private host link for one request (/partner/review?token=…).
--     Only the SHA-256 of the host token is stored. With the link, the host sees the trip (no traveller e-mail
--     or phone) and can approve availability (optional meeting point and WhatsApp number) or propose other dates.
--     Admins can also answer from the console.
--   * Traveller side (MSJ-422): with the traveller token, approved → confirmed; time_proposed → confirmed with
--     the proposed dates, or declined; requested / approved / time_proposed → cancelled.
--   * Post-trip (MSJ-423): once confirmed and after the last day, the traveller can leave a 1-5 rating + comment.
-- Every transition is checked here, not in the browser (CLAUDE.md rule 2).
-- NOT APPLIED BY THE AGENT to production: owner approval, through the MSJ-368 process.
-- Rollback: supabase/rollback/20261207000054_booking_host_traveler_flow.rollback.sql

alter table public.guest_booking_requests
  add column host_token_hash text unique,
  add column meeting_point text check (char_length(meeting_point) <= 200),
  add column host_whatsapp text check (host_whatsapp is null or (host_whatsapp ~ '^\+?[0-9 ]{7,20}$')),
  add column decided_at timestamptz,
  add column confirmed_at timestamptz,
  add column rating int check (rating between 1 and 5),
  add column rating_comment text check (char_length(rating_comment) <= 1000),
  add column rated_at timestamptz;

-- The trigger from 053 keeps contact details frozen; the host token may be (re)issued by an admin.

create or replace function private.guest_last_day(g public.guest_booking_requests)
returns date language sql immutable set search_path = '' as $$
  select coalesce(g.end_date, g.start_date);
$$;

-- Admin: issue (or rotate) the private host link for one request. Returns the token once.
create or replace function public.issue_host_review_token(_ref text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare _token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  update public.guest_booking_requests set host_token_hash = private.guest_token_hash(_token) where ref = _ref;
  if not found then raise exception 'unknown reference' using errcode = 'P0002'; end if;
  return _token;
end $$;

-- Host (by token) or admin (by reference, token null): what the host needs to answer. No traveller e-mail/phone.
create or replace function public.host_booking_request(_token text, _ref text default null)
returns table (ref text, status text, kind text, items jsonb, start_date date, end_date date, guests int, notes text,
               first_name text, lang text, host_note text, meeting_point text, proposed_start date, proposed_end date,
               created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select g.ref, g.status, g.kind, g.items, g.start_date, g.end_date, g.guests, g.notes,
         split_part(g.full_name, ' ', 1), g.lang, g.host_note, g.meeting_point, g.proposed_start, g.proposed_end, g.created_at
    from public.guest_booking_requests g
   where (_token is not null and g.host_token_hash = private.guest_token_hash(_token))
      or (_token is null and _ref is not null and g.ref = _ref and (select private.is_admin()));
$$;

-- Admin console: requests waiting for an answer (oldest first).
create or replace function public.admin_pending_booking_requests()
returns table (ref text, status text, kind text, items jsonb, start_date date, end_date date, guests int,
               first_name text, created_at timestamptz, has_host_link boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  return query
    select g.ref, g.status, g.kind, g.items, g.start_date, g.end_date, g.guests, split_part(g.full_name, ' ', 1),
           g.created_at, g.host_token_hash is not null
      from public.guest_booking_requests g
     where g.status in ('requested', 'time_proposed', 'approved')
     order by g.created_at
     limit 200;
end $$;

-- Host answer. _action: 'approve' (optional note, meeting point, WhatsApp) or 'propose' (dates + reason required)
-- or 'decline' (reason required). Allowed only while the request waits for the host (requested, time_proposed).
create or replace function public.host_respond_booking(
  _token text, _action text, _note text default null, _meeting_point text default null, _whatsapp text default null,
  _proposed_start date default null, _proposed_end date default null, _ref text default null)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare _g public.guest_booking_requests; _today date := (now() at time zone 'Africa/Casablanca')::date;
begin
  if _token is not null then
    select * into _g from public.guest_booking_requests where host_token_hash = private.guest_token_hash(_token) for update;
  elsif _ref is not null and (select private.is_admin()) then
    select * into _g from public.guest_booking_requests where ref = _ref for update;
  end if;
  if _g.id is null then raise exception 'invalid or expired link' using errcode = '42501'; end if;
  if _g.status not in ('requested', 'time_proposed') then
    raise exception 'this request is already %', _g.status using errcode = '55000';
  end if;
  if _action = 'approve' then
    update public.guest_booking_requests
       set status = 'approved', host_note = nullif(btrim(_note), ''), meeting_point = nullif(btrim(_meeting_point), ''),
           host_whatsapp = nullif(btrim(_whatsapp), ''), proposed_start = null, proposed_end = null, decided_at = now()
     where id = _g.id;
  elsif _action = 'propose' then
    if _proposed_start is null or _proposed_start < _today then raise exception 'proposed date must be today or later' using errcode = '22023'; end if;
    if _proposed_end is not null and _proposed_end < _proposed_start then raise exception 'end before start' using errcode = '22023'; end if;
    if nullif(btrim(_note), '') is null then raise exception 'a reason is required' using errcode = '22023'; end if;
    update public.guest_booking_requests
       set status = 'time_proposed', host_note = btrim(_note), proposed_start = _proposed_start, proposed_end = _proposed_end,
           host_whatsapp = coalesce(nullif(btrim(_whatsapp), ''), host_whatsapp), decided_at = now()
     where id = _g.id;
  elsif _action = 'decline' then
    if nullif(btrim(_note), '') is null then raise exception 'a reason is required' using errcode = '22023'; end if;
    update public.guest_booking_requests set status = 'declined', host_note = btrim(_note), decided_at = now() where id = _g.id;
  else
    raise exception 'unknown action' using errcode = '22023';
  end if;
  return (select status from public.guest_booking_requests where id = _g.id);
end $$;

-- Traveller answer with the private traveller token. _action: confirm | accept_time | decline_time | cancel.
create or replace function public.traveler_respond_booking(_token text, _action text)
returns text language plpgsql volatile security definer set search_path = '' as $$
declare _g public.guest_booking_requests;
begin
  select * into _g from public.guest_booking_requests where token_hash = private.guest_token_hash(_token) for update;
  if _g.id is null then raise exception 'invalid link' using errcode = '42501'; end if;
  if _action = 'confirm' and _g.status = 'approved' then
    update public.guest_booking_requests set status = 'confirmed', confirmed_at = now() where id = _g.id;
  elsif _action = 'accept_time' and _g.status = 'time_proposed' then
    update public.guest_booking_requests
       set status = 'confirmed', confirmed_at = now(), start_date = proposed_start,
           end_date = case when proposed_end is not null then proposed_end
                           when end_date is not null then proposed_start + (end_date - start_date) else null end
     where id = _g.id;
  elsif _action = 'decline_time' and _g.status = 'time_proposed' then
    update public.guest_booking_requests set status = 'cancelled' where id = _g.id;
  elsif _action = 'cancel' and _g.status in ('requested', 'approved', 'time_proposed') then
    update public.guest_booking_requests set status = 'cancelled' where id = _g.id;
  else
    raise exception 'cannot % a request that is %', _action, _g.status using errcode = '55000';
  end if;
  return (select status from public.guest_booking_requests where id = _g.id);
end $$;

-- Post-trip rating (MSJ-423): confirmed requests, after the last day, once.
create or replace function public.rate_booking(_token text, _rating int, _comment text default null)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare _g public.guest_booking_requests; _today date := (now() at time zone 'Africa/Casablanca')::date;
begin
  select * into _g from public.guest_booking_requests where token_hash = private.guest_token_hash(_token) for update;
  if _g.id is null then raise exception 'invalid link' using errcode = '42501'; end if;
  if _g.status <> 'confirmed' then raise exception 'only a confirmed trip can be rated' using errcode = '55000'; end if;
  if private.guest_last_day(_g) >= _today then raise exception 'you can rate after the trip' using errcode = '55000'; end if;
  if _g.rated_at is not null then raise exception 'already rated' using errcode = '55000'; end if;
  if _rating is null or _rating not between 1 and 5 then raise exception 'rating must be 1 to 5' using errcode = '22023'; end if;
  update public.guest_booking_requests set rating = _rating, rating_comment = nullif(btrim(_comment), ''), rated_at = now() where id = _g.id;
end $$;

-- The traveller view now also returns what the Trip Pass and the rating card need.
drop function public.booking_requests_by_tokens(text[]);
create function public.booking_requests_by_tokens(_tokens text[])
returns table (ref text, token_hash text, status text, kind text, items jsonb, start_date date, end_date date, guests int,
               host_note text, proposed_start date, proposed_end date, created_at timestamptz, updated_at timestamptz,
               meeting_point text, host_whatsapp text, confirmed_at timestamptz, rated boolean)
language sql stable security definer set search_path = '' as $$
  select g.ref, g.token_hash, g.status, g.kind, g.items, g.start_date, g.end_date, g.guests,
         g.host_note, g.proposed_start, g.proposed_end, g.created_at, g.updated_at,
         case when g.status = 'confirmed' then g.meeting_point end,
         case when g.status in ('approved', 'confirmed') then g.host_whatsapp end,
         g.confirmed_at, g.rated_at is not null
    from public.guest_booking_requests g
   where g.token_hash in (select private.guest_token_hash(t) from unnest(coalesce(_tokens, '{}')) as t limit 50)
   order by g.created_at desc;
$$;

revoke all on function public.issue_host_review_token(text) from public;
revoke all on function public.host_booking_request(text, text) from public;
revoke all on function public.admin_pending_booking_requests() from public;
revoke all on function public.host_respond_booking(text, text, text, text, text, date, date, text) from public;
revoke all on function public.traveler_respond_booking(text, text) from public;
revoke all on function public.rate_booking(text, int, text) from public;
revoke all on function public.booking_requests_by_tokens(text[]) from public;
grant execute on function public.issue_host_review_token(text) to authenticated;
grant execute on function public.admin_pending_booking_requests() to authenticated;
grant execute on function public.host_booking_request(text, text) to anon, authenticated;
grant execute on function public.host_respond_booking(text, text, text, text, text, date, date, text) to anon, authenticated;
grant execute on function public.traveler_respond_booking(text, text) to anon, authenticated;
grant execute on function public.rate_booking(text, int, text) to anon, authenticated;
grant execute on function public.booking_requests_by_tokens(text[]) to anon, authenticated;
