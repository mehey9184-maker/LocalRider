import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { executeRiderCommand, validateRiderOrders } from '../src/services/riderApiContract.ts';

const session = { uid: 'fixture-account-a', getIdToken: async () => 'fixture-a' };
const other = { uid: 'fixture-account-b', getIdToken: async () => 'fixture-b' };
const command = { order_id: 'order-a', rider_id: 'rider-a', shop_id: 'shop-a', from: 'finding_rider' };
const row = { id: 'order-a', shop_id: 'shop-a', rider_id: 'rider-a', delivery_type: 'delivery', status: 'ready', delivery_status: 'rider_assigned' };
const json = (order = row) => Response.json({ success: true, order });
const opt = (fetcher, extra = {}) => ({
  apiUrl: 'https://localrider.invalid', getCurrentUser: () => session, fetcher, ...extra,
});
const steps = [
  ['claim', 'finding_rider', 'rider_assigned'], ['picked-up', 'rider_assigned', 'picked_up'],
  ['delivering', 'picked_up', 'delivering'], ['delivered', 'delivering', 'delivered'],
];

test('all four committed transitions recover a lost reply through precisely one scoped GET; no repeated PIN or write', async () => {
  for (const [action, from, to] of steps) {
    const calls = [];
    const confirmed = await executeRiderCommand(opt(async (url, init) => {
      calls.push({ url, ...init });
      if (init.method === 'POST') throw Error('simulated lost response');
      return json({ ...row, delivery_status: to });
    }), action, { ...command, from, delivery_pin: ' 1234 ' });
    assert.equal(confirmed.delivery_status, to);
    assert.deepEqual(calls.map(c => c.method), ['POST', 'GET']);
    assert.equal(calls[1].url, 'https://localrider.invalid/api/v1/rider/orders/order-a');
    assert.equal(calls[1].body, undefined);
    assert.equal(calls[1].cache, 'no-store');
    assert.equal(calls[1].redirect, 'error');
    assert.equal(calls[1].credentials, 'omit');
    assert.equal(calls[1].headers.Authorization, 'Bearer fb-fixture-a');
    assert.deepEqual(JSON.parse(calls[0].body), action === 'delivered' ? { delivery_pin: '1234' } : {});
  }
});

test('explicit denials, conflicts and disabled delivery are not reinterpreted as success', async () => {
  for (const [status, code] of [[401,'UNAUTHORIZED'],[403,'RIDER_NOT_APPROVED'],[409,'DELIVERY_ALREADY_CLAIMED'],[422,'INVALID_DELIVERY_CONFIRMATION'],[503,'DELIVERY_WRITES_DISABLED']]) {
    let calls = 0;
    await assert.rejects(executeRiderCommand(opt(async () => {
      calls++; return Response.json({ success:false, error:{code,message:'Fixture rejection'} }, { status });
    }), 'claim', command), { code });
    assert.equal(calls, 1);
  }
});

test('database error after dispatch triggers read but no retry', async () => {
  let calls = 0;
  const result = await executeRiderCommand(opt(async (_url, init) => {
    calls++;
    return init.method === 'POST'
      ? Response.json({ success:false, code:'DATABASE_UNAVAILABLE', error:'Fixture database failure' }, {status:503})
      : json();
  }), 'claim', command);
  assert.equal(result.id, row.id); assert.equal(calls, 2);
});

test('wrong rider, shop, order, state, cancelled or pickup response never confirms a delivery', async () => {
  for (const patch of [
    {rider_id:'rider-b'}, {shop_id:'shop-b'}, {id:'order-b'}, {delivery_status:'picked_up'},
    {delivery_type:'collection'}, {order_type:'collection'}, {status:'cancelled'}, {shop_id:null},
  ]) {
    let count = 0;
    await assert.rejects(executeRiderCommand(opt(async () => {count++; return json({...row,...patch});}), 'claim', command), {code:'UNCONFIRMED'});
    assert.equal(count, 2);
  }
});

