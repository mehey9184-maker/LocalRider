import test from 'node:test';
import assert from 'node:assert/strict';
import * as ops from '../src/utils/riderOperations.ts';
import {readFileSync} from 'node:fs';
const now=Date.UTC(2026,11,24,20);
test('upfront offer amounts are not fabricated; unknown is not zero',()=>{
 for(const v of [null,undefined,'',true,'NaN',-1,Infinity])assert.equal(ops.readRiderMoney(v),null);
 assert.equal(ops.readRiderMoney('15.50'),15.5);assert.equal(ops.readRiderMoney(0),0);
});
test('route details only display an unexpired, complete server road quote',()=>{
 const quote={source:'server_route',distance_meters:2400,duration_seconds:1080,expires_at:new Date(now+60000).toISOString()};
 assert.deepEqual(ops.readRiderRouteQuote(quote,now),{distance:'2.4 km',duration:'18 min'});
 for(const q of [null,{...quote,source:'straight_line'},{...quote,expires_at:new Date(now-1).toISOString()},{...quote,distance_meters:null},{...quote,duration_seconds:-3}])assert.equal(ops.readRiderRouteQuote(q,now),null);
});
test('ledger counts confirmed delivered fees only, not food totals, guesses or unconfirmed tips',()=>{
 const delivered={id:'1',delivery_status:'delivered',delivery_fee:'15.50',tip_amount:60,total_price:1000};
 const ledger=ops.riderFeeSummary([delivered,{...delivered,id:'2',delivery_fee:null},{...delivered,id:'3',delivery_status:'cancelled',delivery_fee:500},{...delivered,id:'4',delivery_status:'delivering'}]);
 assert.deepEqual(ledger,{completed:2,knownFees:15.5,missingFees:1});
});
test('history export is a fee ledger and excludes customer details; cells cannot become formulas',()=>{
 const csv=ops.riderFeeCsv([{id:'fake-reference',shop_id:'x',restaurant_name:'=CMD()',delivery_status:'delivered',delivery_fee:15,updated_at:new Date(now).toISOString(),customer_name:'Private name',phone:'000',address:'Private place',notes:'Private code',tip_amount:55}]);
 assert.match(csv,/Recorded delivery fee/);assert.match(csv,/'=CMD\(\)/);
 assert.doesNotMatch(csv,/Private name|Private place|Private code|Total Paid|Tip,/);
});
test('stale auth failures differ from transient refresh failures',()=>{
 assert.equal(ops.mustClearRiderReads('RIDER_NOT_APPROVED'),true);
 assert.equal(ops.mustClearRiderReads('SESSION_CHANGED'),true);
 assert.equal(ops.mustClearRiderReads('UNAVAILABLE'),false);
});
test('draft excludes fake tip fallback, mini-map guessed coordinates and instant/voice mutation',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 assert.doesNotMatch(app,/Math\.max\(12, Math\.round|localeats_instant_accept|const RouteMiniMap|recognition\.onresult/);
 assert.match(app,/activeOrders\.length > 0 \|\| view === 'move'/);
});
