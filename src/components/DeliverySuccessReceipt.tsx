import {useEffect,useRef} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {CheckCircle2,Check,ArrowRight} from 'lucide-react';
import {riderOrderReference} from '../utils/riderOperations';
import {DeliveryProgressSteps} from './DeliveryProgressSteps';

export function DeliverySuccessReceipt({orderId,onDone}:{orderId:string;onDone:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const reduced=useReducedMotion();
 useEffect(()=>{
  const dialog=ref.current;
  if(!dialog)return;
  dialog.showModal();
  return()=>{if(dialog.open)dialog.close();};
 },[]);
 return <dialog ref={ref} aria-labelledby="delivery-receipt-title" onCancel={e=>e.preventDefault()} className="m-0 fixed inset-0 w-full h-[100dvh] max-w-none max-h-none overflow-y-auto bg-rider-canvas text-rider-content p-0 backdrop:bg-rider-canvas">
  <div className="min-h-[100dvh] flex flex-col max-w-lg mx-auto px-5 py-6 sm:py-10" data-delivery-receipt>
   <header className="flex items-center justify-center gap-1 text-lg font-headline font-bold"><span className="text-rider-content">Local</span><span className="text-rider-action">Rider</span></header>
   <main className="flex-1 flex flex-col items-center justify-center text-center py-8 gap-5">
    <motion.div initial={reduced?false:{opacity:0,scale:.78}} animate={{opacity:1,scale:1}} transition={{duration:reduced?0:.42,ease:'easeOut'}} className="size-24 sm:size-28 bg-rider-positive-bg rounded-full border border-rider-positive/40 flex items-center justify-center relative">
     <CheckCircle2 size={58} strokeWidth={2.25} className="text-rider-positive" aria-hidden="true"/>
    </motion.div>
    <div className="space-y-2">
     <p className="text-xs font-bold text-rider-positive uppercase tracking-wider">Handover confirmed</p>
     <h1 id="delivery-receipt-title" className="text-3xl sm:text-4xl font-headline font-bold leading-tight">Delivery complete!</h1>
     <p className="text-sm text-rider-secondary max-w-xs leading-relaxed">The customer’s order proof was accepted by LocalEats.</p>
    </div>
    <div className="w-full max-w-sm text-left bg-rider-surface border border-rider-outline rounded-2xl p-4">
     <div className="flex items-center justify-between gap-3"><p className="text-sm text-rider-secondary">Order reference</p><p className="font-bold tabular-nums">{riderOrderReference(orderId)}</p></div>
     <div className="mt-3 flex items-center gap-2 text-sm font-semibold text-rider-positive"><Check size={18} aria-hidden="true"/> Delivered</div>
    </div>
    <div className="w-full max-w-sm"><DeliveryProgressSteps status="delivered"/></div>
   </main>
   <footer className="pb-[max(1rem,env(safe-area-inset-bottom))]">
    <motion.button type="button" autoFocus whileTap={reduced?undefined:{scale:.97}} onClick={onDone} className="w-full min-h-14 rounded-2xl bg-rider-action text-rider-action-ink font-bold flex items-center justify-center gap-2">Done <ArrowRight size={20} aria-hidden="true"/></motion.button>
    <p className="text-xs text-rider-secondary text-center mt-3">Saved in your delivery history.</p>
   </footer>
  </div>
 </dialog>;
}
