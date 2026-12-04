-- MSJ-292: admin editor for internal documents (business plan).
-- 1. The body shape is checked in Postgres, so a bad save can never break the page.
-- 2. Every save keeps the previous version (history, restore).
-- 3. Saves go through save_internal_document(), which refuses a save made on an outdated copy.
-- Security invoker everywhere: RLS (business_plan.edit / business_plan.read, migration 031) decides.

-- 1. Shape: { kicker?, intro?, sections: [{ id, title, blocks: [p | list | checklist | table] }] }
create or replace function private.valid_internal_doc(_body jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare s jsonb; b jsonb; i jsonb; r jsonb; ncol int;
begin
  if jsonb_typeof(_body) <> 'object' or jsonb_typeof(_body->'sections') <> 'array' then return false; end if;
  if octet_length(_body::text) > 200000 or jsonb_array_length(_body->'sections') > 60 then return false; end if;
  if _body ? 'kicker' and jsonb_typeof(_body->'kicker') <> 'string' then return false; end if;
  if _body ? 'intro' and jsonb_typeof(_body->'intro') <> 'string' then return false; end if;
  for s in select * from jsonb_array_elements(_body->'sections') loop
    if jsonb_typeof(s->'id') <> 'string' or coalesce(s->>'id', '') !~ '^[a-z0-9-]{1,60}$' then return false; end if;
    if jsonb_typeof(s->'title') <> 'string' or length(trim(s->>'title')) not between 1 and 200 then return false; end if;
    if jsonb_typeof(s->'blocks') <> 'array' or jsonb_array_length(s->'blocks') > 40 then return false; end if;
    for b in select * from jsonb_array_elements(s->'blocks') loop
      case b->>'type'
        when 'p' then
          if jsonb_typeof(b->'text') <> 'string' then return false; end if;
        when 'list' then
          if jsonb_typeof(b->'items') <> 'array' then return false; end if;
          for i in select * from jsonb_array_elements(b->'items') loop
            if jsonb_typeof(i->'text') <> 'string' or (i ? 'label' and jsonb_typeof(i->'label') <> 'string') then return false; end if;
          end loop;
        when 'checklist' then
          if jsonb_typeof(b->'items') <> 'array' then return false; end if;
          for i in select * from jsonb_array_elements(b->'items') loop
            if jsonb_typeof(i->'text') <> 'string' or jsonb_typeof(i->'done') <> 'boolean' then return false; end if;
          end loop;
        when 'table' then
          if jsonb_typeof(b->'head') <> 'array' or jsonb_typeof(b->'rows') <> 'array' then return false; end if;
          ncol := jsonb_array_length(b->'head');
          if ncol not between 1 and 8 then return false; end if;
          if exists (select 1 from jsonb_array_elements(b->'head') h where jsonb_typeof(h) <> 'string') then return false; end if;
          for r in select * from jsonb_array_elements(b->'rows') loop
            if jsonb_typeof(r) <> 'array' or jsonb_array_length(r) <> ncol then return false; end if;
            if exists (select 1 from jsonb_array_elements(r) c where jsonb_typeof(c) <> 'string') then return false; end if;
          end loop;
        else return false;
      end case;
    end loop;
  end loop;
  return true;
end $$;

revoke all on function private.valid_internal_doc(jsonb) from public;
grant execute on function private.valid_internal_doc(jsonb) to authenticated;

alter table public.internal_documents drop constraint if exists internal_documents_body_shape;
alter table public.internal_documents add constraint internal_documents_body_shape check (private.valid_internal_doc(body));

-- 2. History: the row as it was before each save.
create table if not exists public.internal_document_versions (
  id         bigint generated always as identity primary key,
  slug       text not null references public.internal_documents(slug) on delete cascade,
  title      text not null,
  body       jsonb not null,
  saved_at   timestamptz not null,
  saved_by   uuid references auth.users(id) on delete set null
);
create index if not exists internal_document_versions_slug_idx on public.internal_document_versions (slug, id desc);
create index if not exists internal_document_versions_saved_by_idx on public.internal_document_versions (saved_by);

create or replace function private.keep_internal_document_version()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.body is distinct from old.body or new.title is distinct from old.title then
    insert into public.internal_document_versions (slug, title, body, saved_at, saved_by)
    values (old.slug, old.title, old.body, old.updated_at, old.updated_by);
    new.updated_by := (select auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists internal_documents_keep_version on public.internal_documents;
create trigger internal_documents_keep_version before update on public.internal_documents
  for each row execute function private.keep_internal_document_version();

alter table public.internal_document_versions enable row level security;
drop policy if exists internal_document_versions_select on public.internal_document_versions;
create policy internal_document_versions_select on public.internal_document_versions for select to authenticated
  using (exists (select 1 from public.internal_documents d
                 where d.slug = internal_document_versions.slug and (select private.has_permission(d.edit_permission))));
revoke all on public.internal_document_versions from anon, authenticated;
grant select on public.internal_document_versions to authenticated;

-- 3. Save with a stale-copy check. Invoker: the UPDATE runs under RLS (business_plan.edit).
create or replace function public.save_internal_document(p_slug text, p_title text, p_body jsonb, p_expected_updated_at timestamptz)
returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare v_now timestamptz;
begin
  if not exists (select 1 from public.internal_documents d
                 where d.slug = p_slug and private.has_permission(d.edit_permission)) then
    raise exception 'Not allowed to edit this document' using errcode = '42501';
  end if;
  if not private.valid_internal_doc(p_body) then
    raise exception 'The document is not in the expected format' using errcode = '22023';
  end if;
  update public.internal_documents
     set title = trim(p_title), body = p_body
   where slug = p_slug and updated_at = p_expected_updated_at
  returning updated_at into v_now;
  if v_now is null then
    raise exception 'This document was changed since you opened it. Reload it, then save again.' using errcode = '40001';
  end if;
  return v_now;
end $$;
revoke all on function public.save_internal_document(text, text, jsonb, timestamptz) from public, anon;
grant execute on function public.save_internal_document(text, text, jsonb, timestamptz) to authenticated;
