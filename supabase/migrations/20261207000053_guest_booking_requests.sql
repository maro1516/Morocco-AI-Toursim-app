-- MSJ-411 (MSJ-419, MSJ-420): zero-payment booking requests without an account, followed by a private link.
--   * A visitor sends a request (dates, guests, notes, name, email, WhatsApp/phone). No password, no card.
--   * The server returns a reference (MAT-XXXXXXXX) and a random token. Only the SHA-256 of the token is
--     stored, so the database never holds a working link. /my-bookings?token=<token> shows the request from
--     any device.
--   * Status follows the 3-step tracker: requested → (approved | time_proposed) → confirmed, or declined /
--     cancelled. Host actions come with MSJ-412; here only admins can read and move requests.
-- No table access for anon or authenticated: every read and write goes through the security-definer RPCs
-- below, which validate input and rate-limit per email (CLAUDE.md rule 4).
-- NOT APPLIED BY THE AGENT to production: owner approval, through the MSJ-368 process.
-- Rollback: supabase/rollback/20261207000053_guest_booking_requests.rollback.sql

create table public.guest_booking_requests (
  id            uuid primary key default gen_random_uuid(),
  ref           text not null unique,
  token_hash    text not null unique,
  status        text not null default 'requested'
                check (status in ('requested', 'approved', 'time_proposed', 'confirmed', 'declined', 'cancelled')),
  kind          text not null check (kind in ('experience', 'riad', 'trip')),
  items         jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 30),
  start_date    date not null,
  end_date      date,
  guests        int not null check (guests between 1 and 20),
  notes         text check (char_length(notes) <= 1000),
  full_name     text not null check (char_length(full_name) between 2 and 120),
  email         text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone         text not null check (char_length(regexp_replace(phone, '\D', '', 'g')) between 7 and 15 and char_length(phone) <= 40),
  lang          text not null default 'en' check (lang in ('en', 'fr', 'ar')),
  host_note     text check (char_length(host_note) <= 500),
  proposed_start date,
  proposed_end  date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (end_date is null or end_date >= start_date)
);
create index guest_booking_requests_email_idx on public.guest_booking_requests (lower(email), created_at desc);
create index guest_booking_requests_status_idx on public.guest_booking_requests (status, created_at desc);

alter table public.guest_booking_requests enable row level security;
-- Admins (the founders) read and update requests in the console; nobody else touches the table directly.
create policy guest_booking_requests_admin_select on public.guest_booking_requests for select to authenticated
  using ((select private.is_admin()));
create policy guest_booking_requests_admin_update on public.guest_booking_requests for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, update on public.guest_booking_requests to authenticated;
revoke all on public.guest_booking_requests from anon;

create or replace function private.touch_guest_booking_request()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  -- The reference, token and the traveller's own details never change after sending.
  new.ref := old.ref; new.token_hash := old.token_hash; new.created_at := old.created_at;
  new.full_name := old.full_name; new.email := old.email; new.phone := old.phone;
  return new;
end $$;
create trigger guest_booking_requests_touch before update on public.guest_booking_requests
  for each row execute function private.touch_guest_booking_request();

create or replace function private.guest_token_hash(_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(coalesce(_token, ''), 'UTF8')), 'hex');
$$;

-- Send a request. Returns the reference and the token (shown once; the link is /my-bookings?token=<token>).
create or replace function public.submit_booking_request(
  _kind text, _items jsonb, _start_date date, _end_date date, _guests int, _notes text,
  _full_name text, _email text, _phone text, _lang text default 'en')
returns table (ref text, token text)
language plpgsql security definer set search_path = '' as $$
declare
  _token text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  _ref text;
  _recent int;
begin
  if _start_date is null or _start_date < (now() at time zone 'Africa/Casablanca')::date then
    raise exception 'start date must be today or later' using errcode = '22023';
  end if;
  select count(*) into _recent from public.guest_booking_requests g
   where lower(g.email) = lower(trim(_email)) and g.created_at > now() - interval '1 hour';
  if _recent >= 5 then
    raise exception 'too many requests from this email, try again in an hour' using errcode = '53400';
  end if;
  loop
    _ref := 'MAT-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.guest_booking_requests g where g.ref = _ref);
  end loop;
  insert into public.guest_booking_requests (ref, token_hash, kind, items, start_date, end_date, guests, notes, full_name, email, phone, lang)
  values (_ref, private.guest_token_hash(_token), _kind, coalesce(_items, '[]'::jsonb), _start_date, _end_date, _guests,
          nullif(trim(_notes), ''), trim(_full_name), lower(trim(_email)), trim(_phone), coalesce(nullif(_lang, ''), 'en'));
  return query select _ref, _token;
end $$;

-- Read the requests behind the tokens this visitor holds (from this device or a private link).
-- Returns no contact details: a leaked link shows the trip, not the traveller's email or phone.
create or replace function public.booking_requests_by_tokens(_tokens text[])
returns table (ref text, token_hash text, status text, kind text, items jsonb, start_date date, end_date date, guests int,
               host_note text, proposed_start date, proposed_end date, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select g.ref, g.token_hash, g.status, g.kind, g.items, g.start_date, g.end_date, g.guests,
         g.host_note, g.proposed_start, g.proposed_end, g.created_at, g.updated_at
    from public.guest_booking_requests g
   where g.token_hash in (select private.guest_token_hash(t) from unnest(coalesce(_tokens, '{}')) as t limit 50)
   order by g.created_at desc;
$$;

revoke all on function public.submit_booking_request(text, jsonb, date, date, int, text, text, text, text, text) from public;
revoke all on function public.booking_requests_by_tokens(text[]) from public;
grant execute on function public.submit_booking_request(text, jsonb, date, date, int, text, text, text, text, text) to anon, authenticated;
grant execute on function public.booking_requests_by_tokens(text[]) to anon, authenticated;
