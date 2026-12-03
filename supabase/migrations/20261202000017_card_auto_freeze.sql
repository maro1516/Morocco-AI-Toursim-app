-- MSJ-76: a card whose spending reaches its limit is frozen by the database, and cannot be
-- unfrozen until a finance manager raises the limit. Runs after cards_guard (alphabetical order).
create or replace function private.cards_auto_freeze()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.spend_limit > 0 and new.spent >= new.spend_limit then new.status := 'frozen'; end if;
  return new;
end $$;
create trigger cards_zz_auto_freeze before insert or update on public.virtual_cards
  for each row execute function private.cards_auto_freeze();
