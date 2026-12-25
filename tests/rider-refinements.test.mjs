import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {proofFailureFromCode,proofFailureMessage} from '../src/utils/riderProofOutcome.ts';
test('proof labels reflect known failure states without guessing',()=>{assert.equal(proofFailureFromCode('INVALID_DELIVERY_CONFIRMATION'),'invalid');assert.equal(proofFailureFromCode('DELIVERY_PIN_LOCKED'),'locked');assert.equal(proofFailureFromCode('UNAVAILABLE'),'unconfirmed');assert.match(proofFailureMessage('offline','keypad'),/Reconnect/);assert.match(proofFailureMessage('invalid','keypad'),/Incorrect PIN/);});
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('both pairing entry routes use the same numeric validator and explain invalid fields',()=>{
 const app=read('src/App.tsx'), scan=read('src/components/QRScanner.tsx');
 assert.match(app,/const pairingLock=useRef\(false\)/);
 assert.match(app,/normalizeRiderPairingCode\(raw\)/);
 assert.match(app,/aria-describedby=.*pairing-code/);
 assert.match(scan,/normalizeRiderPairingCode\(raw\)/);
 assert.match(scan,/accept\(manualCode\)/);
 assert.match(scan,/aria-invalid/);
 assert.doesNotMatch(scan,/FH6JJA|6-character code/);
 assert.match(scan,/lazy\(\(\)=>import\('@yudiel\/react-qr-scanner'\)/);
 assert.match(read('tests/rider-rehearsal.config.ts'),/shop-scanner-fixture/);
 assert.doesNotMatch(app.slice(app.indexOf('const PairingView'),app.indexOf('function FallbackComponent')),/getUserMedia\(/);
});
test('proof errors distinguish invalid code from an unconfirmed result and block retry until refresh',()=>{
 const pin=read('src/components/DeliveryPinModal.tsx');
 assert.match(pin,/DeliveryProofOutcome/);
 assert.match(pin,/blockedUntilRefresh/);
 assert.match(pin,/aria-invalid/);
 assert.match(pin,/delivery-proof-error/);
});
test('active nudge preserves button geometry and honours reduced motion',()=>{
 const css=read('src/index.css');
 assert.match(css,/rider-active-nudge 3s/);
 assert.match(css,/\.active-order-pulse \{ animation: none/);
});
test('parked photo and duplicate saves are gone; local notes are explicitly local',()=>{
 const app=read('src/App.tsx');
 assert.doesNotMatch(app,/onBlur=\{saveSpecs\}|Update Photo|Update Profile Photo|Dynamic Notification Swapper|Specs Locked/);
 assert.match(app,/Vehicle notes saved on this device/);
 assert.match(app,/aria-describedby=.*vehicle-notes-error/);
});
