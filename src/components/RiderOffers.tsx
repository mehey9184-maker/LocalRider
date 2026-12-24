import {useEffect,useMemo,useRef,useState} from 'react';
import {Clock, MapPin, RefreshCw, Store, EyeOff, ChevronRight} from 'lucide-react';
import type { DeliveryOrder, ShopConnection, AppView } from '../types';
import {feeLabel,merchantNameForOrder,readRiderRouteQuote,riderOrderReference} from '../utils/riderOperations';
import {StatusBadge} from './StatusBadge';
import {OrderCardSkeleton} from './ShimmerSkeleton';

type Props={
 orders:DeliveryOrder[];connections:ShopConnection[];isOnline:boolean;
 offerReadState:'idle'|'loading'|'ready'|'unavailable';activeCount:number;now:number;
 onAccept:(id:string)=>Promise<boolean>;onRefresh:()=>Promise<void>;setView:(v:AppView)=>void;
}
export function RiderOffers({orders,connections,isOnline,offerReadState,activeCount,now,onAccept,onRefresh,setView}:Props){
 const [hidden,setHidden]=useState<string[]>([]);
 const [selected,setSelected]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [refreshing,setRefreshing]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const candidates=useMemo(()=>orders.filter(o=>o.delivery_status==='finding_rider'&&o.order_type==='delivery'&&!o.rider_id),[orders]);
 const visible=candidates.filter(o=>!hidden.includes(o.id));
 const confirmed=candidates.find(o=>o.id===selected);
 const limit=activeCount>=2;
 useEffect(()=>{
  const node=dialog.current;if(!node||!selected)return;
  if(!node.open)node.showModal();
  return()=>{if(node.open)node.close();};
 },[selected]);
 const claim=async()=>{
  if(!confirmed||busy||!isOnline||limit)return;
  setBusy(true);
  try { if(await onAccept(confirmed.id))setSelected(null); }
  finally {setBusy(false);}
 };
 return <section className="max-w-2xl mx-auto pb-4 space-y-3" aria-label="Available delivery offers">
  <div className="flex items-center justify-between gap-3">
   <div><h2 className="text-lg font-bold">Available offers</h2><p className="text-xs text-rider-secondary">{activeCount?activeCount+' active · finish safely':'Review the fee and route before accepting.'}</p></div>
   {isOnline&&<button type="button" onClick={async()=>{setRefreshing(true);try{await onRefresh();}finally{setRefreshing(false);}}} disabled={refreshing} className="min-h-11 rounded-full px-3 font-semibold text-xs bg-rider-raised border border-rider-outline inline-flex items-center gap-2"><RefreshCw size={18} aria-hidden="true"/>{refreshing?'Checking…':'Refresh'}</button>}
  </div>
  {limit&&<p className="bg-rider-warning-bg text-rider-warning rounded-xl p-3 text-sm">Complete an active delivery before accepting another.</p>}
  {activeCount>0&&<button type="button" onClick={()=>setView('move')} className="min-h-11 w-full rounded-xl bg-rider-raised border border-rider-outline px-3 text-sm text-rider-warning font-semibold flex justify-between items-center"><span className="active-order-pulse shrink-0" aria-hidden="true"/>Return to active delivery <ChevronRight size={18}/></button>}
  {!isOnline?<div className="p-4 rounded-2xl bg-rider-surface border border-rider-outline text-sm"><h3 className="font-semibold">Not receiving offers</h3><p className="mt-1 text-rider-secondary">Confirm availability from Home.</p><button type="button" className="mt-2 min-h-11 px-4 rounded-full bg-rider-action text-rider-action-ink font-semibold" onClick={()=>setView('dash')}>Go to Home</button></div>:
   offerReadState==='loading'?<OrderCardSkeleton/>:
   offerReadState==='unavailable'?<p className="p-4 rounded-xl bg-rider-negative-bg text-rider-negative text-sm">Offers unavailable. Refresh to check again.</p>:
   offerReadState==='idle'?<p role="status" className="p-4 text-sm text-rider-secondary">Checking availability…</p>:
   visible.length===0?<div className="p-4 rounded-2xl bg-rider-surface border border-rider-outline"><h3 className="font-semibold">No offers to show</h3><p className="text-sm text-rider-secondary mt-1">New available deliveries will appear here.</p></div>:
   visible.map(order=>{const route=readRiderRouteQuote(order.route_quote,now);return <article key={order.id} className="rounded-3xl bg-rider-surface border border-rider-outline p-4 space-y-3" data-offer={order.id}>
    <div className="flex justify-between gap-3 items-start">
     <div className="min-w-0"><StatusBadge status={order.delivery_status}/><h3 className="text-base font-bold mt-2 break-words">{merchantNameForOrder(order,connections)}</h3><p className="text-xs mt-1 text-rider-secondary">{riderOrderReference(order.id)} · {order.city||'Area not supplied'}</p></div>
     <div className="shrink-0 text-right"><p className="text-xs text-rider-secondary">Delivery fee</p><p className="text-2xl font-bold tabular-nums text-rider-action">{feeLabel(order.delivery_fee)}</p><p className="text-[10px] text-rider-muted">Not a payout receipt</p></div>
    </div>
    <div className="grid grid-cols-2 gap-2 rounded-xl bg-rider-raised p-3">
     <div className="min-w-0"><p className="flex items-center gap-1.5 text-xs text-rider-secondary"><MapPin size={16}/>Route distance</p><p className="mt-1 font-semibold text-sm">{route?.distance??'Unavailable'}</p></div>
     <div className="min-w-0"><p className="flex items-center gap-1.5 text-xs text-rider-secondary"><Clock size={16}/>Estimated time</p><p className="mt-1 font-semibold text-sm">{route?.duration??'Unavailable'}</p></div>
    </div>
    <p className="flex items-center gap-2 text-xs text-rider-secondary"><Store size={17} aria-hidden="true"/>{order.status==='ready'?'Merchant marked ready':order.status==='preparing'?'Merchant preparing':'Pickup readiness not supplied'}</p>
    <div className="flex gap-2"><button type="button" onClick={()=>setHidden(prev=>[...prev,order.id])} className="min-h-11 px-3 rounded-xl border border-rider-control-border bg-rider-raised text-sm text-rider-content font-semibold flex items-center gap-1.5"><EyeOff size={16}/>Hide</button>
     <button id={`accept-dispatch-btn-${order.id}`} type="button" disabled={!isOnline||limit||busy} onClick={()=>setSelected(order.id)} className="min-h-11 flex-1 rounded-xl px-3 text-sm bg-rider-action text-rider-action-ink font-bold disabled:opacity-50">Review offer</button></div>
   </article>})}
  {hidden.some(id=>candidates.some(o=>o.id===id))&&<div className="text-sm text-rider-secondary flex items-center justify-between gap-2"><span>Hidden on this device only.</span><button type="button" className="min-h-11 font-semibold text-rider-warning" onClick={()=>setHidden([])}>Show hidden</button></div>}
  {selected&&<dialog ref={dialog} aria-labelledby="rider-offer-confirm" onCancel={e=>{if(busy)e.preventDefault();else setSelected(null);}} className="m-auto max-w-[min(92vw,390px)] rounded-3xl border border-rider-outline bg-rider-raised text-rider-content p-5 backdrop:bg-black/70">
    <h2 id="rider-offer-confirm" className="text-lg font-bold">Accept this delivery?</h2>
    {confirmed?<><p className="mt-2 text-sm text-rider-secondary">{merchantNameForOrder(confirmed,connections)} · {feeLabel(confirmed.delivery_fee)} delivery fee</p><p className="mt-2 text-xs text-rider-secondary">The server must confirm assignment. No order is accepted by opening this screen.</p></>:<p className="mt-2 text-sm text-rider-negative">This offer is no longer available. Refresh the list.</p>}
    <div className="mt-5 grid grid-cols-2 gap-2"><button autoFocus type="button" disabled={busy} onClick={()=>setSelected(null)} className="min-h-11 rounded-xl bg-rider-surface border border-rider-outline font-semibold">Cancel</button><button type="button" disabled={!confirmed||busy||!isOnline||limit} onClick={()=>void claim()} className="min-h-11 rounded-xl bg-rider-action text-rider-action-ink font-semibold disabled:opacity-50">{busy?'Confirming…':'Accept Order'}</button></div>
  </dialog>}
 </section>;
}
