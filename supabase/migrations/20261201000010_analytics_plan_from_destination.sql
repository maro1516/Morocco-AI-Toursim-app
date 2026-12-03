-- MSJ-168: allow the consent-gated event fired by "Plan a trip to <Name>" on destination pages.
alter table public.analytics_events drop constraint analytics_events_name_check;
alter table public.analytics_events add constraint analytics_events_name_check check (name in (
  'page_view', 'sign_up', 'sign_in', 'chat_question', 'itinerary_generated', 'itinerary_saved',
  'destination_opened', 'booking_requested', 'expense_submitted', 'seller_applied',
  'plan_from_destination'));
