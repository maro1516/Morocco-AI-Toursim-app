-- MSJ-494 (epic MSJ-493): organisation = tenant, with one lifecycle, verifiable checks and an event journal.
-- Additive only: new column, two new tables, one view, triggers and authenticated RPCs.
-- Rollback: supabase/rollback/20261212000100_tenant_lifecycle_events.rollback.sql
-- Never applied to production by the PR that adds it (the owner applies production migrations).

-- ---------- 1. Lifecycle status on organisations ----------
-- draft -> submitted -> verified -> active -> suspended -> offboarded (design: claude.ai artifact X77GLRUWGT69YWT3q5oUSc).
alter table public.organisations
  add column if not exists lifecycle_status text not null default 'draft'
    check (lifecycle_status in ('draft', 'submitted', 'verified', 'active', 'suspended', 'offboarded')),
  add column if not exists status_changed_at timestamptz not null default now(),
  add column if not exists status_reason text check (char_length(status_reason) <= 280);

-- Backfill: what is already published (and every client company, created by an admin) is active.
update public.organisations
   set lifecycle_status = case when published or kind = 'client_company' then 'active' else 'draft' end
 where lifecycle_status = 'draft';

create index if not exists organisations_lifecycle_idx on public.organisations (lifecycle_status, kind);

-- Checks an organisation of each kind needs before an admin can verify it. No document number is ever stored.
create or replace function private.required_checks(_kind text)
returns text[] language sql immutable set search_path = '' as $$
  select case _kind
    when 'riad'           then array['identity', 'business_registration', 'tourism_licence']
    when 'agency'         then array['identity', 'business_registration', 'travel_agency_licence']
    when 'experience'     then array['identity', 'liability_insurance']
    when 'bazaar'         then array['identity']
    when 'restaurant'     then array['identity', 'business_registration', 'food_hygiene']
    when 'chauffeur'      then array['identity', 'driving_licence', 'vehicle_insurance']
    when 'client_company' then array['business_registration']
    else array['identity'] end;
$$;

-- Which status may follow which. Members only send their file or take it back; the rest is the admin's.
create or replace function private.lifecycle_allowed(_from text, _to text, _admin boolean)
returns boolean language sql immutable set search_path = '' as $$
  select case
    when _from = _to then true
    when (_from, _to) in (('draft', 'submitted'), ('submitted', 'draft')) then true
    when not _admin then false
    else (_from, _to) in (('submitted', 'verified'), ('verified', 'active'), ('active', 'suspended'),
                          ('verified', 'suspended'), ('suspended', 'active'), ('active', 'offboarded'),
                          ('suspended', 'offboarded'), ('verified', 'offboarded'), ('submitted', 'offboarded'),
                          ('draft', 'offboarded'))
  end;
$$;

-- ---------- 2. Organisation checks ----------
create table if not exists public.organisation_checks (
  id              uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references public.organisations(id) on delete cascade,
  kind            text not null check (kind in ('identity', 'business_registration', 'tourism_licence', 'travel_agency_licence',
                                                'liability_insurance', 'food_hygiene', 'driving_licence', 'vehicle_insurance')),
  status          text not null default 'pending' check (status in ('pending', 'passed', 'failed')),
  expires_on      date,
  note            text check (char_length(note) <= 280),
  checked_by      uuid references auth.users(id) on delete set null,
  checked_at      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (organisation_id, kind)
);
comment on table public.organisation_checks is 'MSJ-494: what an admin checked for an organisation (licence, insurance...). Never a document, ID, licence or account number.';
create index if not exists organisation_checks_checked_by_idx on public.organisation_checks (checked_by);
create index if not exists organisation_checks_expiry_idx on public.organisation_checks (expires_on) where status = 'passed';

alter table public.organisation_checks enable row level security;
create policy organisation_checks_read on public.organisation_checks for select to authenticated
  using ((select private.is_admin()) or (select private.is_member(organisation_id)));
-- No write policy: admins write through public.admin_record_check().
revoke all on public.organisation_checks from anon, authenticated;
grant select on public.organisation_checks to authenticated;

