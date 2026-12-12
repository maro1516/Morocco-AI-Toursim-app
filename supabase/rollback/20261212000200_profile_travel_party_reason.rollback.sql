-- Rollback of 20261212000200_profile_travel_party_reason.sql (MSJ-488). Drops the two profile fields:
-- travellers lose their saved "who travels" and "reason for the trip" (the planner falls back to its defaults).
alter table public.profiles drop constraint if exists profiles_travel_party_chk;
alter table public.profiles drop constraint if exists profiles_trip_reason_chk;
alter table public.profiles drop column if exists travel_party;
alter table public.profiles drop column if exists trip_reason;
delete from supabase_migrations.schema_migrations where version = '20261212000200';