test('uncertain response with no canonical matching assignment remains unconfirmed', async () => {
  for (const reply of [() => new Response('<html>gateway timeout</html>', {status:504}),
    () => json({...row,delivery_status:'finding_rider'}), () => Response.json({success:false,code:'ORDER_NOT_FOUND'},{status:404})]) {
    let posts = 0, reads = 0;
    await assert.rejects(executeRiderCommand(opt(async (_url,init)=>{
      if(init.method==='POST'){posts++; throw Error('lost');}
      reads++;return reply();
    }), 'claim', command), {code:'UNCONFIRMED'});
    assert.equal(posts,1); assert.equal(reads,1);
  }
});

test('recovery permission denial is preserved, not reported as success', async () => {
  await assert.rejects(executeRiderCommand(opt(async (_url,init)=>{
    if(init.method==='POST')throw Error('lost');
    return Response.json({success:false,code:'RIDER_NOT_APPROVED',error:'Approval removed'},{status:403});
  }), 'claim', command), {code:'RIDER_NOT_APPROVED'});
});

test('missing verified context, incorrect predecessor and absent proof never dispatch', async () => {
  const deps=opt(async()=>assert.fail('No network permitted'));
  for(const attempt of [{...command,shop_id:undefined},{...command,rider_id:undefined},{...command,from:'picked_up'}]){
    await assert.rejects(executeRiderCommand(deps,'claim',attempt),{code:'INVALID_STEP'});
  }
  await assert.rejects(executeRiderCommand(deps,'delivered',{...command,from:'delivering',delivery_pin:'  '}),{code:'PROOF_REQUIRED'});
});

test('concurrent taps dispatch one command; in-flight guard clears after confirmation', async () => {
  let release, calls=0;
  const deps=opt(async()=>{calls++;return new Promise(resolve=>{release=resolve;});});
  const first=executeRiderCommand(deps,'claim',command);
  await assert.rejects(executeRiderCommand(deps,'claim',command),{code:'BUSY'});
  release(json());await first;
  assert.equal(calls,1);
  assert.equal((await executeRiderCommand(opt(async()=>json()),'claim',command)).id,row.id);
});

test('session replacement, even the same Firebase UID, prevents recovery and discards late success', async () => {
  for(const replacement of [other,{...session}]){
    let current=session,calls=0;
    await assert.rejects(executeRiderCommand(opt(async()=>{
      calls++;current=replacement;throw Error('lost');
    },{getCurrentUser:()=>current}),'claim',command),{code:'SESSION_CHANGED'});
    assert.equal(calls,1);
    current=session;calls=0;
    await assert.rejects(executeRiderCommand(opt(async(_url,init)=>{
      calls++;if(init.method==='POST')throw Error('lost');
      current=replacement;return json();
    },{getCurrentUser:()=>current}),'claim',command),{code:'SESSION_CHANGED'});
    assert.equal(calls,2);
  }
});

test('expired token deadline prevents any late mutation or unnecessary reconciliation', async () => {
  let resolveToken,calls=0;
  const stalled={...session,getIdToken:()=>new Promise(resolve=>{resolveToken=resolve;})};
  await assert.rejects(executeRiderCommand(opt(async()=>{calls++;return json();},{getCurrentUser:()=>stalled,timeoutMs:20}),'claim',command),{code:'UNAVAILABLE'});
  resolveToken('late-fixture-token');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,0);
});

test('stalled POST is aborted and confirmed only by a bounded GET', async () => {
  let signal, posts=0, reads=0;
  const result=await executeRiderCommand(opt(async(_url,init)=>{
    if(init.method==='GET'){reads++;return json();}
    posts++;signal=init.signal;return new Promise((_resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));
  },{timeoutMs:30}),'claim',command);
  assert.equal(result.id,row.id);assert.equal(signal.aborted,true);assert.equal(posts,1);assert.equal(reads,1);
});

