import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {createDeliveryFlow,canShare,freshPosition,deliveryRow} from "../src/services/deliveryFlow.ts";
import {practiceServer} from "../preparation/server.mjs";
const order={id:"A",shop_id:"K",delivery_type:"delivery",rider_id:"R",delivery_status:"rider_assigned"};
const user={uid:"account",getIdToken:async()=>"practice"};
const base="http://127.0.0.1";
const fixture=(send,extra={})=>createDeliveryFlow({base,send,identity:()=>user,online:()=>true,...extra});
const claim=flow=>flow.change("claim","A","R","K","finding_rider");

test("available feed maps API delivery_type and refuses duplicates, collections and assigned jobs",async()=>{
  const row={...order,rider_id:null,delivery_status:"finding_rider"};
  let orders=[row];
  const flow=fixture(async()=>Response.json({success:true,orders}));
  assert.equal((await flow.list("available","")).data[0].order_type,"delivery");
  for(orders of [[row,row],[{...row,delivery_type:"collection"}],[{...row,rider_id:"other"}],[{...row,order_type:"collection"}]]){
    assert.equal((await flow.list("available","")).success,false);
  }
});

test("pickup and delivery cannot skip a step or omit proof",async()=>{
  const f=fixture(()=>assert.fail());
  for(const [action,from] of [["claim","picked_up"],["delivering","rider_assigned"],["picked-up","delivered"],["delivered","delivering"]]){
    assert.equal((await f.change(action,"A","R","K",from)).success,false);
  }
});

test("one claim at a time, wrong rider, shop, bag or stale state cannot confirm",async()=>{
  let release;
  const f=fixture(async()=>new Promise(resolve=>release=resolve));
  const first=claim(f);
  assert.equal((await claim(f)).error.code,"BUSY");
  release(Response.json({success:true,order}));
  assert.ok((await first).success);
  for(const patch of [{id:"B"},{shop_id:"other"},{rider_id:"other"},{delivery_status:"finding_rider"},{status:"cancelled"},{delivery_type:"collection"}]){
    const bad=fixture(async()=>Response.json({success:true,order:{...order,...patch}}));
    assert.equal((await claim(bad)).error.code,"UNCONFIRMED");
  }
});

test("a late token cannot send a timed-out claim",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let calls=0,finish;
  const identity=()=>({...user,getIdToken:()=>new Promise(resolve=>finish=resolve)});
  const f=fixture(()=>calls++,{identity});
  const request=claim(f);
  const release=finish;
  t.mock.timers.tick(10000);
  await new Promise(resolve=>setImmediate(resolve));
  release("late");
  t.mock.timers.tick(10000);
  assert.equal((await request).error.code,"UNCONFIRMED");
  assert.equal(calls,0);
});

test("network interruptions and account changes cannot fake delivery",async()=>{
  let uid="one";
  assert.equal((await claim(fixture(()=>assert.fail(),{online:()=>false}))).error.code,"OFFLINE");
  const f=fixture(async()=>{uid="two";return Response.json({success:true,order})},
    {identity:()=>({...user,uid})});
  assert.equal((await claim(f)).error.code,"SESSION_CHANGED");
});

test("a lost completion reply triggers a read, never a repeated proof",async()=>{
  const calls=[];
  const f=fixture(async(url,options)=>{
    calls.push(options);
    if(options.method==="POST")throw Error();
    return Response.json({success:true,order:{...order,delivery_status:"delivered"}});
  });
  assert.ok((await f.change("delivered","A","R","K","delivering","1234")).success);
  assert.deepEqual(calls.map(x=>x.method),["POST","GET"]);
  assert.equal(calls[1].body,undefined);
  assert.equal(calls[1].cache,"no-store");
});

test("tracking is limited to a current delivery at its own approved shop",()=>{
  const moving={...order,delivery_status:"picked_up"};
  assert.ok(canShare(moving,"R",["K"]));
  assert.ok(!canShare(moving,"R",["OTHER"]));
  assert.ok(!canShare(moving,"another",["K"]));
  assert.ok(!canShare(order,"R",["K"]));
  assert.ok(!canShare({...moving,delivery_status:"delivered"},"R",["K"]));
  assert.ok(!deliveryRow({...order,delivery_type:"collection"},"R","active"));
  assert.ok(freshPosition(-26,28,100000,101000));
  for(const args of [[91,0,101000],[0,181,101000],[0,0,100],[0,0,102000],[NaN,0,101000]]){
    assert.ok(!freshPosition(...args,101000));
  }
});

test("expired offer and competing claim fail closed at the local API",async t=>{
  let now=0;
  const server=practiceServer(()=>now).listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  const origin=base+":"+server.address().port;
  const opts={method:"POST",headers:{origin,Authorization:"Bearer fb-practice","Content-Type":"application/json"},body:"{}"};
  const submit=id=>fetch(origin+"/api/v1/rider/orders/"+id+"/claim",opts);
  now=180001;
  assert.equal((await submit("LE-2041")).status,409);
  await fetch(origin+"/reset",opts);
  assert.deepEqual((await Promise.all([submit("LE-2042"),submit("LE-2042")])).map(r=>r.status).sort(),[200,409]);
});
