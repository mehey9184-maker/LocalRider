-- READ-ONLY inventory. This is metadata only; no rows or personal data are read.
-- Run only against an independently verified target connection; inspect results.
BEGIN READ ONLY;
SELECT current_database() AS database_name, current_user AS reviewer_role,
       current_setting('server_version') AS postgres_version;
SELECT r.rolname, r.rolsuper, r.rolbypassrls
  FROM pg_catalog.pg_roles r
 WHERE r.rolname IN ('anon','authenticated','service_role');
-- Missing optional tables are acceptable. Missing canonical objects are a blocker.
SELECT names.name AS relation_name, c.oid IS NOT NULL AS present,
       c.relkind, c.relrowsecurity, c.relforcerowsecurity
  FROM (VALUES ('chat_messages'),('order_messages'),('rider_chat_messages'),
               ('rider_notifications'),('rider_profiles'),('rider_connections'),
               ('rider_locations'),('orders')) AS names(name)
  LEFT JOIN pg_catalog.pg_class c
         ON c.oid=to_regclass('public.'||names.name)
 ORDER BY names.name;
SELECT table_name, column_name, data_type, udt_name, is_nullable
  FROM information_schema.columns
 WHERE table_schema='public'
   AND table_name IN ('order_messages','rider_chat_messages','rider_profiles','rider_locations')
 ORDER BY table_name,ordinal_position;
SELECT tablename, policyname, permissive, roles, cmd, qual, with_check
  FROM pg_catalog.pg_policies
 WHERE schemaname='public'
   AND tablename IN ('chat_messages','order_messages','rider_chat_messages','rider_notifications','rider_locations')
 ORDER BY tablename,policyname;
SELECT c.relname, r.rolname,
       has_table_privilege(r.oid,c.oid,'SELECT') AS table_select,
       has_table_privilege(r.oid,c.oid,'INSERT') AS table_insert,
       has_table_privilege(r.oid,c.oid,'UPDATE') AS table_update,
       has_table_privilege(r.oid,c.oid,'DELETE') AS table_delete,
       has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES') AS any_column_access
  FROM pg_catalog.pg_class c
  CROSS JOIN pg_catalog.pg_roles r
 WHERE c.oid IN (to_regclass('public.chat_messages'),to_regclass('public.order_messages'),
                 to_regclass('public.rider_chat_messages'),to_regclass('public.rider_notifications'),
                 to_regclass('public.rider_locations'))
   AND r.rolname IN ('anon','authenticated','service_role')
 ORDER BY c.relname,r.rolname;
SELECT p.oid::regprocedure AS function_signature, p.prosecdef AS security_definer,
       r.rolname, has_function_privilege(r.oid,p.oid,'EXECUTE') AS can_execute
  FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
 CROSS JOIN pg_catalog.pg_roles r
 WHERE n.nspname='public' AND p.proname IN ('nudge_rider','nudge_rider_by_id','is_shop_owner')
   AND r.rolname IN ('anon','authenticated','service_role')
 ORDER BY p.oid::regprocedure::text,r.rolname;
COMMIT;