-- ---------- 3. Event journal ----------
create table if not exists public.domain_events (
  id              bigint generated always as identity primary key,
  occurred_at     timestamptz not null default now(),
  event_type      text not null check (event_type ~ '^[a-z_]+\.[a-z_]+$'),
  subject_type    text not null check (subject_type in ('organisation', 'organisation_check', 'offer', 'booking', 'guest_booking_request', 'membership')),
  subject_id      uuid not null,
  organisation_id uuid references public.organisations(id) on delete set null,
  traveller_id    uuid references auth.users(id) on delete set null,
  actor_id        uuid references auth.users(id) on delete set null,
  data            jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 2048)
);
comment on table public.domain_events is 'MSJ-494: append-only journal of lifecycle events (no personal data in data). Written by triggers only.';
create index if not exists domain_events_org_idx on public.domain_events (organisation_id, occurred_at desc);
create index if not exists domain_events_traveller_idx on public.domain_events (traveller_id, occurred_at desc);
create index if not exists domain_events_actor_idx on public.domain_events (actor_id);
create index if not exists domain_events_subject_idx on public.domain_events (subject_type, subject_id);

alter table public.domain_events enable row level security;
create policy domain_events_read on public.domain_events for select to authenticated
  using ((select private.is_admin())
      or (organisation_id is not null and (select private.is_member(organisation_id)))
      or traveller_id = (select auth.uid()));
-- No insert/update/delete policy and no grant beyond select: rows come from private.emit_event().
revoke all on public.domain_events from anon, authenticated;
grant select on public.domain_events to authenticated;

create or replace function private.emit_event(_type text, _subject_type text, _subject uuid, _org uuid,
                                              _traveller uuid default null, _data jsonb default '{}')
returns void language plpgsql security definer set search_path = '' as $$
declare
  _actor uuid;
begin
  -- A guest request runs as anon: a token whose subject is empty must not stop the request it journals.
  begin _actor := (select auth.uid()); exception when invalid_text_representation then _actor := null; end;
  -- A cascade (organisation or account deletion) can emit for a row that is already gone:
  -- keep the event, drop the dangling reference.
  if _org is not null and not exists (select 1 from public.organisations o where o.id = _org) then _org := null; end if;
  if _traveller is not null and not exists (select 1 from auth.users u where u.id = _traveller) then _traveller := null; end if;
  if _actor is not null and not exists (select 1 from auth.users u where u.id = _actor) then _actor := null; end if;
  insert into public.domain_events (event_type, subject_type, subject_id, organisation_id, traveller_id, actor_id, data)
  values (_type, _subject_type, _subject, _org, _traveller, _actor, coalesce(_data, '{}'));
end;
$$;
revoke all on function private.emit_event(text, text, uuid, uuid, uuid, jsonb) from public, anon, authenticated;

-- Append-only. The one change allowed is a foreign key set to null when its user or organisation is deleted
-- (ON DELETE SET NULL), so deleting an account still works and the journal keeps no link to it.
create or replace function private.domain_events_immutable()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE'
     and new.id = old.id and new.occurred_at = old.occurred_at and new.event_type = old.event_type
     and new.subject_type = old.subject_type and new.subject_id = old.subject_id and new.data = old.data
     and (new.organisation_id is not distinct from old.organisation_id or new.organisation_id is null)
     and (new.traveller_id is not distinct from old.traveller_id or new.traveller_id is null)
     and (new.actor_id is not distinct from old.actor_id or new.actor_id is null) then
    return new;
  end if;
  raise exception 'domain_events is append-only';
end $$;
create trigger domain_events_no_update before update or delete on public.domain_events
  for each row execute function private.domain_events_immutable();

-- ---------- 4. Guard + events on organisations ----------
create or replace function private.organisation_lifecycle_guard()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.published and new.lifecycle_status in ('draft', 'submitted', 'verified') then new.lifecycle_status := 'active'; end if;
    if new.kind = 'client_company' and new.lifecycle_status = 'draft' then new.lifecycle_status := 'active'; end if;
    return new;
  end if;
  -- Publishing from a source table (partners, stalls) makes the organisation active.
  if new.published and not old.published and new.lifecycle_status = old.lifecycle_status
     and new.lifecycle_status in ('draft', 'submitted', 'verified') then
    new.lifecycle_status := 'active';
  end if;
  -- A suspended or departed organisation is never shown.
  if new.lifecycle_status in ('suspended', 'offboarded') then new.published := false; end if;
  if new.lifecycle_status <> old.lifecycle_status then
    new.status_changed_at := now();
  end if;
  return new;
end $$;
create trigger organisations_lifecycle_guard before insert or update on public.organisations
  for each row execute function private.organisation_lifecycle_guard();

create or replace function private.organisation_lifecycle_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.emit_event('organisation.created', 'organisation', new.id, new.id, null,
      jsonb_build_object('kind', new.kind, 'status', new.lifecycle_status));
  elsif new.lifecycle_status <> old.lifecycle_status then
    perform private.emit_event('organisation.status_changed', 'organisation', new.id, new.id, null,
      jsonb_build_object('from', old.lifecycle_status, 'to', new.lifecycle_status, 'reason', new.status_reason));
  end if;
  return null;
