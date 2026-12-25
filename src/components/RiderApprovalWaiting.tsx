import {useRef,useState,useEffect} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {Bike,Check,Clock3,ShieldCheck,ShoppingBag,MapPin,RefreshCw,LogOut,ShieldAlert} from 'lucide-react';
import type {RiderVerificationStatus} from '../types';
import courierPhoto from '../assets/rider-home-courier.webp';
import {RiderLegalLink} from './GlobalLegalModal';

const CHECK_COOLDOWN_MS=60_000;
export function RiderApprovalWaiting({status,online,confirmed,checking,onCheck,onSignOut,reason}:{status:RiderVerificationStatus;reason?:string;online:boolean;confirmed:boolean;checking:boolean;onCheck:()=>Promise<void>;onSignOut:()=>void}){
 const reduced=useReducedMotion();
 const checkUntil=useRef(0);
 const [remaining,setRemaining]=useState(0);
 useEffect(()=>{
  if(!remaining)return;
  const timer=setTimeout(()=>setRemaining(Math.max(0,Math.ceil((checkUntil.current-Date.now())/1000))),1000);
  return()=>clearTimeout(timer);
 },[remaining]);
 const check=async()=>{
  if(!online||checking||Date.now()<checkUntil.current)return;
  checkUntil.current=Date.now()+CHECK_COOLDOWN_MS;setRemaining(60);
  await onCheck();
 };
 const pending=status==='pending';
 const title=pending?'You’re in the right place.':status==='rejected'?'Approval not granted':'Account suspended';
 const message=pending?'Your rider profile is awaiting LocalEats approval. You can go online once approved.':status==='rejected'?'Your profile was not approved. Contact LocalEats support to ask for a review.':'Your account cannot take deliveries. Contact LocalEats support to resolve this.';
 return <main data-rider-approval-waiting data-restriction-tone={pending?'pending':'restricted'} className="min-h-dvh bg-rider-canvas text-rider-content font-body px-4 py-6 sm:py-10 flex items-center justify-center">
  <motion.div initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.36}} className="w-full max-w-md space-y-4">
   <header className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 font-bold text-lg"><Bike className="w-6 h-6 text-rider-action" aria-hidden="true"/><span>Local<span className="text-rider-action">Rider</span></span></div><button type="button" onClick={onSignOut} className="min-h-11 flex items-center gap-1.5 text-sm font-semibold text-rider-secondary"><LogOut size={17} aria-hidden="true"/>Sign out</button></header>
   <div className={'relative overflow-hidden rounded-[22px] aspect-[16/9] bg-rider-surface border-2 '+(pending?'border-rider-outline':'border-rider-negative')}>
    <img src={courierPhoto} alt="Illustrative local bicycle courier" width={560} height={840} className="absolute inset-0 w-full h-full object-cover object-[50%_43%]"/>
    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"/>
    <div className="absolute bottom-4 left-4 right-4"><p className="text-white text-lg font-bold">{pending?'Deliver local. Move together.':'Rider account status'}</p><p className="text-white/90 text-xs font-medium">Part of LocalEats</p></div>
   </div>
   <div className="space-y-2"><p className={'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold '+(pending?'bg-rider-warning-bg text-rider-warning':'bg-rider-negative-bg text-rider-negative')}>{pending?<Clock3 size={15} aria-hidden="true"/>:<ShieldAlert size={15} aria-hidden="true"/>}{pending?'Awaiting approval':status==='rejected'?'Rejected':'Suspended'}</p><h1 className="text-3xl leading-tight tracking-tight font-bold">{title}</h1><p className="text-sm leading-relaxed text-rider-secondary">{message}</p></div>
   {pending&&<div className="space-y-3" aria-label="Your approval journey">
    <div className="flex items-center gap-3"><span className="size-9 shrink-0 rounded-full bg-rider-positive-bg text-rider-positive flex items-center justify-center"><Check size={20} aria-hidden="true"/></span><div><p className="text-sm font-bold">Profile submitted</p><p className="text-xs text-rider-secondary">You're all set for review.</p></div></div>
    <div className="flex items-center gap-3"><span className="size-9 shrink-0 rounded-full bg-rider-warning-bg text-rider-action flex items-center justify-center"><ShieldCheck size={20} aria-hidden="true"/></span><div><p className="text-sm font-bold">LocalEats review</p><p className="text-xs text-rider-secondary">Waiting for a decision.</p></div></div>
    <div className="flex items-center gap-3"><span className="size-9 shrink-0 rounded-full bg-rider-raised text-rider-secondary flex items-center justify-center"><Bike size={20} aria-hidden="true"/></span><div><p className="text-sm font-bold">Ready to ride</p><p className="text-xs text-rider-secondary">Connect to shops after approval.</p></div></div>
   </div>}
   {pending?<div className="rounded-2xl border border-rider-outline bg-rider-surface p-3.5 flex items-start gap-3"><ShoppingBag size={21} className="shrink-0 mt-0.5 text-rider-action" aria-hidden="true"/><div className="min-w-0"><p className="text-sm font-bold">How LocalRider works</p><p className="mt-1 text-xs leading-relaxed text-rider-secondary">Accept a delivery, collect the meal, then hand it to the customer with their confirmation code.</p><p className="mt-2 flex items-center gap-1.5 text-xs text-rider-secondary"><MapPin size={14} aria-hidden="true"/>Good directions. Clear handovers.</p></div></div>:<section className="rounded-2xl border border-rider-negative/40 bg-rider-surface p-4 flex items-start gap-3"><ShieldAlert size={21} className="shrink-0 mt-0.5 text-rider-negative" aria-hidden="true"/><div className="min-w-0"><h2 className="text-sm font-bold">Reason for restriction</h2><p className="mt-1 text-sm break-words leading-relaxed text-rider-secondary">{reason?.trim()||'No reason has been provided in the app yet. Contact LocalEats support for clarification.'}</p><p className="mt-3 text-xs text-rider-secondary">You cannot receive new deliveries while restricted.</p></div></section>}
   {!online?<p role="status" className="text-sm text-rider-warning">You're offline. Reconnect before checking.</p>:!confirmed&&!checking?<p role="status" className="text-sm text-rider-warning">Status could not be verified. Try again later.</p>:null}
   <button type="button" disabled={!online||checking||remaining>0} onClick={()=>void check()} className="min-h-12 w-full rounded-2xl bg-rider-action text-rider-action-ink font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"><RefreshCw size={18} aria-hidden="true" className={checking?'motion-safe:animate-spin':''}/>{checking?'Checking status…':remaining>0?'Check again in '+remaining+'s':pending?'Check approval status':'Check account status'}</button>
   <p className="text-xs text-center text-rider-secondary leading-relaxed">No need to keep the app open. Return later to check your status.</p>
   <RiderLegalLink/>
  </motion.div>
 </main>;
}
