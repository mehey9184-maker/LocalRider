import {useEffect,useMemo,useRef,useState} from 'react';
import {Clock, MapPin, RefreshCw, Store, ChevronDown, ChevronUp, ChevronRight, Bike, ShoppingBag, CreditCard, Loader2, AlertCircle} from 'lucide-react';
import type { DeliveryOrder, ShopConnection, AppView } from '../types';
import {feeLabel,merchantNameForOrder,readRiderRouteQuote,riderOrderReference} from '../utils/riderOperations';
import {motion,AnimatePresence,useReducedMotion} from 'motion/react';
import {riderClaimFailure,type RiderClaimOutcome} from '../utils/riderClaim';
import {StatusBadge} from './StatusBadge';
import {OrderCardSkeleton} from './ShimmerSkeleton';
import {ConfirmationTick} from './ConfirmationTick';

type Props={
 orders:DeliveryOrder[];connections:ShopConnection[];isOnline:boolean;
 offerReadState:'idle'|'loading'|'ready'|'unavailable';activeCount:number;now:number;
 onAccept:(id:string)=>Promise<RiderClaimOutcome>;onClaimVisible:(id:string)=>void;onRefresh:()=>Promise<void>;setView:(v:AppView)=>void;
}
export function RiderOffers({orders,connections,isOnline,offerReadState,activeCount,now,onAccept,onClaimVisible,onRefresh,setView}:Props){
 const [collapsed,setCollapsed]=useState<string[]>([]);
 const [selected,setSelected]=useState<string|null>(null);
 const [phase,setPhase]=useState<'review'|'checking'|'claimed'|'taken'|'refresh-required'>('review');
 const [answer,setAnswer]=useState('');
 const [summary,setSummary]=useState('');
 const claimLock=useRef(false);
 const mounted=useRef(true);
 const transitionTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const busy=phase==='checking'||phase==='claimed';
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(transitionTimer.current!==null)clearTimeout(transitionTimer.current);};},[]);
 const [refreshing,setRefreshing]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null);
 const candidates=useMemo(()=>orders.filter(o=>o.delivery_status==='finding_rider'&&o.order_type==='delivery'&&!o.rider_id),[orders]);
 const reduced=useReducedMotion();
 const confirmed=candidates.find(o=>o.id===selected);
 const limit=activeCount>=2;
 useEffect(()=>{
  const node=dialog.current;if(!node||!selected)return;
  if(!node.open)node.showModal();
  return()=>{if(node.open)node.close();};
 },[selected]);
 const closeReview=()=>{if(busy||claimLock.current)return;setSelected(null);setPhase('review');setAnswer('');setSummary('');claimLock.current=false;};
 const choose=(order:DeliveryOrder)=>{setSummary(merchantNameForOrder(order,connections)+' · '+feeLabel(order.delivery_fee)+' delivery fee');setPhase('review');setSelected(order.id);};
 const claim=async()=>{
  if(!confirmed||claimLock.current||phase!=='review'||!isOnline||limit)return;
  claimLock.current=true;setPhase('checking');
  const minimumPause=new Promise<void>(resolve=>setTimeout(resolve,2000));
  let outcome:RiderClaimOutcome;
  try{outcome=await onAccept(confirmed.id);}catch{outcome=riderClaimFailure(undefined);}
  if(!mounted.current)return;
  if(outcome.kind==='claimed'){
   await minimumPause;
   if(!mounted.current)return;
   setPhase('claimed');

  }else{setAnswer(outcome.message);setPhase(outcome.kind);claimLock.current=false;}
 };
 const claimVisible=()=>{
  if(!selected||!mounted.current||transitionTimer.current!==null)return;
  onClaimVisible(selected);
  transitionTimer.current=setTimeout(()=>{
   if(mounted.current){setSelected(null);setView('move');}
  },750);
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
   candidates.length===0?<div className="p-4 rounded-2xl bg-rider-surface border border-rider-outline"><h3 className="font-semibold">No offers to show</h3><p className="text-sm text-rider-secondary mt-1">New available deliveries will appear here.</p></div>:
   candidates.map(order=>{
    const route=readRiderRouteQuote(order.route_quote,now), compact=collapsed.includes(order.id), detailId='offer-details-'+order.id;
    return <motion.article layout={!reduced} key={order.id} className="rounded-[1.75rem] bg-rider-surface border border-rider-outline border-l-4 border-l-rider-action p-4 space-y-3 shadow-lg" data-offer={order.id} data-collapsed={compact}>
    <div className="flex justify-between gap-3 items-start">
     <div className="min-w-0"><StatusBadge status={order.delivery_status}/><h3 className="text-lg font-headline font-bold mt-2 break-words leading-tight">{merchantNameForOrder(order,connections)}</h3><p className="text-xs mt-1 text-rider-secondary">{(import.meta.env.MODE==='localride'?order.reference:undefined)??riderOrderReference(order.id)} · {order.city||'Area not supplied'}</p></div>
     <div className="shrink-0 text-right"><p className="text-xs text-rider-secondary">Delivery fee</p><p className="text-2xl font-bold tabular-nums text-rider-action">{feeLabel(order.delivery_fee)}</p><p className="text-[10px] text-rider-secondary">Not a payout receipt</p></div>
    </div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-rider-secondary">
      <span className="inline-flex items-center gap-1.5"><MapPin size={16} className="text-rider-action" aria-hidden="true"/>{route?.distance??'Distance unavailable'}</span>
      <span className="inline-flex items-center gap-1.5"><Clock size={16} className="text-rider-action" aria-hidden="true"/>{route?.duration??'Time unavailable'}</span>
      <span className="inline-flex items-center gap-1.5"><Store size={16} className="text-rider-action" aria-hidden="true"/>{order.status==='ready'?'Ready':order.status==='preparing'?'Preparing':'Readiness unknown'}</span>
    </div>
    <AnimatePresence initial={false}>{!compact&&<motion.div id={detailId} initial={{height:0,opacity:0}} animate={{height:'auto',opacity:1}} exit={{height:0,opacity:0}} transition={{duration:reduced?0:0.32,ease:'easeInOut'}} className="overflow-hidden">
     <div className="space-y-3 pb-1">
      <div className="rounded-2xl border border-rider-outline bg-rider-raised px-3 py-3">
       <div className="flex items-center justify-between mb-3 text-xs font-bold"><span>Delivery route</span><span className="font-semibold text-rider-secondary">{route?'Estimated route':'Route estimate unavailable'}</span></div>
       <div className="relative grid grid-cols-3 text-center">
        <div className="absolute left-[16.66%] right-[16.66%] top-5 border-t-2 border-dashed border-rider-outline" aria-hidden="true"/>
        {[{Icon:Bike,label:'You',color:'bg-rider-info-bg text-rider-info border-rider-info/40'},{Icon:ShoppingBag,label:'Shop',color:'bg-rider-warning-bg text-rider-action border-rider-action/40'},{Icon:MapPin,label:'Customer',color:'bg-rider-negative-bg text-rider-negative border-rider-negative/40'}].map(({Icon,label,color})=><div key={label} className="relative z-10 flex flex-col items-center gap-1.5"><div className={'size-10 rounded-full border flex items-center justify-center '+color}><Icon size={18} strokeWidth={2} aria-hidden="true"/></div><span className="text-xs font-semibold">{label}</span></div>)}
       </div>
       <p className="text-[11px] mt-2 text-rider-secondary text-center">Illustrated stops · not a navigation map</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
       <div className="bg-rider-raised rounded-xl border border-rider-outline p-3 min-w-0"><p className="text-xs text-rider-secondary">Order</p><p className="text-sm font-semibold break-words mt-1">{order.product_name||'Items unavailable'}</p></div>
       <div className="bg-rider-raised rounded-xl border border-rider-outline p-3 text-right"><p className="text-xs text-rider-secondary">Order total</p><p className="font-bold tabular-nums mt-1">{feeLabel(order.total_price)}</p></div>
      </div>
      {(order.payment_method==='card_online'||order.payment_method==='cash_on_arrival')&&<p className="inline-flex items-center gap-2 text-xs text-rider-secondary"><CreditCard size={16}/>{order.payment_method==='card_online'?'Card payment method':'Cash on arrival'} · payment not confirmed</p>}
     </div>
    </motion.div>}</AnimatePresence>
    <div className="flex gap-2"><button type="button" aria-expanded={!compact} aria-controls={detailId} onClick={()=>setCollapsed(prev=>compact?prev.filter(id=>id!==order.id):[...prev,order.id])} className="min-h-11 px-3 rounded-xl border border-rider-control-border bg-rider-raised text-sm text-rider-content font-semibold flex items-center gap-1.5">{compact?<ChevronDown size={16}/>:<ChevronUp size={16}/>} {compact?'Show details':'Hide details'}</button>
     <button id={`accept-dispatch-btn-${order.id}`} type="button" disabled={!isOnline||limit||busy} onClick={()=>choose(order)} className="min-h-11 flex-1 rounded-xl px-3 text-sm bg-rider-action text-rider-action-ink font-bold disabled:opacity-50">Review offer</button></div>
   </motion.article>})}
  {selected&&<dialog ref={dialog} aria-labelledby="rider-offer-confirm" onCancel={e=>{e.preventDefault();closeReview();}} className="m-auto w-[min(92vw,390px)] rounded-3xl border border-rider-outline bg-rider-raised text-rider-content p-5 backdrop:bg-black/70">
    {phase==='claimed'?<div data-claim-success role="status" aria-live="polite" className="flex flex-col items-center text-center py-5 gap-3">
      <ConfirmationTick onVisible={claimVisible} className="size-20 rounded-full border-2 border-rider-positive bg-rider-positive-bg text-rider-positive flex items-center justify-center"/>
      <h2 id="rider-offer-confirm" className="text-xl font-bold">Order claimed</h2>
      <p className="text-sm text-rider-secondary">Opening your delivery…</p>
    </div>:<>
    <h2 id="rider-offer-confirm" className="text-lg font-bold">{phase==='taken'?'Order no longer available':'Accept this delivery?'}</h2>
    <p className="mt-2 text-sm text-rider-secondary">{phase==='review'&&confirmed?merchantNameForOrder(confirmed,connections)+' · '+feeLabel(confirmed.delivery_fee)+' delivery fee':summary}</p>
    <div role="status" aria-live="polite" className="mt-3 min-h-12 flex items-center gap-2 text-sm">
     {phase==='checking'?<span>Making sure this order is still available.</span>:phase==='taken'||phase==='refresh-required'?<><AlertCircle size={20} className="text-rider-warning shrink-0"/><span>{answer}</span></>:confirmed?<p className="text-xs text-rider-secondary">Only the server can confirm your assignment.</p>:<p className="text-xs text-rider-warning">This offer has changed. Refresh before accepting.</p>}
    </div>
    {phase==='taken'||phase==='refresh-required'||(phase==='review'&&!confirmed)?<div className="mt-4 grid grid-cols-2 gap-2"><button type="button" onClick={closeReview} className="min-h-11 rounded-xl bg-rider-surface border border-rider-outline font-semibold">Close</button><button type="button" onClick={async()=>{closeReview();await onRefresh();}} className="min-h-11 rounded-xl bg-rider-action text-rider-action-ink font-semibold">Refresh orders</button></div>:
     <div className="mt-4 grid grid-cols-2 gap-2"><button autoFocus type="button" disabled={busy} onClick={closeReview} className="min-h-11 rounded-xl bg-rider-surface border border-rider-outline font-semibold disabled:opacity-50">Cancel</button><button type="button" disabled={!confirmed||busy||!isOnline||limit} aria-busy={phase==='checking'} aria-label={phase==='checking'?'Checking availability':'Accept Order'} onClick={claim} className="min-h-11 rounded-xl font-semibold flex items-center justify-center gap-1.5 px-2 disabled:opacity-80 bg-rider-action text-rider-action-ink">{phase==='checking'?<><Loader2 size={17} className={reduced?'':'animate-spin'}/>Checking…</>:'Accept Order'}</button></div>}
    </>}

  </dialog>}
 </section>;
}
