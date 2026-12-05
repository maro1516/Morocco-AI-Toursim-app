-- MSJ-227 (Perk benchmark): read-only MCP connector. The Edge Function `mcp` answers with the caller's own token, so
-- the same RLS as the app applies (no service key). Every tool call goes through log_mcp_call(), which enforces the
-- rate limit and keeps an audit trail (90 days).

create table if not exists public.mcp_calls (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_id  text check (client_id is null or char_length(client_id) <= 100),
  tool       text not null check (char_length(tool) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists mcp_calls_user_time_idx on public.mcp_calls(user_id, created_at desc);

alter table public.mcp_calls enable row level security;
-- People see their own calls (and admins all); nobody writes directly: log_mcp_call() is the only way in.
create policy mcp_calls_select on public.mcp_calls for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

/** Records one tool call for the signed-in user, refusing it past 30 calls a minute or 500 a day. */
create or replace function public.log_mcp_call(_tool text, _client text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); per_min int; per_day int;
begin
  if me is null then raise exception 'Sign in first'; end if;
  if _tool is null or _tool !~ '^[a-z_]{1,60}$' then raise exception 'Unknown tool'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text, 227));
  select count(*) filter (where created_at > now() - interval '1 minute'), count(*) into per_min, per_day
    from public.mcp_calls where user_id = me and created_at > now() - interval '1 day';
  if per_min >= 30 or per_day >= 500 then
    raise exception 'rate_limited: too many requests, try again in a minute' using errcode = 'P0001';
  end if;
  insert into public.mcp_calls (user_id, client_id, tool) values (me, left(_client, 100), _tool);
end $$;
revoke all on function public.log_mcp_call(text, text) from public, anon;
grant execute on function public.log_mcp_call(text, text) to authenticated;

create or replace function private.purge_old_mcp_calls()
returns void language sql security definer set search_path = '' as $$
  delete from public.mcp_calls where created_at < now() - interval '90 days';
$$;
select cron.schedule('mcp-calls-retention', '37 3 * * *', 'select private.purge_old_mcp_calls()');
