import test from 'node:test';
import assert from 'node:assert/strict';
import {arrivalProximity,protectedActionCooldownMs} from '../src/utils/riderArrival.ts';
const now=Date.UTC(2026,11,25,1);
const target={latitude:-26,longitude:28};
const fix=(v={})=>({latitude:-26,longitude:28,accuracy:5,timestamp:now,mocked:false,...v});
test('only a fresh accurate fix confidently within 20m unlocks the normal arrival action',()=>{
 assert.equal(arrivalProximity(fix(),target,now).kind,'near');
 assert.equal(arrivalProximity(fix({latitude:-26.0005}),target,now).kind,'far');
 assert.equal(arrivalProximity(fix({latitude:-26.0001,accuracy:15}),target,now).kind,'uncertain');
 assert.equal(arrivalProximity(fix({accuracy:40}),target,now).kind,'uncertain');
});
test('unknown, stale, mocked, invalid and future coordinates never become nearby',()=>{
 for(const bad of [null,fix({mocked:true}),fix({accuracy:-1}),fix({accuracy:NaN}),fix({latitude:91}),fix({timestamp:now-31000}),fix({timestamp:now+3000})])assert.notEqual(arrivalProximity(bad,target,now).kind,'near');
 for(const bad of [null,{latitude:null,longitude:28},{latitude:'-26',longitude:28},{latitude:Infinity,longitude:28},{latitude:91,longitude:28}])assert.equal(arrivalProximity(fix(),bad,now).kind,'no-target');
});
test('action cooldown has a two second tap window and at least 600ms confirmed feedback',()=>{
 assert.equal(protectedActionCooldownMs(0,200),1800);
 assert.equal(protectedActionCooldownMs(0,1900),600);
 assert.equal(protectedActionCooldownMs(0,5000),600);
});
