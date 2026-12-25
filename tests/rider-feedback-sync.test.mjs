import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('claim and delivery use a settled visual tick for feedback, not the mutation response',()=>{
 const offers=read('src/components/RiderOffers.tsx');
 const receipt=read('src/components/DeliverySuccessReceipt.tsx');
 const app=read('src/App.tsx');
 assert.match(offers,/<ConfirmationTick/);
 assert.match(receipt,/<ConfirmationTick/);
 assert.match(app,/onClaimVisible=\{handleClaimVisible\}/);
 assert.match(app,/onVisible=\{handleDeliveryReceiptVisible\}/);
 assert.doesNotMatch(app.slice(app.indexOf('const handleCompleteDelivery'),app.indexOf('const displayOrders')),/playOrderDelivered/);
});
test('rehearsal has an explicit rejected-rider state',()=>{
 const fixture=read('tests/rider-rehearsal/entry.tsx');
 assert.match(fixture,/prepareDemo\('rejected'\)/);
 assert.match(fixture,/Open rejected demo/);
});
