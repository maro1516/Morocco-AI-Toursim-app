-- MSJ-319 Support and lead-contact process.
--   MSJ-320 lead state machine   New → Assigned → Contacted → Qualified → Booked, or Lost
--   MSJ-321 routing by sender     partner/B2B → commercial, tourist → guide, data request → privacy (admins),
--                                 anything else → founder (unrouted; the on-duty founder reviews it daily)
--   MSJ-322 response SLA          tourist 24 h, partner 48 h; form and WhatsApp follow the tourist SLA
--   MSJ-324 CRM log               every inbound/outbound contact and every state change in lead_contacts
-- Every rule lives here (RLS + guard trigger + RPCs), not in the UI (CLAUDE.md rule 4).
-- NOT APPLIED BY THE AGENT to production: owner approval, like 027-029.
-- Revert: drop table public.lead_contacts, public.leads, public.support_agents cascade;
--         drop type public.lead_state, public.lead_sender, public.lead_team; delete the iam rows and cron jobs below.

-- ---------- 1. Types ----------
create type public.lead_state  as enum ('new', 'assigned', 'contacted', 'qualified', 'booked', 'lost');
create type public.lead_sender as enum ('partner', 'b2b', 'tourist', 'data_request', 'other');
create type public.lead_team   as enum ('commercial', 'guide', 'privacy', 'founder');

-- ---------- 2. Support agents (commercial and guide contacts) ----------
-- Not app roles on purpose: a guide or a commercial contact is a support assignment, managed by admins.
create table public.support_agents (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  team       text not null check (team in ('commercial', 'guide')),
  active     boolean not null default true,
  added_by   uuid references auth.users(id) on delete set null default auth.uid(),
  added_at   timestamptz not null default now()
);
create index support_agents_added_by_idx on public.support_agents (added_by);
alter table public.support_agents enable row level security;

