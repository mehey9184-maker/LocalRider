import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
const {PGlite} = await import(process.env.PGLITE_MODULE ?? '@electric-sql/pglite');
const root = new URL('../../../../', import.meta.url);
const migration = await readFile(new URL('../01_legacy_chat_acl_quarantine.sql', import.meta.url), 'utf8');
const preflight = await readFile(new URL('../00_read_only_preflight.sql', import.meta.url), 'utf8');
const tables = ['order_messages','rider_chat_messages'];
const orderColumns = `id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL,
sender_role text NOT NULL, sender_id text NOT NULL, sender_name text, message text NOT NULL,
created_at timestamptz DEFAULT now(), is_read boolean DEFAULT false, is_delivered boolean DEFAULT true`;
const riderColumns = `id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL,
sender_id text NOT NULL, recipient_id text, sender_type text NOT NULL, sender_name text, message text NOT NULL,
created_at timestamptz DEFAULT now(), is_read boolean DEFAULT false, is_delivered boolean DEFAULT true`;
async function fixture(t, present = tables) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
GRANT USAGE ON SCHEMA public TO anon, authenticated,service_role;`);
  for (const name of present) {
    const kind = name === 'order_messages' ? 'sender_role' : 'sender_type';
    await db.exec(`CREATE TABLE public.${name} (${name === 'order_messages' ? orderColumns : riderColumns});
ALTER TABLE public.${name} ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public read access to ${name}" ON public.${name} FOR SELECT USING (true);
CREATE POLICY "Allow public insert access to ${name}" ON public.${name} FOR INSERT WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.${name} TO anon,authenticated,service_role;
GRANT SELECT (message), UPDATE (message) ON public.${name} TO PUBLIC;
INSERT INTO public.${name} (order_id,${kind},sender_id,message) VALUES (gen_random_uuid(),'rider','fixture','private fixture');`);
  }
  return db;
}
async function approve(db) {
  await db.exec(`SELECT set_config('localeats.localrider_acl_approved','true',false);
