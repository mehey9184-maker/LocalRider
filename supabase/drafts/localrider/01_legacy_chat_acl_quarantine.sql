-- DRAFT ONLY. Not a Supabase migration; never execute automatically.
-- Separate owner approval and verified target/compatibility are required.
-- Only narrows access to optional obsolete chat fallback tables from the retired
-- Rider scripts. Does not create, drop, truncate, read or mutate application rows.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Deliberately unset by default. See README for operator-controlled staging gate.
DO $quarantine$
DECLARE
  legacy_table text;
  rel oid;
  expected_columns text[];
  actual_columns text[];
  column_list text;
  access_role text;
  priv text;
  service_before jsonb;
  service_after jsonb;
  table_privs text[] := ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'];
  column_privs text[] := ARRAY['SELECT','INSERT','UPDATE','REFERENCES'];
BEGIN
  IF current_setting('localeats.localrider_acl_approved', true) IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'LOCALRIDER_ACL_EXPLICIT_APPROVAL_REQUIRED';
  END IF;
  IF current_setting('localeats.localrider_acl_database', true) IS DISTINCT FROM current_database() THEN
    RAISE EXCEPTION 'LOCALRIDER_ACL_TARGET_MISMATCH';
  END IF;
  IF (SELECT count(*) FROM pg_catalog.pg_roles
       WHERE rolname IN ('anon','authenticated') AND NOT rolsuper AND NOT rolbypassrls) <> 2
     OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname='service_role' AND rolbypassrls) THEN
    RAISE EXCEPTION 'LOCALRIDER_ACL_ROLE_DRIFT';
  END IF;
  -- MAINTAIN is a table privilege from PostgreSQL 17.
  IF current_setting('server_version_num')::integer >= 170000 THEN
    table_privs := array_append(table_privs,'MAINTAIN');
  END IF;

  FOREACH legacy_table IN ARRAY ARRAY['order_messages','rider_chat_messages'] LOOP
    rel := to_regclass('public.'||legacy_table);
    IF rel IS NULL THEN CONTINUE; END IF;
    EXECUTE format('LOCK TABLE public.%I IN ACCESS EXCLUSIVE MODE', legacy_table);
    rel := to_regclass('public.'||legacy_table);
    IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class
                    WHERE oid=rel AND relkind='r' AND relrowsecurity)
       OR EXISTS (SELECT 1 FROM pg_catalog.pg_inherits WHERE inhrelid=rel OR inhparent=rel) THEN
      RAISE EXCEPTION 'LOCALRIDER_ACL_SCHEMA_DRIFT: % is not a standalone RLS table', legacy_table;
    END IF;

    -- Exact column names, PostgreSQL types and nullability from the archived
    -- legacy scripts. Unknown/repurposed tables are never silently modified.
    expected_columns := CASE legacy_table
      WHEN 'order_messages' THEN ARRAY[
        'id:uuid:true','order_id:uuid:true','sender_role:text:true','sender_id:text:true',
        'sender_name:text:false','message:text:true','created_at:timestamp with time zone:false',
        'is_read:boolean:false','is_delivered:boolean:false']
      ELSE ARRAY[
        'id:uuid:true','order_id:uuid:true','sender_id:text:true','recipient_id:text:false',
        'sender_type:text:true','sender_name:text:false','message:text:true',
        'created_at:timestamp with time zone:false','is_read:boolean:false','is_delivered:boolean:false']
      END;
    SELECT array_agg(attname||':'||format_type(atttypid,atttypmod)||':'||attnotnull::text ORDER BY attnum),
           string_agg(quote_ident(attname),',' ORDER BY attnum)
      INTO actual_columns, column_list
      FROM pg_catalog.pg_attribute
     WHERE attrelid=rel AND attnum>0 AND NOT attisdropped;
    IF actual_columns IS DISTINCT FROM expected_columns THEN
      RAISE EXCEPTION 'LOCALRIDER_ACL_SCHEMA_DRIFT: unexpected columns for %',legacy_table;
    END IF;

    -- Only the two exactly known permissive policies may exist (or neither,
    -- after quarantine). Different expressions/roles, custom policies, or new
    -- use cases require a new reviewed migration.
    IF EXISTS (
      SELECT 1 FROM pg_catalog.pg_policies
       WHERE schemaname='public' AND tablename=legacy_table
         AND NOT (
            (policyname='Allow public read access to '||legacy_table
             AND permissive='PERMISSIVE' AND roles=ARRAY['public']::name[]
             AND cmd='SELECT' AND qual IS NOT DISTINCT FROM 'true' AND with_check IS NULL)
          OR
            (policyname='Allow public insert access to '||legacy_table
             AND permissive='PERMISSIVE' AND roles=ARRAY['public']::name[]
             AND cmd='INSERT' AND qual IS NULL AND with_check IS NOT DISTINCT FROM 'true')
         )
    ) THEN
      RAISE EXCEPTION 'LOCALRIDER_ACL_POLICY_DRIFT: %',legacy_table;
    END IF;

    -- Capture effective service privileges including column grants; no new
    -- grants are introduced. Losing a privilege via PUBLIC/inheritance aborts.
    SELECT jsonb_object_agg(k,v) INTO service_before FROM (
      SELECT 'table:'||p AS k, has_table_privilege('service_role',rel,p) AS v
        FROM unnest(table_privs) AS p
      UNION ALL
      SELECT 'column:'||a.attname||':'||p AS k,
             has_column_privilege('service_role',rel,a.attnum,p) AS v
        FROM pg_catalog.pg_attribute a CROSS JOIN unnest(column_privs) AS p
       WHERE a.attrelid=rel AND a.attnum>0 AND NOT a.attisdropped
    ) s;

    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC, anon, authenticated RESTRICT',legacy_table);
    EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE public.%I FROM PUBLIC, anon, authenticated RESTRICT',column_list,legacy_table);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I','Allow public read access to '||legacy_table,legacy_table);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I','Allow public insert access to '||legacy_table,legacy_table);

    FOREACH access_role IN ARRAY ARRAY['anon','authenticated'] LOOP
      FOREACH priv IN ARRAY table_privs LOOP
        IF has_table_privilege(access_role,rel,priv) THEN
          RAISE EXCEPTION 'LOCALRIDER_ACL_BROWSER_ACCESS_REMAINS: % % %',legacy_table,access_role,priv;
        END IF;
      END LOOP;
      FOREACH priv IN ARRAY column_privs LOOP
        IF has_any_column_privilege(access_role,rel,priv) THEN
          RAISE EXCEPTION 'LOCALRIDER_ACL_BROWSER_ACCESS_REMAINS: % % column %',legacy_table,access_role,priv;
        END IF;
      END LOOP;
    END LOOP;

    SELECT jsonb_object_agg(k,v) INTO service_after FROM (
      SELECT 'table:'||p AS k, has_table_privilege('service_role',rel,p) AS v
        FROM unnest(table_privs) AS p
      UNION ALL
      SELECT 'column:'||a.attname||':'||p AS k,
             has_column_privilege('service_role',rel,a.attnum,p) AS v
        FROM pg_catalog.pg_attribute a CROSS JOIN unnest(column_privs) AS p
       WHERE a.attrelid=rel AND a.attnum>0 AND NOT a.attisdropped
    ) s;
    IF service_after IS DISTINCT FROM service_before THEN
      RAISE EXCEPTION 'LOCALRIDER_ACL_SERVICE_PRIVILEGE_DRIFT: %',legacy_table;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename=legacy_table)
       OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_class WHERE oid=rel AND relrowsecurity) THEN
      RAISE EXCEPTION 'LOCALRIDER_ACL_POSTCONDITION_FAILED: %',legacy_table;
    END IF;
  END LOOP;
END
$quarantine$;

COMMIT;
