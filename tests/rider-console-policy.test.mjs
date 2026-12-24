import test from 'node:test';
import assert from 'node:assert/strict';
import {getRiderConsoleState, getRiderPrimaryView, canShowRiderHomeMap} from '../src/utils/riderConsolePolicy.ts';
const base={networkConnected:true,profileConfirmed:true,verification:'approved',isOnline:false,updating:false};
test('offline, online and disconnected are never conflated',()=>{
 assert.equal(getRiderConsoleState(base),'offline');
 assert.equal(getRiderConsoleState({...base,isOnline:true}),'online');
 assert.equal(getRiderConsoleState({...base,isOnline:true,networkConnected:false}),'disconnected');
 assert.equal(getRiderConsoleState({...base,isOnline:true,profileConfirmed:false}),'checking');
 assert.equal(getRiderConsoleState({...base,isOnline:true,verification:'pending'}),'approval');
 assert.equal(getRiderConsoleState({...base,updating:true}),'updating');
 assert.equal(getRiderConsoleState({...base,verification:'suspended',networkConnected:false}),'disconnected');
});
test('home maps need verified online state and finite in-range device coordinates',()=>{
 assert.equal(canShowRiderHomeMap('online',-26,28),true);
 for(const state of ['offline','checking','disconnected','approval','updating']) assert.equal(canShowRiderHomeMap(state,-26,28),false);
 for(const [lat,lng] of [[null,28],[-26,undefined],[NaN,28],[91,0],[0,181]])assert.equal(canShowRiderHomeMap('online',lat,lng),false);
 assert.equal(canShowRiderHomeMap('online',0,0),true);
});
test('each existing view maps to one of three persistent destinations',()=>{
 for(const v of ['feed','move','log','tracking'])assert.equal(getRiderPrimaryView(v),'feed');
 for(const v of ['hub','pair'])assert.equal(getRiderPrimaryView(v),'hub');
 assert.equal(getRiderPrimaryView('dash'),'dash');
 assert.equal(getRiderPrimaryView('unknown'),'dash');
});
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
test('real app uses projection and three destination groups rather than duplicate online toggles and map pockets',()=>{
 assert.match(source,/getRiderConsoleState\(/);
 assert.match(source,/getRiderPrimaryView\(view\)/);
 assert.match(source,/canShowRiderHomeMap\(consoleState/);
 assert.match(source,/aria-label="Order filters"/);
 assert.match(source,/availabilityPending\.current/);
 assert.doesNotMatch(source,/showGooglePocket|isSwapped|pendingOverlayOrder|Yield Earned|Sector EXP/);
});
