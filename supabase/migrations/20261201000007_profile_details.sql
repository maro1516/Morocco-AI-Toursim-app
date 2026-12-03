-- Traveller profile details (MSJ profile story). Users edit their own row through
-- the existing profiles_update policy; profiles_guard still protects email/company.
alter table public.profiles
  add column if not exists home_country text,
  add column if not exists bio text,
  add column if not exists travel_style text,
  add column if not exists interests text[] not null default '{}',
  add column if not exists preferred_language text not null default 'en',
  add column if not exists budget_level text;

alter table public.profiles
  add constraint profiles_home_country_len check (home_country is null or char_length(home_country) <= 80),
  add constraint profiles_bio_len check (bio is null or char_length(bio) <= 300),
  add constraint profiles_name_len check (name is null or char_length(name) <= 120),
  add constraint profiles_travel_style_chk check (travel_style is null or travel_style in ('culture','adventure','relaxation','history','art','coastal','culinary','business')),
  add constraint profiles_interests_chk check (cardinality(interests) <= 10),
  add constraint profiles_language_chk check (preferred_language in ('en','fr','ar')),
  add constraint profiles_budget_chk check (budget_level is null or budget_level in ('backpacker','moderate','luxury'));
