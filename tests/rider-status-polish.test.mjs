import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('claim success renders a prominent circle tick only after minimum loading and server confirmation',()=>{
 const ui=read('src/components/RiderOffers.tsx');
 assert.match(ui,/if\(outcome.kind==='claimed'\)\{\s*await minimumPause/);
 assert.match(ui,/data-claim-success/);
 assert.match(ui,/size-20.*rounded-full/);
});
test('restricted rider status has distinct negative image treatment and an honest reason fallback',()=>{
 const ui=read('src/components/RiderApprovalWaiting.tsx');
 assert.match(ui,/data-restriction-tone=\{pending\?'pending':'restricted'\}/);
 assert.match(ui,/border-rider-negative/);
 assert.match(ui,/No reason has been provided/);
});
