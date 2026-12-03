-- MSJ-61: new tables are not exposed by default (migration 002); RLS above still decides who may do what.
grant insert on public.feedback to anon, authenticated;
grant select, delete on public.feedback to authenticated;
