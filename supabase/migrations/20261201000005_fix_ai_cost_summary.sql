-- Fix: inside plpgsql the output column "tokens" shadowed ai_usage.tokens ("column reference is ambiguous").
create or replace function public.ai_cost_summary(p_days integer default 30)
returns table (calls bigint, tokens bigint, signed_in_users bigint, guest_keys bigint,
               usd_per_million_tokens numeric, est_cost_usd numeric, est_cost_per_user_usd numeric)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare rate numeric;
begin
  if not (select private.is_admin()) then raise exception 'admins only' using errcode = '42501'; end if;
  select nullif(s.value::text, 'null')::numeric into rate from public.app_settings s where s.key = 'ai_usd_per_million_tokens';
  return query
  select count(*), coalesce(sum(u.tokens), 0)::bigint, count(distinct u.user_id), count(distinct u.client_key), rate,
         round(coalesce(sum(u.tokens), 0) / 1e6 * rate, 4),
         round(coalesce(sum(u.tokens), 0) / 1e6 * rate / nullif(count(distinct u.user_id) + count(distinct u.client_key), 0), 4)
  from public.ai_usage u
  where u.created_at > now() - make_interval(days => greatest(1, least(p_days, 365)));
end $$;
