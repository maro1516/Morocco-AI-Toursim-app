-- MSJ: super admin role. Enum values must be committed before use, so this is its own migration.
alter type public.app_role add value if not exists 'super_admin' before 'admin';
