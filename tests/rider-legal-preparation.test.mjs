import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('legal notice avoids unverified employment, retention and blanket immunity claims',()=>{
 const modal=read('src/components/GlobalLegalModal.tsx');
 const content=read('src/legal/riderLegalNotice.ts');
 assert.match(modal+content,/Draft terms for the planned rider service/);
 assert.match(content,/actual working arrangements/);
 assert.match(content,/retention schedule/);
 assert.doesNotMatch(modal+content,/Zero-Retention Policy|are not a formal employee|sole legal obligation|disclaims liability|Acknowledge & Sync Operations/);
});
test('legal review is visible before registration and during restricted status',()=>{
 const entry=read('src/components/RiderEntry.tsx');
 const waiting=read('src/components/RiderApprovalWaiting.tsx');
 assert.match(entry,/RiderLegalLink/);
 assert.match(waiting,/RiderLegalLink/);
 assert.match(entry,/if\(isSignUp&&!riderRegistrationOpen\)/);
 assert.match(entry,/if\(!riderRegistrationOpen\)/);
});
test('real registration stays closed; only the isolated fixture rehearses signup',()=>{
 const gate=read('src/services/riderLegalRelease.ts');
 const fixture=read('tests/rider-rehearsal/legal-release-fixture.ts');
 assert.match(gate,/riderRegistrationOpen=false/);
 assert.match(fixture,/riderRegistrationOpen=true/);
 assert.match(read('tests/rider-rehearsal.config.ts'),/legal-release-fixture/);
});
