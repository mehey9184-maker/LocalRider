// R0 disposable rehearsal. Real Rider transport + real Merchant/API route code + PGlite SQL.
// Firebase verification and Supabase query adapter are fixture substitutes; no hosted service.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { requestRiderPayload, executeRiderCommand, validateRiderOrders } from '../../src/services/riderApiContract.ts';

const apiRoot = resolve(process.env.LR_MERCHANT_API_ROOT || '');
assert.ok(process.env.LR_MERCHANT_API_ROOT, 'Point at an isolated compiled Merchant/API checkout.');
const requireApi = createRequire(resolve(apiRoot, 'package.json'));
const {PGlite} = await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const express = requireApi('express');
const load = name => import(pathToFileURL(resolve(apiRoot, 'dist', name)).href);
const originalFetch = globalThis.fetch;
let external = 0;
globalThis.fetch = (url, init) => {
  const target = new URL(typeof url === 'string' || url instanceof URL ? url : url.url);
  if (target.protocol !== 'http:' || target.hostname !== '127.0.0.1') {
    external++;
    throw Error('External request blocked by connected rehearsal');
  }
  return originalFetch(url, init);
};
Object.assign(process.env, {
  SUPABASE_URL:'https://fixture.invalid', SUPABASE_SERVICE_ROLE_KEY:'fixture-only',
  FIREBASE_PROJECT_ID:'', FIREBASE_CLIENT_EMAIL:'', FIREBASE_PRIVATE_KEY:'',
  DELIVERY_WRITES_ENABLED:'false', PICKUP_WRITES_ENABLED:'true',
  DELIVERY_PROOF_SECRET:'local-fixture-only-not-a-real-key-0000',
});
const {supabaseAdmin} = await load('lib/supabaseAdmin.js');
const {authAdmin} = await load('lib/firebaseAdmin.js');
const {riderRouter,merchantRiderRouter} = await load('routes/riderAccess.js');
const {default:riderOrders} = await load('routes/riderOrders.js');
const {launchCapabilityGate} = await load('middleware/launchCapabilityGate.js');
const {hashDeliveryProof} = await load('orders/deliveryProof.js');

const db = new PGlite();
let server;
const stages = [];
const pass = label => {stages.push(label);console.log('PASS',label);};
const archive = await readFile(resolve(apiRoot,'../supabase/archived-migrations/20260905000000_order_integrity_foundation.sql'),'utf8');
const pairingSource = await readFile(resolve(apiRoot,'../supabase/migrations/20260926194744_rider_onboarding_pairing_authority.sql'),'utf8');
const extract = (source,start,end) => source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));
const fixtureSchema = `
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE TABLE shops(id text PRIMARY KEY,name text,owner_id text,approval_status text,archived_at timestamptz);
CREATE TABLE rider_profiles(id uuid DEFAULT gen_random_uuid() PRIMARY KEY,firebase_uid text UNIQUE NOT NULL,full_name text,name text,phone text,vehicle_type text,
 verification_status text DEFAULT 'pending' CHECK (verification_status IN ('pending','approved','rejected','suspended')),
 is_online boolean DEFAULT false,status text DEFAULT 'offline',rating numeric,total_deliveries integer DEFAULT 0,updated_at timestamptz DEFAULT now(),
 CHECK(verification_status='approved' OR (is_online=false AND status='offline')));
CREATE TABLE rider_connections(id uuid DEFAULT gen_random_uuid() PRIMARY KEY,shop_id text REFERENCES shops, rider_id uuid REFERENCES rider_profiles,
 status text CHECK(status IN ('pending','approved','rejected')),connection_code text,expires_at timestamptz,created_at timestamptz DEFAULT now(), UNIQUE(shop_id,rider_id));
CREATE TABLE rider_pairing_codes(id uuid DEFAULT gen_random_uuid() PRIMARY KEY,shop_id text REFERENCES shops,code text UNIQUE,created_by_firebase_uid text,expires_at timestamptz,revoked_at timestamptz,created_at timestamptz DEFAULT now());
CREATE TABLE orders(id uuid PRIMARY KEY,shop_id text REFERENCES shops,product_name text,product_variant text,price numeric,total_price numeric,
 delivery_fee numeric,service_fee numeric,discount_amount numeric,tip_amount numeric,payment_method text,items jsonb,customer_name text,phone text,address text,
 city text,lat numeric,lng numeric,notes text,status text,delivery_status text,rider_id uuid REFERENCES rider_profiles,
 delivery_type text CHECK(delivery_type IN ('collection','delivery')),created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),
 delivery_pin_hash text,delivery_qr_hash text,delivery_pin_failed_attempts int DEFAULT 0 CHECK(delivery_pin_failed_attempts BETWEEN 0 AND 5),delivery_pin_locked_until timestamptz);
INSERT INTO shops VALUES ('shop-1','Fixture kitchen','merchant-one','approved',NULL),('shop-2','Other kitchen','merchant-two','approved',NULL);
`;

