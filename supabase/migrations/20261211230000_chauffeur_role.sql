-- Car rental with a chauffeur (driver): new platform role `chauffeur`.
-- Kept alone in its own migration because a new enum value cannot be used in the transaction that adds it
-- (same pattern as 028 before 029). The tables, rules and functions that use it are in 20261211230001.
-- Revert: an enum value cannot be dropped; remove it from iac/access/policy.json only once no row uses it.
alter type public.app_role add value if not exists 'chauffeur';
