import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('demo proof is explicitly absent from all normal builds',()=>{
 const source=readFileSync(new URL('../src/services/rehearsalDeliveryProof.ts',import.meta.url),'utf8');
 const config=readFileSync(new URL('../tests/rider-rehearsal.config.ts',import.meta.url),'utf8');
 assert.match(source,/rehearsalDeliveryProof[^=]*=null/);
 assert.doesNotMatch(source,/1234|le_[0-9a-f]{64}/);
 assert.match(config,/rehearsalDeliveryProof/);
});
test('delivery receipt is created from validated server response, never from opening proof',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 const receipt=app.indexOf('setDeliveryReceipt({orderId:confirmedOrder.id');
 const validated=app.indexOf('if (!result.success || !confirmedOrder?.id)');
 assert.ok(validated>=0&&receipt>validated);
 assert.match(app,/deliveryReceipt\.uid===user\.id/);
});
