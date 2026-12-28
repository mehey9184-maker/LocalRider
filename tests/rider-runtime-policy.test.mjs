import test from 'node:test';
import assert from 'node:assert/strict';
import { createRiderReadGate, acceptLocalPosition, shouldWatchRider, shouldRefreshRider } from '../src/utils/riderRuntimePolicy.ts';
test('read single flight is scoped and stale completions cannot clear newer requests', () => {
  const gate=createRiderReadGate();
  const a=gate.begin('orders'); assert.ok(a); assert.equal(gate.begin('orders'), null);
  gate.reset(); const b=gate.begin('orders'); assert.ok(b);
  assert.equal(gate.current(a), false); gate.end(a); assert.equal(gate.begin('orders'),null);
  assert.equal(gate.current(b), true); gate.end(b); assert.ok(gate.begin('orders'));
});
test('GPS is requested only for visible, approved online riders', () => {
  assert.equal(shouldWatchRider(true,'approved',true),true);
  for(const args of [[false,'approved',true],[true,'pending',true],[true,'approved',false],[true,'suspended',true]]) assert.equal(shouldWatchRider(...args),false);
});
test('local position rejects invalid, stale, mocked or low accuracy coordinates and throttles high-frequency updates', () => {
  const now=100_000, p={latitude:-26,longitude:28,accuracy:15,timestamp:now,mocked:false};
  assert.equal(acceptLocalPosition(p,null,now,false),true);
  for(const bad of [{...p,latitude:NaN},{...p,longitude:181},{...p,accuracy:101},{...p,timestamp:now-60_001},{...p,mocked:true}]) assert.equal(acceptLocalPosition(bad,null,now,false),false);
  assert.equal(acceptLocalPosition({...p,latitude:-26.001},p,now+500,false),false);
  assert.equal(acceptLocalPosition({...p,timestamp:now+8_000},p,now+8_000,false),true);
  assert.equal(acceptLocalPosition({...p,timestamp:now+8_000},p,now+8_000,true),false);
  assert.equal(acceptLocalPosition({...p,timestamp:now+30_000},p,now+30_000,true),true);
});
test('refresh budgets avoid hidden, offline and premature reads; active orders remain reconciled', () => {
  assert.equal(shouldRefreshRider(true,true,true,30_000),true);
  assert.equal(shouldRefreshRider(false,true,true,30_000),false);
  assert.equal(shouldRefreshRider(true,false,true,30_000),false);
  assert.equal(shouldRefreshRider(true,true,true,29_999),false);
  assert.equal(shouldRefreshRider(true,true,false,30_000),false);
});
import { normalizeRiderPairingCode, riderOrderForView } from '../src/utils/riderRuntimePolicy.ts';
test('merchant pairing code is exactly six digits, retaining leading zeroes',()=>{
  assert.equal(normalizeRiderPairingCode(' 001234 '),'001234');
  for(const code of ['FH6JJA','12345','1234567','12 3456']) assert.equal(normalizeRiderPairingCode(code),null);
});
test('verified delivery uses API delivery_type rather than legacy order_type',()=>{
  const order=riderOrderForView({id:'1',delivery_type:'delivery',delivery_status:'finding_rider'});
  assert.equal(order.order_type,'delivery');
  assert.throws(()=>riderOrderForView({id:'1',delivery_type:'pickup'}));
});
import { formatRiderDistance } from '../src/utils/riderRuntimePolicy.ts';
test('unknown distances never become zero or fabricated estimates',()=>{
  for(const value of [null,undefined,'',NaN,Infinity,-2]) assert.equal(formatRiderDistance(value),'Unavailable');
  assert.equal(formatRiderDistance(0),'0.0 km'); assert.equal(formatRiderDistance('1.23'),'1.2 km');
});

test('pairing invalidates only older shop reads and cannot clear its successor or unrelated orders',()=>{
  const gate=createRiderReadGate(), shops=gate.begin('connections'), orders=gate.begin('orders');
  gate.invalidate('connections');const next=gate.begin('connections');
  assert.equal(gate.current(shops),false);assert.equal(gate.current(orders),true);
  gate.end(shops);assert.equal(gate.current(next),true);assert.equal(gate.begin('connections'),null);
});
