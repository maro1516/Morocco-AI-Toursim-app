-- MSJ-342 (epic MSJ-336): four consent-gated events for the youth section experiment.
-- Adds to the list from 019; no data change. Never edit an applied migration: this one only widens the check.
alter table public.analytics_events drop constraint analytics_events_name_check;
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_view', 'sign_up', 'sign_in', 'chat_question', 'itinerary_generated', 'itinerary_saved',
  'destination_opened', 'booking_requested', 'expense_submitted', 'seller_applied',
  'plan_from_destination', 'experiment_view',
  'youth_section_view', 'youth_mood_pick', 'youth_share', 'youth_notify'));
