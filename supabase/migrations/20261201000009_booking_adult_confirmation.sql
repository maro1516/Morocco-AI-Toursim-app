-- MSJ-161: every booking request records that the requester confirmed being 18 or older.
-- Enforced by the database (a CHECK constraint applies to every insert, whatever the client),
-- not only by the form. No date of birth is collected.
alter table public.bookings
  add column adult_confirmed    boolean not null default false,
  add column adult_confirmed_at timestamptz;

-- The table was empty when this ran, so the constraint is validated for all rows.
alter table public.bookings
  add constraint bookings_adult_confirmed_chk check (adult_confirmed);

-- Time of the confirmation, set by the server, never by the client.
create or replace function private.bookings_adult_stamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.adult_confirmed_at := now();
  else
    new.adult_confirmed := old.adult_confirmed;
    new.adult_confirmed_at := old.adult_confirmed_at;
  end if;
  return new;
end $$;
create trigger bookings_adult_stamp before insert or update on public.bookings
  for each row execute function private.bookings_adult_stamp();

comment on column public.bookings.adult_confirmed is 'Requester ticked "I confirm I am 18 or older" (MSJ-161). Must be true.';
