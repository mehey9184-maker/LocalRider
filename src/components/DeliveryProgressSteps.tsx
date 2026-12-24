import {Bike,ShoppingBag,MapPin,CheckCircle2,Check} from 'lucide-react';
import {motion,useReducedMotion} from 'motion/react';
import type {DeliveryStatus} from '../types';
import {deliveryProgressStep} from '../utils/deliveryProgress';

const steps=[{label:'Accepted',Icon:Bike},{label:'Pickup',Icon:ShoppingBag},{label:'Drop-off',Icon:MapPin},{label:'Done',Icon:CheckCircle2}] as const;
export function DeliveryProgressSteps({status,stale=false}:{status:DeliveryStatus;stale?:boolean}){
 const current=deliveryProgressStep(status),reducedMotion=useReducedMotion();
 if(current===null)return null;
 return <section aria-label="Delivery Progress Steps" className="rounded-2xl bg-rider-raised border border-rider-outline p-3">
  <div className="flex items-center justify-between gap-2 mb-3">
   <h3 className="text-xs font-bold text-rider-content">Delivery Progress Steps</h3>
   <span className="text-[11px] font-semibold text-rider-secondary">{stale?'Last confirmed':current===3?'Complete':`Step ${current+1} of 4`}</span>
  </div>
  <div className="relative">
   <div className="absolute left-[12.5%] right-[12.5%] top-5 h-0.5 bg-rider-outline rounded-full" aria-hidden="true">
    <motion.div className="h-full rounded-full bg-rider-action" initial={false} animate={{width:`${current/3*100}%`}} transition={{duration:reducedMotion?0:0.45,ease:'easeInOut'}}/>
   </div>
   <ol className="grid grid-cols-4 relative gap-1 text-center" aria-label="Delivery timeline">
   {steps.map(({label,Icon},idx)=>{const done=idx<current||(current===3&&idx===3),active=idx===current&&current!==3;return <li key={label} aria-current={active?'step':undefined} data-delivery-step={idx} data-step-state={active?'current':done?'complete':'pending'} className="relative z-10 flex flex-col items-center gap-1 min-w-0">
    <div className={'size-10 rounded-full flex justify-center items-center border-2 relative '+(active?'bg-rider-action text-rider-action-ink border-rider-action ring-4 ring-rider-action/15':done?'bg-rider-warning-bg text-rider-action border-rider-action':'bg-rider-surface text-rider-muted border-rider-outline')}>
     <Icon size={18} strokeWidth={2.2} aria-hidden="true"/>
     {done&&<span className="absolute -right-1 -bottom-1 rounded-full bg-rider-positive text-black p-0.5"><Check size={10} strokeWidth={3} aria-hidden="true"/></span>}
    </div>
    <span className={'text-[11px] font-semibold leading-tight '+(active?'text-rider-action':done?'text-rider-content':'text-rider-secondary')}>{label}</span>
    <span className="sr-only">{active?'Current step':done?'Confirmed':'Not completed'}</span>
   </li>})}
  </ol></div>
  <p role="status" className="mt-2 text-xs font-semibold text-rider-secondary">{status==='rider_assigned'?'Next: collect from the shop':status==='picked_up'?'Food collected. Start delivery.':status==='delivering'?'Next: hand over to the customer':status==='delivered'?'Delivery confirmed':'Review and accept the offer'}</p>
 </section>;
}
