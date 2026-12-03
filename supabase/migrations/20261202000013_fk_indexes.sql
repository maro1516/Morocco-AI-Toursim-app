-- MSJ-9 security/performance review: cover the foreign keys the advisor flagged.
create index if not exists analytics_events_user_idx on public.analytics_events(user_id);
create index if not exists client_errors_user_idx on public.client_errors(user_id);
create index if not exists feedback_user_idx on public.feedback(user_id);
create index if not exists stall_applications_reviewed_by_idx on public.stall_applications(reviewed_by);
create index if not exists stall_applications_stall_idx on public.stall_applications(stall_id);
