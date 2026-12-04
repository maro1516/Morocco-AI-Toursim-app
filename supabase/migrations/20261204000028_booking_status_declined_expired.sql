-- MSJ-260: a partner can decline a request, and an unanswered request expires (MSJ-261).
-- Own migration: a new enum value must be committed before any statement uses it.
-- NOT APPLIED BY THE AGENT: listed for owner approval (MSJ-233). Revert: not possible for enum values (harmless if unused).
alter type public.booking_status add value if not exists 'declined';
alter type public.booking_status add value if not exists 'expired';
