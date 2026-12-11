-- Rollback for 20261212000100_tenant_lifecycle_events.sql (MSJ-494). Drops only what that migration added.
-- The journal and the checks are lost; organisations keep every row and their published flag.
begin;
drop view if exists public.reservations;
drop function if exists public.my_organisations();
drop function if exists public.admin_record_check(uuid, text, text, date, text);
drop function if exists public.admin_set_organisation_status(uuid, text, text);
drop function if exists public.submit_organisation_for_review(uuid, boolean);

drop trigger if exists guest_booking_requests_event on public.guest_booking_requests;
drop trigger if exists bookings_event on public.bookings;
drop trigger if exists memberships_event on public.memberships;
drop trigger if exists organisation_checks_event on public.organisation_checks;
drop trigger if exists offers_publish_event on public.offers;
drop trigger if exists organisations_lifecycle_event on public.organisations;
drop trigger if exists organisations_lifecycle_guard on public.organisations;

drop function if exists private.guest_request_event();
drop function if exists private.booking_event();
drop function if exists private.membership_event();
drop function if exists private.check_event();
drop function if exists private.offer_publish_event();
drop function if exists private.organisation_lifecycle_event();
drop function if exists private.organisation_lifecycle_guard();

drop table if exists public.domain_events;
drop function if exists private.domain_events_immutable();
drop function if exists private.emit_event(text, text, uuid, uuid, uuid, jsonb);
drop table if exists public.organisation_checks;
drop function if exists private.lifecycle_allowed(text, text, boolean);
drop function if exists private.required_checks(text);

drop index if exists public.organisations_lifecycle_idx;
alter table public.organisations drop column if exists status_reason,
                                 drop column if exists status_changed_at,
                                 drop column if exists lifecycle_status;
commit;