SELECT set_config('localeats.localrider_acl_database', current_database(),false);`);
}
async function rejectMigration(db, match) {
  await assert.rejects(db.exec(migration),match);
  await db.exec('ROLLBACK');
}
async function asRole(db, role, query) {
  await db.exec(`SET ROLE ${role}`);
  try { return await db.query(query); } finally { await db.exec('RESET ROLE'); }
}
async function browserRead(db,name) {return (await asRole(db,'anon',`SELECT message FROM public.${name}`)).rows[0]?.message;}
test('guard rejects unapproved execution; preflight does not modify state',async t=>{
  const db = await fixture(t);
  await db.exec(preflight);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
  await rejectMigration(db,/LOCALRIDER_ACL_EXPLICIT_APPROVAL_REQUIRED/);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
});
test('approved quarantine denies direct browser access, preserves service reads/writes and existing rows',async t=>{
  const db = await fixture(t); await approve(db); await db.exec(migration);
  for(const name of tables) {
    for(const role of ['anon','authenticated']) {
      for(const q of [`SELECT message FROM public.${name}`,`INSERT INTO public.${name} DEFAULT VALUES`,
          `UPDATE public.${name} SET message='changed'`,`DELETE FROM public.${name}`,`TRUNCATE public.${name}`]) {
        await assert.rejects(asRole(db,role,q),/permission denied/);
      }
      const acl = await db.query(`SELECT has_any_column_privilege('${role}','public.${name}','SELECT,INSERT,UPDATE,REFERENCES') AS access`);
      assert.equal(acl.rows[0].access,false);
    }
    assert.equal((await asRole(db,'service_role',`SELECT message FROM public.${name}`)).rows[0].message,'private fixture');
    assert.equal((await asRole(db,'service_role',`UPDATE public.${name} SET message='service retained' RETURNING message`)).rows[0].message,'service retained');
  }
  await db.exec(migration); // already quarantined: safe no-op
  assert.equal((await db.query(`SELECT sum(c) AS c FROM (SELECT count(*) AS c FROM public.order_messages UNION ALL SELECT count(*) FROM public.rider_chat_messages) x`)).rows[0].c,'2');
});
test('absent optional fallback tables remain absent',async t=>{
  const db = await fixture(t,[]); await approve(db); await db.exec(migration);
  const {rows} = await db.query(`SELECT to_regclass('public.order_messages') AS a,to_regclass('public.rider_chat_messages') AS b`);
  assert.deepEqual(rows,[{a:null,b:null}]);
});
test('single fallback table is quarantined; absent sibling is not created',async t=>{
  const db = await fixture(t,[tables[1]]); await approve(db); await db.exec(migration);
  await assert.rejects(browserRead(db,tables[1]),/permission denied/);
  assert.equal((await db.query(`SELECT to_regclass('public.order_messages') AS a`)).rows[0].a,null);
});
test('policy drift aborts the entire transaction',async t=>{
  const db = await fixture(t); await approve(db);
  await db.exec(`CREATE POLICY unexpected ON public.rider_chat_messages FOR UPDATE USING (true)`);
  await rejectMigration(db,/LOCALRIDER_ACL_POLICY_DRIFT/);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
});
test('schema drift aborts the entire transaction',async t=>{
  const db = await fixture(t); await approve(db);
  await db.exec('ALTER TABLE public.rider_chat_messages ADD COLUMN other text');
  await rejectMigration(db,/LOCALRIDER_ACL_SCHEMA_DRIFT/);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
});
test('false database target is refused',async t=>{
  const db = await fixture(t); await approve(db);
  await db.exec(`SELECT set_config('localeats.localrider_acl_database','not_the_current_db',false)`);
  await rejectMigration(db,/LOCALRIDER_ACL_TARGET_MISMATCH/);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
});
test('inherited browser grants abort rather than changing unrelated roles',async t=>{
  const db = await fixture(t); await approve(db);
  await db.exec('CREATE ROLE other_group NOLOGIN; GRANT other_group TO anon; GRANT SELECT (message) ON public.rider_chat_messages TO other_group');
  await rejectMigration(db,/LOCALRIDER_ACL_BROWSER_ACCESS_REMAINS/);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
});
test('service role public-dependent grant aborts instead of removing required authority',async t=>{
  const db = await fixture(t); await approve(db);
  await db.exec('REVOKE SELECT ON public.rider_chat_messages FROM service_role; GRANT SELECT ON public.rider_chat_messages TO PUBLIC');
  await rejectMigration(db,/LOCALRIDER_ACL_SERVICE_PRIVILEGE_DRIFT/);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
});
test('a familiar policy name with different authorization logic is not silently deleted',async t=>{
  const db = await fixture(t); await approve(db);
  await db.exec('ALTER POLICY "Allow public read access to rider_chat_messages" ON public.rider_chat_messages USING (false)');
  await rejectMigration(db,/LOCALRIDER_ACL_POLICY_DRIFT/);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
});
test('RLS-off relation aborts without partially altering sibling table',async t=>{
  const db = await fixture(t); await approve(db);
  await db.exec('ALTER TABLE public.rider_chat_messages DISABLE ROW LEVEL SECURITY');
  await rejectMigration(db,/LOCALRIDER_ACL_SCHEMA_DRIFT/);
  assert.equal(await browserRead(db,tables[0]),'private fixture');
});
test('canonical and unrelated tables, grants and nudge RPC remain untouched',async t=>{
  const db = await fixture(t); await approve(db);
  await db.exec(`CREATE TABLE public.chat_messages (id int PRIMARY KEY);
CREATE TABLE public.rider_notifications (id int PRIMARY KEY);
GRANT SELECT ON public.chat_messages TO service_role;
GRANT SELECT ON public.rider_notifications TO service_role;
CREATE FUNCTION public.nudge_rider(uuid,text) RETURNS int LANGUAGE sql AS 'SELECT 1';
REVOKE ALL ON FUNCTION public.nudge_rider(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nudge_rider(uuid,text) TO service_role;
INSERT INTO public.chat_messages VALUES (7);
INSERT INTO public.rider_notifications VALUES (8);`);
  await db.exec(migration);
  for(const [name,id] of [['chat_messages',7],['rider_notifications',8]]) {
    assert.equal((await asRole(db,'service_role',`SELECT id FROM public.${name}`)).rows[0].id,id);
    await assert.rejects(asRole(db,'anon',`SELECT id FROM public.${name}`),/permission denied/);
  }
  assert.equal((await db.query(`SELECT has_function_privilege('anon','public.nudge_rider(uuid,text)','EXECUTE') AS a,
has_function_privilege('service_role','public.nudge_rider(uuid,text)','EXECUTE') AS s`)).rows[0].a,false);
  assert.equal((await asRole(db,'service_role',`SELECT public.nudge_rider(gen_random_uuid(),'fixture') AS result`)).rows[0].result,1);
});
test('legacy entry points contain comments only; historical statements are retained separately',async()=>{
  for(const name of ['FIX_CHAT_PERMISSIONS','MIGRATION_ORDER_MESSAGES','MIGRATION_RIDER_CHAT_MESSAGES','REPAIR_DB']){
    const entry = await readFile(new URL(name+'.sql',root),'utf8');
    assert.ok(entry.trim().split('\n').every(line=>line.startsWith('--')));
    assert.ok((await readFile(new URL('docs/historical-sql/'+name+'.sql.txt',root),'utf8')).includes('CREATE '));
  }
});