end $$;
-- Not "update of lifecycle_status": the guard above changes the status when a source table publishes.
create trigger organisations_lifecycle_event after insert or update on public.organisations
  for each row execute function private.organisation_lifecycle_event();

-- ---------- 5. Events from offers, checks, memberships, bookings and guest requests ----------
create or replace function private.offer_publish_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' and new.published) or (tg_op = 'UPDATE' and new.published is distinct from old.published) then
    perform private.emit_event(case when new.published then 'offer.published' else 'offer.unpublished' end,
      'offer', new.id, new.organisation_id, null, jsonb_build_object('kind', new.kind));
  end if;
  return null;
end $$;
create trigger offers_publish_event after insert or update of published on public.offers
  for each row execute function private.offer_publish_event();

create or replace function private.check_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.emit_event('check.recorded', 'organisation_check', new.id, new.organisation_id, null,
    jsonb_build_object('kind', new.kind, 'status', new.status, 'expires_on', new.expires_on));
  return null;
end $$;
create trigger organisation_checks_event after insert or update of status, expires_on on public.organisation_checks
  for each row execute function private.check_event();

create or replace function private.membership_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.emit_event('membership.added', 'membership', new.organisation_id, new.organisation_id, null, jsonb_build_object('role', new.role));
  else
    perform private.emit_event('membership.removed', 'membership', old.organisation_id, old.organisation_id, null, jsonb_build_object('role', old.role));
  end if;
  return null;
end $$;
create trigger memberships_event after insert or delete on public.memberships
  for each row execute function private.membership_event();