try {
  await db.exec(fixtureSchema);
  await db.exec(extract(pairingSource,'create or replace function public.issue_rider_pairing_code(','revoke all on function public.issue_rider_pairing_code'));
  await db.exec(extract(archive,'create or replace function public.claim_delivery_order(','drop function if exists public.complete_delivery_order'));
  await db.exec(extract(archive,'create function public.complete_delivery_order(','revoke all on function public.claim_delivery_order'));
  // The adapter implements only the query operations used by the real Rider routes.
  // Identifiers are sourced from fixed API code, values are parameterized; the actual database
  // performs filters, updates, unique checks and archived/candidate RPC transactions.
  const allowedTables = new Set(['shops','rider_profiles','rider_connections','rider_pairing_codes','orders']);
  const ident = name => {assert.match(name,/^[a-z_][a-z0-9_]*$/);return '"'+name+'"';};
  let suspendBeforeAdvance = null;
  class Query {
    constructor(table) {assert.ok(allowedTables.has(table));this.table=ident(table);}
    fields='*';filters=[];params=[];operation='select';input=null;sort='';max='';shape='many';
    bind(value){this.params.push(value);return '$'+this.params.length;}
    select(fields='*'){this.fields=fields==='*'?'*':fields.split(',').map(ident).join(',');return this;}
    eq(k,v){this.filters.push(ident(k)+'='+this.bind(v));return this;}
    gt(k,v){this.filters.push(ident(k)+'>'+this.bind(v));return this;}
    is(k,v){assert.equal(v,null);this.filters.push(ident(k)+' IS NULL');return this;}
    in(k,values){this.filters.push(values.length?ident(k)+' IN ('+values.map(v=>this.bind(v)).join(',')+')':'FALSE');return this;}
    order(k,{ascending=true}={}){this.sort=' ORDER BY '+ident(k)+(ascending?' ASC':' DESC');return this;}
    limit(n){assert.ok(Number.isSafeInteger(n)&&n>=0);this.max=' LIMIT '+n;return this;}
    insert(v){this.operation='insert';this.input=v;return this;}
    update(v){this.operation='update';this.input=v;return this;}
    single(){this.shape='one';return this;}
    maybeSingle(){this.shape='maybe';return this;}
    async execute(){
      try{
        const where=this.filters.length?' WHERE '+this.filters.join(' AND '):'';
        let sql;
        if(this.operation==='select')sql='SELECT '+this.fields+' FROM '+this.table+where+this.sort+this.max;
        else if(this.operation==='update')sql='UPDATE '+this.table+' SET '+Object.entries(this.input).map(([k,v])=>ident(k)+'='+this.bind(v)).join(',')+where+' RETURNING '+this.fields;
        else sql='INSERT INTO '+this.table+' ('+Object.keys(this.input).map(ident).join(',')+') VALUES ('+Object.values(this.input).map(v=>this.bind(v)).join(',')+') RETURNING '+this.fields;
        if(this.table==='"orders"' && this.operation==='update' && suspendBeforeAdvance){
          const uid=suspendBeforeAdvance;suspendBeforeAdvance=null;
          await db.query("UPDATE rider_profiles SET verification_status='suspended',is_online=false,status='offline' WHERE firebase_uid=$1",[uid]);
        }
        const {rows:rawRows}=await db.query(sql,this.params);
        const rows=JSON.parse(JSON.stringify(rawRows)); // PostgREST JSON timestamps are strings
        if(this.shape!=='many'){
          if(rows.length===1)return {data:rows[0],error:null};
          if(this.shape==='maybe'&&!rows.length)return {data:null,error:null};
          return {data:null,error:{message:'Fixture single row mismatch'}};
        }
        return {data:rows,error:null};
      }catch(e){return {data:null,error:{message:e.message,code:e.code}};}
    }
    then(ok,bad){return this.execute().then(ok,bad);}
  }
  supabaseAdmin.from = name => new Query(name);
  supabaseAdmin.rpc = async (name,args) => {
    try {
      const params = name==='issue_rider_pairing_code'?[args.p_shop_id,args.p_code,args.p_created_by_firebase_uid,args.p_expires_at]:
        name==='claim_delivery_order'?[args.p_order_id,args.p_firebase_uid]:
        name==='advance_rider_delivery_order'?[args.p_order_id,args.p_firebase_uid,args.p_expected_status,args.p_target_status]:
        name==='complete_delivery_order'?[args.p_order_id,args.p_firebase_uid,args.p_delivery_proof_kind,args.p_delivery_proof_hash]:null;
      assert.ok(params,'Unexpected fixture RPC');
      const sql = 'SELECT '+(name==='complete_delivery_order'?name+'('+params.map((_,i)=>'$'+(i+1)).join(',')+') AS result':'* FROM public.'+name+'('+params.map((_,i)=>'$'+(i+1)).join(',')+')');
      if(name==='advance_rider_delivery_order' && suspendBeforeAdvance){
        const uid=suspendBeforeAdvance;suspendBeforeAdvance=null;
        await db.query("UPDATE rider_profiles SET verification_status='suspended',is_online=false,status='offline' WHERE firebase_uid=$1",[uid]);
      }
      const {rows:rawRows}=await db.query(sql,params);
      const rows=JSON.parse(JSON.stringify(rawRows));
      return {data:name==='complete_delivery_order'?rows[0]?.result:rows,error:null};
    } catch(e){return {data:null,error:{message:e.message,code:e.code}};}
  };
  const allowed = new Set(['walk','bike','merchant-one','merchant-two','unapproved']);
  authAdmin.verifyIdToken = async token => {
    if(!allowed.has(token))throw Error('Fixture authentication rejected');
    return {uid:token,email:token+'@example.invalid'};
  };
  const app=express();
  app.use(launchCapabilityGate);app.use(express.json());
  app.use('/api/v1/rider/orders',riderOrders);
  app.use('/api/v1/rider',riderRouter);
  app.use('/api/v1/merchant/riders',merchantRiderRouter);
  server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const identities=new Map([...allowed].map(uid=>[uid,{uid,getIdToken:async()=>uid}]));
  const dep=(uid,fetcher=globalThis.fetch)=>({apiUrl:origin,getCurrentUser:()=>identities.get(uid),fetcher});
  const rider=(uid,path,method='GET',body)=>requestRiderPayload(dep(uid),{path,method,body});
  const merchant=async(uid,path,method='GET',body)=>{
    const response=await fetch(origin+'/api/v1/merchant/riders'+path,{method,headers:{Authorization:'Bearer fb-'+uid,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
    return {status:response.status,...await response.json()};
  };
  const profileInput=vehicle_type=>({full_name:'Fictional Rider',phone:'0700000000',vehicle_type});
  const counts=async()=>Number((await db.query('SELECT count(*) AS n FROM rider_profiles')).rows[0].n);
  await assert.rejects(rider('walk','/profile','POST',profileInput('Walk')),{code:'DELIVERY_WRITES_DISABLED'});
  assert.equal(await counts(),0);
  assert.equal((await merchant('merchant-one','/pairing-code','POST',{})).code,'DELIVERY_WRITES_DISABLED');
  pass('pickup-only gate rejects rider and merchant writes with zero profiles created');
  process.env.DELIVERY_WRITES_ENABLED='true'; // isolated process ONLY, no hosted config
  await assert.rejects(rider('walk','/profile','POST',{...profileInput('Walk'),verification_status:'approved'}),{code:'INVALID_REQUEST'});
  const walker=(await rider('walk','/profile','POST',profileInput('Walk'))).profile;
  const cyclist=(await rider('bike','/profile','POST',profileInput('MTB'))).profile;
  assert.equal(walker.vehicle_type,'Walk');assert.equal(cyclist.vehicle_type,'MTB');
  assert.equal(walker.verification_status,'pending');assert.equal(walker.is_online,false);
  await assert.rejects(rider('walk','/availability','PATCH',{is_online:true}),{code:'RIDER_NOT_APPROVED'});
  await assert.rejects(rider('walk','/profile','POST',profileInput('Car')),{code:'INVALID_REQUEST'});
  assert.equal(await counts(),2);
  await db.query("UPDATE rider_profiles SET verification_status='approved' WHERE firebase_uid IN ('walk','bike')");
  for(const uid of ['walk','bike'])assert.equal((await rider(uid,'/availability','PATCH',{is_online:true})).profile.is_online,true);
  pass('walk and bicycle stored by real API; privileged/unsupported fields rejected and approval required');
  const issue=await merchant('merchant-one','/pairing-code','POST',{});
  assert.equal(issue.status,201);const code=issue.pairing_code.code;
  const requestConnection=uid=>rider(uid,'/connections/request','POST',{connection_code:code});
  const walkConnection=(await requestConnection('walk')).connection;
  const bikeConnection=(await requestConnection('bike')).connection;
  assert.equal(walkConnection.status,'pending');
  assert.equal((await merchant('merchant-two','/connections/'+walkConnection.id,'PATCH',{decision:'approve'})).status,404);
  for(const c of [walkConnection,bikeConnection])assert.equal((await merchant('merchant-one','/connections/'+c.id,'PATCH',{decision:'approve'})).connection.status,'approved');
  assert.equal((await requestConnection('walk')).connection.status,'approved');
  assert.equal((await rider('walk','/connections')).connections.length,1);
  pass('merchant-issued pairing, cross-shop denial, duplicate-safe approved pairing');
  const order='11111111-1111-4111-8111-111111111111', pickup='22222222-2222-4222-8222-222222222222', other='33333333-3333-4333-8333-333333333333';
  const hash=hashDeliveryProof('1234',process.env.DELIVERY_PROOF_SECRET);
  for(const [id,type,shop] of [[order,'delivery','shop-1'],[pickup,'collection','shop-1'],[other,'delivery','shop-2']]){
    await db.query("INSERT INTO orders(id,shop_id,product_name,total_price,delivery_fee,payment_method,status,delivery_status,delivery_type,delivery_pin_hash,customer_name,address) VALUES ($1,$2,'Fixture meal',60,15,'cash_on_arrival','ready_for_pickup','finding_rider',$3,$4,'Fictional customer','Example address')",[id,shop,type,hash]);
  }
  const initial=validateRiderOrders((await rider('walk','/orders/available')).orders,'available');
  assert.deepEqual(initial.map(x=>x.id),[order]);assert.ok(!('address' in initial[0]));
  // The archived RPC itself had no explicit delivery-type guard. Prove it in the disposable DB before applying the review draft.
  const bad=await rider('walk','/orders/'+pickup+'/claim','POST',{});
  assert.equal(bad.order.delivery_type,'collection'); // baseline archive reproducer (not a hosted observation)
  await db.query("UPDATE orders SET rider_id=NULL,delivery_status='finding_rider' WHERE id=$1",[pickup]);
  pass('reproduced archived collection claim despite explicit API read filter (fixture only)');
  const draft=await readFile(new URL('../../supabase/drafts/localrider/02_delivery_scope_REVIEW_ONLY.sql',import.meta.url),'utf8');
  await assert.rejects(db.exec(draft),/LOCALRIDER_DISPOSABLE_REVIEW_REQUIRED/);await db.exec('ROLLBACK');
  await db.exec("SELECT set_config('localeats.localrider_disposable_review','true',false); SELECT set_config('localeats.localrider_review_database',current_database(),false);");
  await db.exec(draft);
  for(const fn of ['claim_delivery_order(uuid,text)','complete_delivery_order(uuid,text,text,text)','advance_rider_delivery_order(uuid,text,text,text)']){
    const {rows:[acl]}=await db.query("SELECT has_function_privilege('anon',$1,'EXECUTE') AS anon,has_function_privilege('authenticated',$1,'EXECUTE') AS authenticated,has_function_privilege('service_role',$1,'EXECUTE') AS service",[fn]);
    assert.deepEqual(acl,{anon:false,authenticated:false,service:true});
  }
  await assert.rejects(rider('walk','/orders/'+pickup+'/claim','POST',{}),{code:'DELIVERY_ALREADY_CLAIMED'});
  await assert.rejects(rider('walk','/orders/'+other+'/claim','POST',{}),{code:'RIDER_NOT_APPROVED'});
  assert.equal((await db.query('SELECT rider_id FROM orders WHERE id=$1',[pickup])).rows[0].rider_id,null);
  // If a collection ever has a legacy rider_id, reads and transitions must still not expose or mutate it.
  await db.query("UPDATE orders SET rider_id=$1,delivery_status='rider_assigned' WHERE id=$2",[walker.id,pickup]);
  assert.deepEqual((await rider('walk','/orders/mine')).orders,[]);
  await assert.rejects(rider('walk','/orders/'+pickup),{code:'ORDER_NOT_FOUND'});
  await assert.rejects(rider('walk','/orders/'+pickup+'/picked-up','POST',{}),{code:'INVALID_ORDER_TRANSITION'});
  await db.query("UPDATE orders SET delivery_status='delivering' WHERE id=$1",[pickup]);
  await assert.rejects(rider('walk','/orders/'+pickup+'/delivered','POST',{delivery_pin:'1234'}),{code:'INVALID_ORDER_TRANSITION'});
  assert.equal((await db.query('SELECT status FROM orders WHERE id=$1',[pickup])).rows[0].status,'ready_for_pickup');
  pass('review SQL + API block pickup claim, assigned reads, pickup advance and completion; draft approval guard enforced');
  await merchant('merchant-one','/connections/'+bikeConnection.id,'PATCH',{decision:'reject'});
  assert.deepEqual((await rider('bike','/orders/available')).orders,[]);
  await assert.rejects(rider('bike','/orders/'+order+'/claim','POST',{}),{code:'RIDER_NOT_APPROVED'});
  await merchant('merchant-one','/connections/'+bikeConnection.id,'PATCH',{decision:'approve'});
  // Simulate two HTTP claimants through actual SQL in single-engine PGlite.
  let lost=0, recoveryReads=0, writes=0;
  const lostFetch=async(url,init)=>{
    const res=await fetch(url,init);
    if(init.method==='POST'){writes++;if(res.ok){lost++;throw Error('Fixture lost committed reply');}}
    if(init.method==='GET')recoveryReads++;
    return res;
  };
  const cmd=(riderId,from,extra={})=>({order_id:order,rider_id:riderId,shop_id:'shop-1',from,...extra});
  const claim=await Promise.allSettled([
    executeRiderCommand(dep('walk',lostFetch),'claim',cmd(walker.id,'finding_rider')),
    executeRiderCommand(dep('bike',lostFetch),'claim',cmd(cyclist.id,'finding_rider')),
  ]);
  assert.equal(claim.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(claim.filter(x=>x.status==='rejected').length,1);
  assert.equal(writes,2);assert.equal(lost,1);assert.equal(recoveryReads,1);
  const row=(await db.query('SELECT rider_id FROM orders WHERE id=$1',[order])).rows[0];
  const winner=row.rider_id===walker.id?'walk':'bike', loser=winner==='walk'?'bike':'walk';
  await assert.rejects(rider(loser,'/orders/'+order),{code:'ORDER_NOT_FOUND'});
  pass('revocation blocks new claim; two HTTP claims yield one owner and one recovery GET, no replay');
  // The API formerly checked Rider approval in a separate read before updating the order.
  // Rehearse suspension between those operations without relying on wall-clock timing.
  if(process.env.LR04_BASELINE_ADVANCE_RACE==='1'){
    suspendBeforeAdvance=winner;
    const changed=await rider(winner,'/orders/'+order+'/picked-up','POST',{});
    assert.equal(changed.order.delivery_status,'picked_up');
    assert.equal((await db.query('SELECT verification_status FROM rider_profiles WHERE id=$1',[row.rider_id])).rows[0].verification_status,'suspended');
    pass('reproduced baseline approval-check/update race: suspended rider advanced order (fixture only)');
    await db.query("UPDATE rider_profiles SET verification_status='approved',is_online=true,status='online' WHERE id=$1",[row.rider_id]);
    await db.query("UPDATE orders SET delivery_status='rider_assigned' WHERE id=$1",[order]);
  } else {
    suspendBeforeAdvance=winner;
    await assert.rejects(rider(winner,'/orders/'+order+'/picked-up','POST',{}),{code:'RIDER_NOT_APPROVED'});
    assert.equal((await db.query('SELECT delivery_status FROM orders WHERE id=$1',[order])).rows[0].delivery_status,'rider_assigned');
    assert.equal((await db.query('SELECT verification_status FROM rider_profiles WHERE id=$1',[row.rider_id])).rows[0].verification_status,'suspended');
    await db.query("UPDATE rider_profiles SET verification_status='approved',is_online=true,status='online' WHERE id=$1",[row.rider_id]);
    pass('atomic advance RPC rejects suspension at the write boundary; order unchanged');
  }

  const win=dep(winner);
  await executeRiderCommand(win,'picked-up',cmd(row.rider_id,'rider_assigned'));
  await executeRiderCommand(win,'delivering',cmd(row.rider_id,'picked_up'));
  await assert.rejects(executeRiderCommand(win,'delivered',cmd(row.rider_id,'delivering',{delivery_pin:'9999'})),{code:'INVALID_DELIVERY_CONFIRMATION'});
  const before={writes,lost,recoveryReads};
  const delivered=await executeRiderCommand(dep(winner,lostFetch),'delivered',cmd(row.rider_id,'delivering',{delivery_pin:'1234'}));
  assert.equal(delivered.delivery_status,'delivered');
  assert.equal(writes,before.writes+1);assert.equal(lost,before.lost+1);assert.equal(recoveryReads,before.recoveryReads+1);
  const replay=await rider(winner,'/orders/'+order+'/delivered','POST',{delivery_pin:'1234'});
  assert.equal(replay.replayed,true);
  const stats=(await db.query('SELECT total_deliveries FROM rider_profiles WHERE id=$1',[row.rider_id])).rows[0];
  assert.equal(stats.total_deliveries,1);
  const completed=(await db.query('SELECT delivery_pin_hash,delivery_qr_hash,status FROM orders WHERE id=$1',[order])).rows[0];
  assert.equal(completed.status,'delivered');assert.equal(completed.delivery_pin_hash,null);
  assert.equal(completed.delivery_qr_hash,null);
  assert.ok(!('earnings_awarded' in replay));assert.ok(!('delivery_pin_hash' in replay.order));
  pass('wrong PIN rejected; lost completion recovered once; replay does not increment delivery count or invent earnings');
  process.env.DELIVERY_WRITES_ENABLED='false';
  await assert.rejects(rider(winner,'/availability','PATCH',{is_online:false}),{code:'DELIVERY_WRITES_DISABLED'});
  assert.equal(external,0);
  pass('delivery gate restored OFF, zero external network attempts');
  console.log('CONNECTED_RESULT',JSON.stringify({passed:stages.length,external,engine:'PGlite single PostgreSQL engine; HTTP claimants, not independent hosted DB connections'}));
} finally {
  process.env.DELIVERY_WRITES_ENABLED='false';
  if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
  await db.close();globalThis.fetch=originalFetch;
}
