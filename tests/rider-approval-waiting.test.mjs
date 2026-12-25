import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const pin=readFileSync(new URL('../src/components/DeliveryPinModal.tsx',import.meta.url),'utf8');
test('approval wait is a dedicated pre-console state and foreground polling requires approval',()=>{
 assert.match(app,/if\s*\(profile\.verification_status\s*!==\s*'approved'\)\s*return\s*<RiderApprovalWaiting/);
 assert.match(app,/if \(!user \|\| riderVerification !== 'approved'\) return;\s*let lastRefresh/);
});
test('proof starts empty and has no demo autofill',()=>{
 assert.match(pin,/const \[pin, setPin\] = useState\(''\)/);
 assert.doesNotMatch(pin,/Fill demo PIN|setPin\(rehearsalDeliveryProof/);
});