-- Bookings with an account: the traveller and the organisation behind the offer both see the event.
create or replace function private.booking_event()
returns trigger language plpgsql security definer set search_path = '' as $$
declare org uuid;
begin
  select o.organisation_id into org from public.offers o where o.id = new.offer_id;
  if tg_op = 'INSERT' then
    perform private.emit_event('request.created', 'booking', new.id, org, new.user_id, jsonb_build_object('type', new.type));
  elsif new.status is distinct from old.status then
    perform private.emit_event(case new.status::text when 'confirmed' then 'booking.confirmed' when 'cancelled' then 'booking.cancelled'
                                                     else 'request.answered' end,
      'booking', new.id, org, new.user_id, jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return null;
end $$;
create trigger bookings_event after insert or update of status on public.bookings
  for each row execute function private.booking_event();

-- Requests without an account: no traveller id and, until a request names its organisation (PR #167), no organisation.
create or replace function private.guest_request_event()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.emit_event('request.created', 'guest_booking_request', new.id, null, null, jsonb_build_object('kind', new.kind));
  elsif new.status is distinct from old.status then
    perform private.emit_event(case new.status when 'confirmed' then 'booking.confirmed' when 'cancelled' then 'booking.cancelled'
                                               else 'request.answered' end,
      'guest_booking_request', new.id, null, null, jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return null;
end $$;
create trigger guest_booking_requests_event after insert or update of status on public.guest_booking_requests
  for each row execute function private.guest_request_event();

revoke all on function private.organisation_lifecycle_event(), private.offer_publish_event(), private.check_event(),
  private.membership_event(), private.booking_event(), private.guest_request_event() from public, anon, authenticated;

-- ---------- 6. RPCs (authenticated only; MSJ-371: no new anon SECURITY DEFINER) ----------
-- A member sends the organisation's file for review, or takes it back to draft.
create or replace function public.submit_organisation_for_review(_org uuid, _withdraw boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare cur text; nxt text;
begin
  if (select auth.uid()) is null then raise exception 'sign in first'; end if;
  if not (private.is_member(_org) or private.is_admin()) then raise exception 'members only'; end if;
  select lifecycle_status into cur from public.organisations where id = _org for update;
  if cur is null then raise exception 'unknown organisation'; end if;
  nxt := case when _withdraw then 'draft' else 'submitted' end;
  if not private.lifecycle_allowed(cur, nxt, false) then
    raise exception 'cannot go from % to %', cur, nxt;
  end if;
  update public.organisations set lifecycle_status = nxt, status_reason = null, updated_at = now() where id = _org;
  return nxt;
end $$;

-- Admins move an organisation through its lifecycle. Verification needs every required check passed and in date.
create or replace function public.admin_set_organisation_status(_org uuid, _status text, _reason text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare cur text; k text; missing text[];
begin
  if not private.is_admin() then raise exception 'admins only'; end if;
  select lifecycle_status, kind into cur, k from public.organisations where id = _org for update;
  if cur is null then raise exception 'unknown organisation'; end if;
  if not private.lifecycle_allowed(cur, _status, true) then
    raise exception 'cannot go from % to %', cur, _status;
  end if;
  if _status = 'verified' then
    select array_agg(r) into missing from unnest(private.required_checks(k)) r
     where not exists (select 1 from public.organisation_checks c
                        where c.organisation_id = _org and c.kind = r and c.status = 'passed'
                          and (c.expires_on is null or c.expires_on >= current_date));
    if missing is not null then raise exception 'checks missing: %', array_to_string(missing, ', '); end if;
  end if;
  update public.organisations
     -- A reason is kept only while the organisation is hidden (suspended or offboarded): published rows are readable
     -- by anyone, so an internal note must never sit on a live one.
     set lifecycle_status = _status,
         status_reason = case when _status in ('suspended', 'offboarded') then nullif(left(btrim(coalesce(_reason, '')), 280), '') end,
         updated_at = now()
   where id = _org;
  return _status;
end $$;

-- Admins record what they checked. Never a document or ID number: only the kind, the outcome and a date.
create or replace function public.admin_record_check(_org uuid, _kind text, _status text, _expires_on date default null, _note text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if not private.is_admin() then raise exception 'admins only'; end if;
  if _status not in ('pending', 'passed', 'failed') then raise exception 'unknown status %', _status; end if;
  insert into public.organisation_checks (organisation_id, kind, status, expires_on, note, checked_by, checked_at)
  values (_org, _kind, _status, _expires_on, nullif(left(btrim(coalesce(_note, '')), 280), ''), (select auth.uid()), now())
  on conflict (organisation_id, kind) do update
     set status = excluded.status, expires_on = excluded.expires_on, note = excluded.note,
         checked_by = excluded.checked_by, checked_at = excluded.checked_at, updated_at = now()
  returning id into cid;
  return cid;
end $$;

revoke all on function public.submit_organisation_for_review(uuid, boolean), public.admin_set_organisation_status(uuid, text, text),
  public.admin_record_check(uuid, text, text, date, text) from public, anon;
grant execute on function public.submit_organisation_for_review(uuid, boolean), public.admin_set_organisation_status(uuid, text, text),
  public.admin_record_check(uuid, text, text, date, text) to authenticated;

-- The signed-in user's organisations, with what the partner space needs. Runs with the caller's rights (RLS applies).
create or replace function public.my_organisations()
returns table (id uuid, kind text, name text, lifecycle_status text, published boolean, status_reason text,
               roles text[], required_checks text[], passed_checks text[], expiring_checks text[], offers_published int)
language sql stable security invoker set search_path = '' as $$
  select o.id, o.kind, o.name, o.lifecycle_status, o.published, o.status_reason,
         array(select m.role::text from public.memberships m where m.organisation_id = o.id and m.user_id = (select auth.uid()) order by 1),
         private.required_checks(o.kind),
         array(select c.kind from public.organisation_checks c where c.organisation_id = o.id and c.status = 'passed'
                 and (c.expires_on is null or c.expires_on >= current_date) order by 1),
         array(select c.kind from public.organisation_checks c where c.organisation_id = o.id and c.status = 'passed'
                 and c.expires_on between current_date and current_date + 30 order by 1),
         (select count(*)::int from public.offers f where f.organisation_id = o.id and f.published)
    from public.organisations o
   where exists (select 1 from public.memberships m where m.organisation_id = o.id and m.user_id = (select auth.uid()))
   order by o.name;
$$;
revoke all on function public.my_organisations() from public, anon;
grant execute on function public.my_organisations() to authenticated;

-- ---------- 7. One view over both booking models ----------
-- security_invoker: each row stays behind the RLS of its own table.
create or replace view public.reservations with (security_invoker = true) as
  select 'booking'::text as source, b.id, null::text as ref, f.organisation_id, b.user_id as traveller_id,
         b.type::text as kind,
         case b.status::text when 'pending' then 'requested' else b.status::text end as status,
         b.booking_date::date as start_date, null::date as end_date, null::int as guests, b.created_at, b.updated_at
    from public.bookings b left join public.offers f on f.id = b.offer_id
  union all
  select 'guest_request', g.id, g.ref, null::uuid, null::uuid, g.kind, g.status, g.start_date, g.end_date, g.guests, g.created_at, g.updated_at
    from public.guest_booking_requests g;
comment on view public.reservations is 'MSJ-494: bookings (account) and guest booking requests (no account) with one status vocabulary.';
revoke all on public.reservations from anon;
grant select on public.reservations to authenticated;
