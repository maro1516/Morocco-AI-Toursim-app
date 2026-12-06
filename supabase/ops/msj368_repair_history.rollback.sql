-- MSJ-368 rollback: put the migration history back exactly as it was before msj368_repair_history.sql.
-- History table only. Run only if the repair has to be undone (and before 033/034 are applied, or
-- revert those first: see the Revert line at the top of each file).
begin;
do $$ begin
  if to_regclass('supabase_migrations.schema_migrations_bak_msj368') is null then
    raise exception 'MSJ-368: backup table missing, nothing to restore';
  end if;
end $$;
delete from supabase_migrations.schema_migrations;
insert into supabase_migrations.schema_migrations select * from supabase_migrations.schema_migrations_bak_msj368;
commit;
-- Once the repair is confirmed (check script green for a week), drop the backup:
--   drop table supabase_migrations.schema_migrations_bak_msj368;