-- Is this user an admin (by their roles, not the caller's)?
create or replace function private.user_is_admin(_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = _user and role in ('admin', 'super_admin'));
$$;

-- The caller's active support team, or null.
create or replace function private.my_support_team()
returns text language sql stable security definer set search_path = '' as $$
  select team from public.support_agents where user_id = (select auth.uid()) and active;
$$;

-- May this user own a lead of this team? Admins (the founders) may own any lead.
create or replace function private.can_own_lead(_user uuid, _team public.lead_team)
returns boolean language sql stable security definer set search_path = '' as $$
  select _user is not null and (
    private.user_is_admin(_user)
    or (_team in ('commercial', 'guide')
        and exists (select 1 from public.support_agents a where a.user_id = _user and a.active and a.team = _team::text)));
$$;

create policy support_agents_select on public.support_agents for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy support_agents_write on public.support_agents for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select, insert, update, delete on public.support_agents to authenticated;

-- ---------- 3. Routing and SLA (MSJ-321, MSJ-322) ----------
create or replace function private.route_lead(_sender public.lead_sender)
returns public.lead_team language sql immutable set search_path = '' as $$
  select case _sender
    when 'partner'      then 'commercial'
    when 'b2b'          then 'commercial'
    when 'tourist'      then 'guide'
    when 'data_request' then 'privacy'
    else 'founder' end::public.lead_team;
$$;

-- Hours to the first reply. Partners get 48 h except by form or WhatsApp, which follow the tourist 24 h.
-- Data requests and unrouted mail use 24 h too (stricter of the two decided values).
create or replace function private.lead_sla_hours(_sender public.lead_sender, _channel text)
returns integer language sql immutable set search_path = '' as $$
  select case when _sender in ('partner', 'b2b') and _channel not in ('form', 'whatsapp') then 48 else 24 end;
$$;

-- ---------- 4. Leads ----------
create table public.leads (
  id                uuid primary key default gen_random_uuid(),
  sender            public.lead_sender not null,
  channel           text not null check (channel in ('form', 'email', 'whatsapp', 'phone', 'in_person')),
  team              public.lead_team not null,
  state             public.lead_state not null default 'new',
  owner_id          uuid references auth.users(id) on delete set null,
  user_id           uuid references auth.users(id) on delete set null,
  name              text check (char_length(name) between 1 and 120),
  email             text check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone             text check (char_length(phone) <= 32 and phone ~ '^\+?[0-9 ().-]{6,32}$'),
  message           text not null check (char_length(message) between 1 and 2000),
  locale            text check (locale in ('en', 'fr', 'ar')),
  source_path       text check (char_length(source_path) <= 200),
  booking_id        uuid references public.bookings(id) on delete set null,
  lost_reason       text check (char_length(lost_reason) between 1 and 300),
  sla_due_at        timestamptz not null,
  first_response_at timestamptz,
  sla_alerted_at    timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint leads_reachable      check (email is not null or phone is not null),
  constraint leads_guide_not_b2b  check (not (team = 'guide' and sender in ('partner', 'b2b'))),
  constraint leads_owner_needed   check (state in ('new', 'lost') or owner_id is not null),
  constraint leads_lost_reason    check (state <> 'lost' or lost_reason is not null),
  constraint leads_contacted_reply check (state in ('new', 'assigned', 'lost') or first_response_at is not null)
);
create index leads_open_idx    on public.leads (team, state, sla_due_at) where state not in ('booked', 'lost');
create index leads_owner_idx   on public.leads (owner_id);
create index leads_user_idx    on public.leads (user_id);
create index leads_booking_idx on public.leads (booking_id);
create index leads_email_idx   on public.leads (lower(email), created_at desc);
create index leads_phone_idx   on public.leads (phone, created_at desc);
alter table public.leads enable row level security;

-- Allowed state moves (MSJ-320). Assigned → Assigned is a hand-over (owner and/or team).
create or replace function private.lead_transition_ok(_from public.lead_state, _to public.lead_state)
returns boolean language sql immutable set search_path = '' as $$
  select (_from, _to) in (
    ('new', 'assigned'), ('new', 'lost'),
    ('assigned', 'assigned'), ('assigned', 'contacted'), ('assigned', 'lost'),
    ('contacted', 'qualified'), ('contacted', 'lost'),
    ('qualified', 'booked'), ('qualified', 'lost'));
$$;

-- Guard for every write, whoever makes it (RPCs, SQL editor, service role).
create or replace function private.leads_guard()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.team       := private.route_lead(new.sender);
    new.state      := 'new';
    new.owner_id   := null;
    new.sla_due_at := new.created_at + make_interval(hours => private.lead_sla_hours(new.sender, new.channel));
    return new;
  end if;
  if (new.id, new.sender, new.channel, new.user_id, new.message, new.created_at, new.sla_due_at)
     is distinct from (old.id, old.sender, old.channel, old.user_id, old.message, old.created_at, old.sla_due_at) then
    raise exception 'Lead origin, message and SLA cannot be changed' using errcode = '42501';
  end if;
  if old.state in ('booked', 'lost') then
    raise exception 'Lead is closed (%)', old.state using errcode = '42501';
  end if;
  if new.state is distinct from old.state or new.state = 'assigned' and old.state = 'assigned'
       and (new.owner_id, new.team) is distinct from (old.owner_id, old.team) then
    if not private.lead_transition_ok(old.state, new.state) then
      raise exception 'Lead cannot move from % to %', old.state, new.state using errcode = '42501';
    end if;
  end if;
  if (new.owner_id, new.team) is distinct from (old.owner_id, old.team) and new.state <> 'assigned' then
    raise exception 'A lead changes owner or team only while Assigned' using errcode = '42501';
  end if;
  if new.team is distinct from old.team and not (old.team = 'commercial' and new.team = 'guide') then
    raise exception 'A lead moves only from commercial to guide' using errcode = '42501';
  end if;
  if new.owner_id is not null and new.owner_id is distinct from old.owner_id
     and not private.can_own_lead(new.owner_id, new.team) then
    raise exception 'This person cannot own a % lead', new.team using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger leads_guard before insert or update on public.leads
  for each row execute function private.leads_guard();

-- Who sees a lead: admins (leads.read_all), the owner, and active agents of the lead's team.
-- Data requests (privacy) and unrouted mail (founder) are admins only.
create or replace function private.can_see_lead(_owner uuid, _team public.lead_team)
returns boolean language sql stable security definer set search_path = '' as $$
  -- coalesce: an unowned lead (null owner) must give false, never null, or "if not can_see" lets it through.
  select coalesce(private.is_admin() or private.has_permission('leads.read_all')
      or _owner = (select auth.uid())
      or (_team in ('commercial', 'guide') and _team::text = private.my_support_team()), false);
$$;

create policy leads_select on public.leads for select to authenticated
  using ((select private.can_see_lead(owner_id, team)));
-- No insert/update/delete policies: writes go through the RPCs below. Supabase grants every table to
-- anon/authenticated by default, so take the write privileges back explicitly.
revoke all on public.leads from anon, authenticated;
grant select on public.leads to authenticated;

-- ---------- 5. Contact log (MSJ-324) ----------
create table public.lead_contacts (
  id           bigint generated always as identity primary key,
  lead_id      uuid not null references public.leads(id) on delete cascade,
  kind         text not null check (kind in ('inbound', 'outbound', 'note', 'state')),
  channel      text check (channel in ('form', 'email', 'whatsapp', 'phone', 'in_person')),
  summary      text not null check (char_length(summary) between 1 and 2000),
  template_key text check (template_key ~ '^[a-z]+\.[a-z_]+$'),
  by_user      uuid references auth.users(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  constraint lead_contacts_channel check (kind in ('note', 'state') or channel is not null)
);
create index lead_contacts_lead_idx on public.lead_contacts (lead_id, created_at);
create index lead_contacts_by_idx   on public.lead_contacts (by_user);
alter table public.lead_contacts enable row level security;
create policy lead_contacts_select on public.lead_contacts for select to authenticated
  using (exists (select 1 from public.leads l where l.id = lead_id and private.can_see_lead(l.owner_id, l.team)));
revoke all on public.lead_contacts from anon, authenticated;
grant select on public.lead_contacts to authenticated;

-- The log is append-only, for everyone (retention purge excepted).
create or replace function private.lead_contacts_append_only()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_setting('app.lead_purge', true) = 'on' then return old; end if;
  raise exception 'The contact log is append-only' using errcode = '42501';
end $$;
create trigger lead_contacts_append_only before update or delete on public.lead_contacts
  for each row execute function private.lead_contacts_append_only();

-- Every state, owner or team change is written to the log.
create or replace function private.leads_log_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.state, new.owner_id, new.team) is distinct from (old.state, old.owner_id, old.team) then
    insert into public.lead_contacts (lead_id, kind, summary)
    values (new.id, 'state', left(format('%s → %s (team %s)%s', old.state, new.state, new.team,
      case when new.state = 'lost' then ': ' || new.lost_reason else '' end), 2000));
  end if;
  return new;
end $$;
create trigger leads_log_change after update on public.leads
  for each row execute function private.leads_log_change();

-- Notify whoever must answer: the team's active agents, or admins for privacy and founder leads.
create or replace function private.notify_lead_team(_lead uuid, _title text, _message text, _type text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, title, message, type)
  select distinct u, left(_title, 200), left(_message, 2000), _type
  from public.leads l
  cross join lateral (
    select a.user_id as u from public.support_agents a
     where a.active and a.team = l.team::text and l.owner_id is null
    union select l.owner_id where l.owner_id is not null
    union select ur.user_id from public.user_roles ur where ur.role in ('admin', 'super_admin')
  ) t
  where l.id = _lead and u is not null;
$$;

-- ---------- 6. RPCs ----------
-- Public intake (contact form). Guests and signed-in users. Channel is always 'form' here.
create or replace function public.submit_lead(p_sender public.lead_sender, p_message text, p_email text default null,
  p_phone text default null, p_name text default null, p_locale text default null, p_path text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_email text := nullif(lower(trim(p_email)), ''); v_phone text := nullif(trim(p_phone), '');
begin
  if v_email is null and v_phone is null then
    raise exception 'Give an email or a phone number' using errcode = '22023';
  end if;
  -- Abuse limits: 3 per contact per hour, 60 per 10 minutes overall.
  if (select count(*) from public.leads
       where created_at > now() - interval '1 hour'
         and ((v_email is not null and lower(email) = v_email) or (v_phone is not null and phone = v_phone))) >= 3
     or (select count(*) from public.leads where created_at > now() - interval '10 minutes') >= 60 then
    raise exception 'Too many messages, try again later' using errcode = 'P0001';
  end if;
  insert into public.leads (sender, channel, team, user_id, name, email, phone, message, locale, source_path, sla_due_at)
  values (p_sender, 'form', private.route_lead(p_sender), (select auth.uid()), nullif(trim(p_name), ''),
          v_email, v_phone, trim(p_message), p_locale, p_path, now())
  returning id into v_id;
  insert into public.lead_contacts (lead_id, kind, channel, summary) values (v_id, 'inbound', 'form', 'Contact form received');
  perform private.notify_lead_team(v_id, 'New ' || replace(p_sender::text, '_', ' ') || ' message',
    'Reply within 24 hours (form).', 'info');
  return v_id;
end $$;
revoke all on function public.submit_lead(public.lead_sender, text, text, text, text, text, text) from public;
grant execute on function public.submit_lead(public.lead_sender, text, text, text, text, text, text) to anon, authenticated;

-- Staff intake for mail, WhatsApp, phone or in-person contacts (admins and agents).
create or replace function public.staff_record_lead(p_sender public.lead_sender, p_channel text, p_message text,
  p_email text default null, p_phone text default null, p_name text default null, p_locale text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not (private.is_admin() or private.my_support_team() is not null) then
    raise exception 'Support staff only' using errcode = '42501';
  end if;
  insert into public.leads (sender, channel, team, name, email, phone, message, locale, sla_due_at)
  values (p_sender, p_channel, private.route_lead(p_sender), nullif(trim(p_name), ''),
          nullif(lower(trim(p_email)), ''), nullif(trim(p_phone), ''), trim(p_message), p_locale, now())
  returning id into v_id;
  insert into public.lead_contacts (lead_id, kind, channel, summary)
  values (v_id, 'inbound', p_channel, 'Recorded by staff');
  perform private.notify_lead_team(v_id, 'New ' || replace(p_sender::text, '_', ' ') || ' contact',
    format('Reply within %s hours (%s).', private.lead_sla_hours(p_sender, p_channel), p_channel), 'info');
  return v_id;
end $$;
revoke all on function public.staff_record_lead(public.lead_sender, text, text, text, text, text, text) from public, anon;
grant execute on function public.staff_record_lead(public.lead_sender, text, text, text, text, text, text) to authenticated;

-- Assign or hand over. Admins assign anyone allowed; an agent may claim a new lead of their team,
-- and the owner of a commercial lead may hand it to a guide while Assigned (never a B2B lead).
create or replace function public.assign_lead(p_lead uuid, p_owner uuid, p_team public.lead_team default null)
returns public.lead_state language plpgsql security definer set search_path = '' as $$
declare l public.leads; me uuid := (select auth.uid()); v_team public.lead_team;
begin
  select * into l from public.leads where id = p_lead for update;
  if not found or not private.can_see_lead(l.owner_id, l.team) then
    raise exception 'Lead not found' using errcode = 'P0002';
  end if;
  v_team := coalesce(p_team, l.team);
  if not (private.is_admin()
          or (l.state = 'new' and p_owner = me and v_team = l.team)
          or (l.state = 'assigned' and l.owner_id = me)) then
    raise exception 'You cannot assign this lead' using errcode = '42501';
  end if;
  update public.leads set state = 'assigned', owner_id = p_owner, team = v_team where id = p_lead;
  if p_owner is distinct from me then
    insert into public.notifications (user_id, title, message, type)
    values (p_owner, 'Lead assigned to you', format('Reply by %s.', to_char(l.sla_due_at at time zone 'Africa/Casablanca',
      'DD Mon HH24:MI')), 'info');
  end if;
  return 'assigned';
end $$;
revoke all on function public.assign_lead(uuid, uuid, public.lead_team) from public, anon;
grant execute on function public.assign_lead(uuid, uuid, public.lead_team) to authenticated;

-- Log a contact. The first outbound contact on an Assigned lead stamps the reply time and moves it to Contacted.
create or replace function public.log_lead_contact(p_lead uuid, p_kind text, p_summary text,
  p_channel text default null, p_template text default null)
returns public.lead_state language plpgsql security definer set search_path = '' as $$
declare l public.leads; v_state public.lead_state;
begin
  select * into l from public.leads where id = p_lead for update;
  if not found or not private.can_see_lead(l.owner_id, l.team) then
    raise exception 'Lead not found' using errcode = 'P0002';
  end if;
  v_state := l.state;
  if not (private.is_admin() or l.owner_id = (select auth.uid())) then
    raise exception 'Only the owner logs contacts on this lead' using errcode = '42501';
  end if;
  if p_kind not in ('inbound', 'outbound', 'note') then
    raise exception 'Kind must be inbound, outbound or note' using errcode = '22023';
  end if;
  if p_kind = 'outbound' and l.state = 'new' then
    raise exception 'Assign the lead before contacting' using errcode = '42501';
  end if;
  insert into public.lead_contacts (lead_id, kind, channel, summary, template_key)
  values (p_lead, p_kind, p_channel, trim(p_summary), p_template);
  if p_kind = 'outbound' and l.state not in ('booked', 'lost') then
    update public.leads
       set first_response_at = coalesce(first_response_at, now()),
           state = case when state = 'assigned' then 'contacted'::public.lead_state else state end
     where id = p_lead
    returning state into v_state;
  end if;
  return v_state;
end $$;
revoke all on function public.log_lead_contact(uuid, text, text, text, text) from public, anon;
grant execute on function public.log_lead_contact(uuid, text, text, text, text) to authenticated;

-- Move forward: Qualified, Booked (optional booking link) or Lost (reason required). Owner or admin.
create or replace function public.move_lead(p_lead uuid, p_state public.lead_state,
  p_lost_reason text default null, p_booking uuid default null)
returns public.lead_state language plpgsql security definer set search_path = '' as $$
declare l public.leads;
begin
  select * into l from public.leads where id = p_lead for update;
  if not found or not private.can_see_lead(l.owner_id, l.team) then
    raise exception 'Lead not found' using errcode = 'P0002';
  end if;
  if not (private.is_admin() or l.owner_id = (select auth.uid())) then
    raise exception 'Only the owner moves this lead' using errcode = '42501';
  end if;
  if p_state in ('assigned', 'contacted') then
    raise exception 'Use assign_lead or log an outbound contact' using errcode = '22023';
  end if;
  update public.leads
     set state = p_state,
         lost_reason = case when p_state = 'lost' then nullif(trim(p_lost_reason), '') else lost_reason end,
         booking_id = case when p_state = 'booked' then coalesce(p_booking, booking_id) else booking_id end
   where id = p_lead;
  return p_state;
end $$;
revoke all on function public.move_lead(uuid, public.lead_state, text, uuid) from public, anon;
grant execute on function public.move_lead(uuid, public.lead_state, text, uuid) to authenticated;

-- ---------- 7. SLA breaches (MSJ-322) ----------
-- Open leads with no reply past their due time. Admins see all; agents see what they can see.
create or replace function public.lead_sla_breaches()
returns table (lead_id uuid, sender public.lead_sender, channel text, team public.lead_team,
               state public.lead_state, owner_id uuid, sla_due_at timestamptz, hours_late numeric)
language sql stable security definer set search_path = '' as $$
  select l.id, l.sender, l.channel, l.team, l.state, l.owner_id, l.sla_due_at,
         round(extract(epoch from now() - l.sla_due_at) / 3600, 1)
  from public.leads l
  where l.state in ('new', 'assigned') and l.first_response_at is null and l.sla_due_at < now()
    and private.can_see_lead(l.owner_id, l.team)
  order by l.sla_due_at;
$$;
revoke all on function public.lead_sla_breaches() from public, anon;
grant execute on function public.lead_sla_breaches() to authenticated;

-- Hourly: one warning per breached lead to its owner (or team) and the admins. Never repeated.
create or replace function private.alert_lead_sla_breaches()
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0;
begin
  for r in select id, sender, team from public.leads
            where state in ('new', 'assigned') and first_response_at is null
              and sla_due_at < now() and sla_alerted_at is null
            for update skip locked loop
    perform private.notify_lead_team(r.id, 'Reply overdue',
      format('A %s message (%s team) has had no reply within its SLA.', replace(r.sender::text, '_', ' '), r.team), 'warning');
    update public.leads set sla_alerted_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function private.alert_lead_sla_breaches() from public;
select cron.schedule('alert-lead-sla-breaches', '7 * * * *', 'select private.alert_lead_sla_breaches()');

-- ---------- 8. Retention: support records are kept 24 months (privacy policy) ----------
create or replace function private.purge_expired_leads()
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('app.lead_purge', 'on', true);
  delete from public.leads where updated_at < now() - interval '24 months';
  perform set_config('app.lead_purge', 'off', true);
end $$;
revoke all on function private.purge_expired_leads() from public;
select cron.schedule('purge-expired-leads', '30 3 * * *', 'select private.purge_expired_leads()');

-- ---------- 9. IAM catalogue (shown in Admin → IAM & environments) ----------
insert into public.iam_permissions (key, description, category, admin_only) values
  ('leads.read_all',  'See every lead and contact log, including data requests and unrouted mail', 'support', true),
  ('support.manage',  'Add or remove commercial and guide support agents',                        'support', true)
on conflict (key) do update set description = excluded.description, category = excluded.category,
  admin_only = excluded.admin_only;
insert into public.iam_role_permissions (role, permission, granted_by)
select r.role, p.key, null
from public.iam_permissions p
cross join (values ('admin'::public.app_role), ('super_admin'::public.app_role)) as r(role)
where p.key in ('leads.read_all', 'support.manage')
on conflict (role, permission) do nothing;
