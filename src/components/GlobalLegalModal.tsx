import {useEffect,useRef,useState} from 'react';
import {X,ShieldCheck,ArrowUpRight} from 'lucide-react';
import {RIDER_LEGAL_DRAFT_VERSION,riderLegalTerms,riderPrivacyNotice,riderLegalSources} from '../legal/riderLegalNotice';
import {riderLegalRehearsal} from '../services/riderLegalRelease';

export function GlobalLegalModal({onClose}:{onClose:()=>void}){
 const [tab,setTab]=useState<'terms'|'privacy'|'sources'>('terms');
 const dialog=useRef<HTMLDialogElement>(null);
 const scroll=useRef<HTMLDivElement>(null);
 useEffect(()=>{const el=dialog.current;if(!el)return;el.showModal();return()=>{if(el.open)el.close();};},[]);
 const select=(next:typeof tab)=>{setTab(next);if(scroll.current)scroll.current.scrollTop=0;};
 return <dialog ref={dialog} aria-labelledby="rider-legal-title" onCancel={e=>{e.preventDefault();onClose();}} className="m-auto w-[min(96vw,640px)] max-h-[92dvh] rounded-3xl p-0 border border-rider-outline bg-rider-surface text-rider-content backdrop:bg-black/75 overflow-hidden">
  <div className="flex flex-col max-h-[90dvh]">
   <header className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-rider-outline">
    <div className="min-w-0"><div className="flex items-center gap-2 text-xs font-semibold text-rider-action"><ShieldCheck size={18} aria-hidden="true"/>LocalRider</div><h2 id="rider-legal-title" className="text-xl font-bold mt-1">About, terms & privacy</h2><p className="text-xs text-rider-secondary mt-1">{RIDER_LEGAL_DRAFT_VERSION}</p></div>
    <button type="button" autoFocus aria-label="Close terms and privacy" onClick={onClose} className="min-h-11 min-w-11 rounded-full bg-rider-raised flex items-center justify-center"><X size={22} aria-hidden="true"/></button>
   </header>
   <div className="px-4 pt-3 sm:px-5 space-y-3">
    <p role="note" className="rounded-xl bg-rider-warning-bg text-rider-warning border border-rider-action/30 px-3 py-2.5 text-xs leading-relaxed"><strong>Pre-launch draft.</strong> These rules explain the planned service. Live rider deliveries are not open. {riderLegalRehearsal?'Use fictional details only in this isolated demo.':'New rider registrations are not open until the legal details are verified.'}</p>
    <div role="group" aria-label="Legal information sections" className="grid grid-cols-3 gap-1 rounded-xl bg-rider-raised p-1">
     {(['terms','privacy','sources'] as const).map(item=><button key={item} type="button" aria-pressed={tab===item} onClick={()=>select(item)} className={'min-h-11 rounded-lg text-sm font-semibold '+(tab===item?'bg-rider-action text-rider-action-ink':'text-rider-secondary')}>{item==='terms'?'Terms':item==='privacy'?'Privacy':'SA laws'}</button>)}
    </div>
   </div>
   <div ref={scroll} tabIndex={0} role="region" aria-label={tab==='terms'?'Rider terms draft':tab==='privacy'?'Privacy notice draft':'South African legal sources'} className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
    {tab==='terms'?<><h3 className="text-lg font-bold">Draft terms for the planned rider service</h3>{riderLegalTerms.map(section=><section key={section.title} className="space-y-1.5"><h4 className="font-bold text-sm">{section.title}</h4><p className="text-sm leading-relaxed text-rider-secondary">{section.body}</p></section>)}</>:tab==='privacy'?<><h3 className="text-lg font-bold">Draft privacy notice</h3>{riderPrivacyNotice.map(section=><section key={section.title} className="space-y-1.5"><h4 className="font-bold text-sm">{section.title}</h4><p className="text-sm leading-relaxed text-rider-secondary">{section.body}</p></section>)}</>:<><h3 className="text-lg font-bold">South African rules</h3><p className="text-sm text-rider-secondary">These are official starting points. Local requirements, labour classification and the final agreement must be reviewed before the service starts.</p>{riderLegalSources.map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="min-h-11 flex justify-between items-center gap-2 text-sm font-semibold text-rider-action border-b border-rider-outline pb-2 break-words">{source.label}<ArrowUpRight size={18} className="shrink-0" aria-hidden="true"/></a>)}</>}
   </div>
   <footer className="p-4 border-t border-rider-outline"><button type="button" onClick={onClose} className="min-h-12 w-full rounded-xl bg-rider-action text-rider-action-ink font-bold">Close</button><p className="mt-2 text-xs text-center text-rider-secondary">Reading this draft does not record acceptance of a contract.</p></footer>
  </div>
 </dialog>;
}
export function RiderLegalLink(){
 const [open,setOpen]=useState(false);
 return <><button type="button" onClick={()=>setOpen(true)} className="min-h-11 w-full text-sm font-semibold text-rider-action underline underline-offset-4">About · Terms & privacy</button>{open&&<GlobalLegalModal onClose={()=>setOpen(false)}/>}</>;
}
