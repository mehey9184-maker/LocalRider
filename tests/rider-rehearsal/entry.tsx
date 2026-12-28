import React,{useState} from 'react';
import {createRoot} from 'react-dom/client';
import { App } from '../../src/App';
import {claimDeliveryMission,completeDelivery,markOrderPickedUp,markOrderDelivering} from '../../src/services/riderDeliveryBackend';
import {getRiderProfile,requestRiderConnection,setRiderAvailability} from '../../src/services/riderAccessBackend';
import {prepareDemo,approveDemo,approveShop,revokeShop,failShopReadOnce,fixtureFetch,status,failOnce,loseCommittedReplyOnce,setWrites,raceNextClaim,restoreDemoOffer} from './fixture-server';
import '../../src/index.css';
window.fetch=fixtureFetch;
window.open=()=>null;
// Synthetic fixture coordinates are never sent to a service; the map component is also replaced with an illustrative map.
type DemoGps='far'|'shop'|'customer'|'weak';
const demoPoints:Record<DemoGps,{latitude:number;longitude:number;accuracy:number}>={far:{latitude:-26.0006,longitude:28,accuracy:15},shop:{latitude:-26,longitude:28,accuracy:15},customer:{latitude:-26.0014,longitude:28,accuracy:5},weak:{latitude:-26,longitude:28,accuracy:45}};
let demoGps:DemoGps='shop';
let watchSequence=0;
const watchers=new Map<number,PositionCallback>();
const demoPosition=()=>({coords:{...demoPoints[demoGps],altitude:null,altitudeAccuracy:null,heading:null,speed:null},timestamp:Date.now()} as unknown as GeolocationPosition);
const setDemoGps=(point:DemoGps)=>{demoGps=point;for(const callback of watchers.values())callback(demoPosition());};
Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:(success:PositionCallback)=>success(demoPosition()),watchPosition:(success:PositionCallback)=>{const id=++watchSequence;watchers.set(id,success);queueMicrotask(()=>watchers.get(id)?.(demoPosition()));return id;},clearWatch:(id:number)=>watchers.delete(id)}});
Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('Demo sharing disabled','AbortError')}});
function Rehearsal(){
 const [result,setResult]=useState('No action yet');
 const [pin,setPin]=useState('');
 const [busy,setBusy]=useState(false);
 const run=async(fn:()=>Promise<unknown>)=>{setBusy(true);try{const r=await fn();if(r&&typeof r==='object'&&'success' in r&&r.success===false)throw Error(String((r as {error?:{message?:string}}).error?.message??'Demo rejected'));setResult('Confirmed · '+status());}catch(e){setResult(e instanceof Error?e.message:'Demo denied');}finally{setBusy(false);window.dispatchEvent(new Event('focus'));}};
 const button='min-h-11 rounded-xl bg-zinc-800 border border-zinc-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';
 return <><header data-rehearsal-controls className="relative z-[500] p-3 bg-zinc-950 border-b border-amber-500/40 text-zinc-100"><h1 className="text-base font-bold text-amber-300">LocalRider · isolated rehearsal</h1><p className="text-xs text-zinc-300 mb-2">Fictional data and illustrative streets. No real accounts, requests, GPS, payments or deliveries. Demo pairing: 001234 · demo PIN: 1234.</p><details open><summary className="text-sm font-semibold cursor-pointer">Simulated journey controls</summary><div className="flex flex-wrap gap-2 my-2">
 <button className={button} disabled={busy} onClick={()=>{prepareDemo();setResult('Pending rider · refresh verification');}}>Open demo account</button>
 <button className={button} disabled={busy} onClick={()=>{prepareDemo('suspended');setResult('Fictional suspended rider · account status');}}>Open suspended demo</button>
 <button className={button} disabled={busy} onClick={()=>{prepareDemo('rejected');setResult('Fictional rejected rider · account status');}}>Open rejected demo</button>
 <button className={button} disabled={busy} onClick={()=>{approveDemo();void run(()=>getRiderProfile());}}>Approve demo rider</button>
 <button className={button} disabled={busy} onClick={()=>void run(()=>requestRiderConnection('001234'))}>Request shop</button>
 <button className={button} disabled={busy} onClick={()=>{approveShop();setResult('Demo shop approved');window.dispatchEvent(new Event('focus'));}}>Approve demo shop</button>
 <button className={button} disabled={busy} onClick={()=>{revokeShop();setResult('Demo shop revoked');}}>Revoke demo shop</button>
 <button className={button} disabled={busy} onClick={()=>{failShopReadOnce();setResult('Next shop read will fail');}}>Fail next shop read</button>
 <button className={button} disabled={busy} onClick={()=>void run(()=>setRiderAvailability(true,'demo-rider'))}>Go online</button>
 <label className="flex items-center gap-1 text-xs text-zinc-300">Demo GPS <select aria-label="Simulated GPS" defaultValue="shop" className={button} onChange={e=>{const point=e.target.value as DemoGps;setDemoGps(point);setResult('Demo GPS: '+point);}}><option value="far">Far away</option><option value="shop">Near shop</option><option value="customer">Near customer</option><option value="weak">Weak GPS</option></select></label>
 <label className="flex items-center gap-1 text-xs text-zinc-300">Claim demo <select aria-label="Claim rehearsal" defaultValue="normal" className={button} onChange={e=>{if(e.target.value==='race'){raceNextClaim();setResult('Next demo claim will be taken elsewhere');}else if(e.target.value==='reset'){restoreDemoOffer();setResult('Demo offer restored');window.dispatchEvent(new Event('focus'));}}}><option value="normal">Normal claim</option><option value="race">Another rider wins</option><option value="reset">Restore demo offer</option></select></label>
 <button className={button} disabled={busy} onClick={()=>void run(()=>claimDeliveryMission({order_id:'demo-order-01',rider_id:'demo-rider',shop_id:'demo-shop',from:status()}))}>Claim</button>
 <button className={button} disabled={busy} onClick={()=>void run(()=>markOrderPickedUp({order_id:'demo-order-01',rider_id:'demo-rider',shop_id:'demo-shop',from:status()}))}>Confirm pickup</button>
 <button className={button} disabled={busy} onClick={()=>void run(()=>markOrderDelivering({order_id:'demo-order-01',rider_id:'demo-rider',shop_id:'demo-shop',from:status()}))}>Start delivery</button>
 <input aria-label="Demo PIN" className="min-h-11 w-24 rounded-lg bg-zinc-800 text-white px-2" inputMode="numeric" maxLength={4} value={pin} onChange={e=>setPin(e.target.value)}/>
 <button className={button} disabled={busy} onClick={()=>void run(()=>completeDelivery({order_id:'demo-order-01',rider_id:'demo-rider',shop_id:'demo-shop',from:status(),delivery_pin:pin}))}>Complete</button>
 <button className={button} disabled={busy} onClick={()=>{loseCommittedReplyOnce();setResult('Next committed response will be lost');}}>Lose next committed reply</button>
 <button className={button} disabled={busy} onClick={()=>{failOnce();setResult('Next request will fail');}}>Fail next</button>
 <button className={button} disabled={busy} onClick={()=>{setWrites(false);setResult('Demo writes disabled');}}>Disable demo writes</button>
 <button className={button} disabled={busy} onClick={()=>{setWrites(true);setResult('Demo writes enabled');}}>Enable demo writes</button>
 </div><p role="status" className="text-sm font-semibold" id="fixture-result">{result}</p><a className="inline-block mt-2 text-amber-300 underline text-sm" href="./rider-ui-fixture.html">Component design checks</a></details></header><div className="relative z-0"><App/></div></>;
}
createRoot(document.getElementById('root')!).render(<Rehearsal/>);
