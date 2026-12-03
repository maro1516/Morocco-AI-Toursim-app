-- MSJ-248: "Hidden gem of the week". A person (admin) picks one place a week; nothing is generated.
-- Everyone can read published gems whose week has started; only admins write.
create table public.hidden_gems (
  id            uuid primary key default gen_random_uuid(),
  week_start    date not null unique,
  place         text not null check (char_length(place) between 1 and 120),
  city_name     text check (city_name is null or char_length(city_name) <= 120),
  title_en      text not null check (char_length(title_en) between 1 and 120),
  title_fr      text check (title_fr is null or char_length(title_fr) <= 120),
  title_ar      text check (title_ar is null or char_length(title_ar) <= 120),
  body_en       text not null check (char_length(body_en) between 20 and 700),
  body_fr       text check (body_fr is null or char_length(body_fr) <= 700),
  body_ar       text check (body_ar is null or char_length(body_ar) <= 700),
  image_url     text check (image_url is null or image_url ~ '^https://'),
  suggested_by  text check (suggested_by is null or char_length(suggested_by) <= 120),
  sponsored     boolean not null default false,
  published     boolean not null default false,
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.hidden_gems is 'MSJ-248: weekly hidden gem chosen by a person; "Suggested by" and "Sponsored" labels are shown when set.';
create index hidden_gems_created_by_idx on public.hidden_gems (created_by);

alter table public.hidden_gems enable row level security;
create policy hidden_gems_read on public.hidden_gems for select to anon, authenticated
  using (published and week_start <= current_date);
create policy hidden_gems_admin on public.hidden_gems for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant select on public.hidden_gems to anon, authenticated;
grant insert, update, delete on public.hidden_gems to authenticated; -- admins only, by the policy above

create trigger hidden_gems_touch before update on public.hidden_gems
  for each row execute function private.touch_updated_at();
