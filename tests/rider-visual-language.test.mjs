import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const css=read('src/index.css');
const app=read('src/App.tsx');
const map=read('src/components/MapboxAppMapBackground.tsx');
const state=read('src/components/RiderStateStrip.tsx');
function token(key){const found=css.match(new RegExp('--color-rider-'+key+':\\s*(#[\\da-f]{6})','i'));assert.ok(found,'Missing color role '+key);return found[1];}
function luminance(hex){return [1,3,5].map((i)=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);}
function contrast(a,b){let l=[luminance(token(a)),luminance(token(b))].sort((x,y)=>y-x);return(l[0]+.05)/(l[1]+.05)}
test('role-based colors are legible on their intended surfaces',()=>{
 for(const [a,b] of [['content','canvas'],['secondary','raised'],['muted','raised'],['action-ink','action'],['positive','positive-bg'],['negative','negative-bg'],['warning','warning-bg'],['info','info-bg']])assert.ok(contrast(a,b)>=4.5,`${a} / ${b}: ${contrast(a,b).toFixed(2)}`);
 assert.ok(contrast('control-border','surface')>=3);
});
test('navigation, actions and states use consistent icons with explicit accessible labels',()=>{
 assert.match(app,/icon: House, label: 'Home'/);
 assert.match(app,/icon: ClipboardList, label: 'Orders'/);
 assert.match(app,/icon: UserRound, label: 'Profile'/);
 assert.match(app,/size=\{22\} strokeWidth=\{1\.9\} aria-hidden="true"/);
 assert.doesNotMatch(app,/fill-current scale-110|#39FF14|#32e011/);
 assert.match(state,/data-tone=\{copy.tone\}/);
 assert.match(state,/PowerOff/);
 assert.match(map,/rider-map-user-marker/);
 assert.match(map,/rider-map-destination-marker/);
});
