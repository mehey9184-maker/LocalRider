import test from 'node:test';
import assert from 'node:assert/strict';
import * as policy from '../src/utils/riderConsolePolicy.ts';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
const css=readFileSync(new URL('../src/index.css',import.meta.url),'utf8');
test('active workspace covers the screen only with a real assigned delivery',()=>{
 assert.equal(policy.getRiderActivePresentation('move',1).fullMap,true);
 assert.equal(policy.getRiderActivePresentation('move',0).fullMap,false);
 assert.equal(policy.getRiderActivePresentation('dash',1).fullMap,false);
});
test('the active cue follows the rider and disappears after the last delivery',()=>{
 for(const view of ['dash','hub','pair','tracking'])assert.equal(policy.getRiderActivePresentation(view,1).cornerCue,true);
 for(const view of ['feed','log'])assert.equal(policy.getRiderActivePresentation(view,2).tabCue,true);
 for(const view of ['dash','feed','move','log','hub','pair','tracking']){
  const state=policy.getRiderActivePresentation(view,0);assert.equal(state.cornerCue,false);assert.equal(state.tabCue,false);
 }
 assert.equal(policy.getRiderActivePresentation('move',1).cornerCue,false);
});
test('map tap and keyboard accessible dock toggle only presentation; active order pulse respects reduced motion',()=>{
 assert.match(source,/data-active-map-workspace/);
 assert.match(source,/id="active-delivery-dock"/);
 assert.match(source,/aria-controls="active-delivery-sheet"/);
 assert.match(source,/onMapClick=\{toggleSheet\}/);
 assert.match(source,/id="active-delivery-return"/);
 assert.match(css,/\.active-order-pulse::after/);
 assert.match(css,/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.active-order-pulse::after[\s\S]*?animation:\s*none/);
});