test('active and history lists do not expose a different rider or a collection', ()=>{
  for(const scope of ['active','history']){
    const data={...row,delivery_status:scope==='active'?'picked_up':'delivered'};
    assert.equal(validateRiderOrders([data],scope,'rider-a').length,1);
    for(const patch of [{rider_id:'rider-b'},{delivery_type:'collection'},{order_type:'collection'},{shop_id:null}]){
      assert.throws(()=>validateRiderOrders([{...data,...patch}],scope,'rider-a'),{code:'INVALID_RESPONSE'});
    }
  }
});

test('loopback two-rider race and lost completion response: one owner, one handover, one completion write', async t => {
  let owner=null,stage='finding_rider',completed=0;
  const counts={posts:0,reads:0};
  const server=createServer(async(req,res)=>{
    const rider=req.headers.authorization==='Bearer fb-fixture-a'?'rider-a':req.headers.authorization==='Bearer fb-fixture-b'?'rider-b':null;
    const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
    if(!rider)return reply(401,{success:false,code:'UNAUTHORIZED'});
    const result=()=>({success:true,order:{...row,rider_id:owner,delivery_status:stage}});
    if(req.method==='GET'){counts.reads++;return rider===owner?reply(200,result()):reply(404,{success:false,code:'ORDER_NOT_FOUND'});}
    counts.posts++;
    const body=JSON.parse(await new Promise(resolve=>{let text='';req.on('data',c=>text+=c);req.on('end',()=>resolve(text));}));
    const action=req.url.split('/').at(-1);
    if(action==='claim'){
      if(owner)return reply(409,{success:false,code:'DELIVERY_ALREADY_CLAIMED'});
      owner=rider;stage='rider_assigned';return reply(200,result());
    }
    if(rider!==owner)return reply(403,{success:false,code:'FORBIDDEN'});
    if(action==='picked-up'&&stage==='rider_assigned')stage='picked_up';
    else if(action==='delivering'&&stage==='picked_up')stage='delivering';
    else if(action==='delivered'&&stage==='delivering'){
      if(body.delivery_pin!=='1234')return reply(422,{success:false,code:'INVALID_DELIVERY_CONFIRMATION'});
      stage='delivered';completed++;res.destroy();return; // committed; response lost
    }else return reply(409,{success:false,code:'INVALID_ORDER_TRANSITION'});
    return reply(200,result());
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.closeAllConnections();server.close();});
  const apiUrl='http://127.0.0.1:'+server.address().port;
  const deps=user=>({apiUrl,getCurrentUser:()=>user,fetcher:fetch});
  const results=await Promise.allSettled([
    executeRiderCommand(deps(session),'claim',command),
    executeRiderCommand(deps(other),'claim',{...command,rider_id:'rider-b'}),
  ]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.find(r=>r.status==='rejected').reason.code,'DELIVERY_ALREADY_CLAIMED');
  const winner=owner==='rider-a'?session:other;
  const assignment={...command,rider_id:owner};
  await executeRiderCommand(deps(winner),'picked-up',{...assignment,from:'rider_assigned'});
  await executeRiderCommand(deps(winner),'delivering',{...assignment,from:'picked_up'});
  await assert.rejects(executeRiderCommand(deps(winner),'delivered',{...assignment,from:'delivering',delivery_pin:'0000'}),{code:'INVALID_DELIVERY_CONFIRMATION'});
  const done=await executeRiderCommand(deps(winner),'delivered',{...assignment,from:'delivering',delivery_pin:'1234'});
  assert.equal(done.delivery_status,'delivered');assert.equal(completed,1);
  assert.deepEqual(counts,{posts:6,reads:1});
});

test('a stalled reconciliation read is itself bounded, with no subsequent GET or POST', async () => {
  let posts=0,reads=0,readSignal;
  await assert.rejects(executeRiderCommand(opt(async(_url,init)=>{
    if(init.method==='POST'){posts++;throw Error('reply lost');}
    reads++;readSignal=init.signal;
    return new Promise((_resolve,reject)=>readSignal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));
  },{timeoutMs:30}),'claim',command),{code:'UNCONFIRMED'});
  assert.equal(readSignal.aborted,true);assert.equal(posts,1);assert.equal(reads,1);
});
