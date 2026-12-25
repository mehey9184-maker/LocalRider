import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {deliveryProgressStep} from '../src/utils/deliveryProgress.ts';
test('delivery timeline uses confirmed delivery states only',()=>{
 assert.equal(deliveryProgressStep('finding_rider'),0);
 assert.equal(deliveryProgressStep('rider_assigned'),1);
 assert.equal(deliveryProgressStep('picked_up'),2);
 assert.equal(deliveryProgressStep('delivering'),2);
 assert.equal(deliveryProgressStep('delivered'),3);
 assert.equal(deliveryProgressStep('cancelled'),null);
 assert.equal(deliveryProgressStep('none'),null);
});
test('preview chat provider is not used by production',()=>{
 const prod=readFileSync(new URL('../src/services/orderChatProvider.ts',import.meta.url),'utf8');
 const cfg=readFileSync(new URL('../tests/rider-rehearsal.config.ts',import.meta.url),'utf8');
 assert.match(prod,/mode:'unavailable'/);
 assert.doesNotMatch(prod,/fetch\(|localStorage|supabase|firebase/);
 assert.match(cfg,/orderChatProvider/);
});
