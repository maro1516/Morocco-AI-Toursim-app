-- MSJ-488: remember who travels and the reason for the trip in the traveller profile, so the trip
-- planner starts from them (like travel_style and budget_level, migration 20261201000007).
-- Values are exactly the planner's choices (types.ts TRAVEL_PARTIES / TRIP_REASONS); null = not set.
-- Access: no new grant or policy. Users edit only their own row through the existing profiles_update
-- policy (id = auth.uid() or admin); profiles_guard still blocks email, company and approver changes.
-- Idempotent: safe to run again.
alter table public.profiles
  add column if not exists travel_party text,
  add column if not exists trip_reason text;

alter table public.profiles drop constraint if exists profiles_travel_party_chk;
alter table public.profiles add constraint profiles_travel_party_chk
  check (travel_party is null or travel_party in ('solo','couple','family','friends'));

alter table public.profiles drop constraint if exists profiles_trip_reason_chk;
alter table public.profiles add constraint profiles_trip_reason_chk
  check (trip_reason is null or trip_reason in ('holiday','family_visit','spiritual'));

comment on column public.profiles.travel_party is 'Who usually travels (solo, couple, family, friends); prefills the trip planner (MSJ-488)';
comment on column public.profiles.trip_reason is 'Usual reason for the trip (holiday, family_visit, spiritual); prefills the trip planner (MSJ-488)';
