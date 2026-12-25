import React,{useEffect,useRef,useState} from 'react';
import {Lock,MessageCircle,Send,X} from 'lucide-react';
import {orderChatProvider,type ChatRole,type OrderChatMessage} from '../services/orderChatProvider';
import type {DeliveryOrder} from '../types';

interface OrderChatModalProps {
 order:DeliveryOrder;
 isOpen:boolean;
 onClose:()=>void;
 currentUserRole?:'rider'|'customer'|'merchant';
 currentUserId?:string;
 currentUserName?:string;
 currentRiderId?:string;
 currentRiderName?:string;
 isHighContrastMode?:boolean;
}
const roles:Record<ChatRole,string>={rider:'Rider',customer:'Customer',merchant:'Shop owner'};
const rehearsal=orderChatProvider.mode==='rehearsal';

export const OrderChatModal:React.FC<OrderChatModalProps>=({order,isOpen,onClose})=>{
 const modal=useRef<HTMLDialogElement>(null);
 const generation=useRef(0);
 const sending=useRef(false);
 const [role,setRole]=useState<ChatRole>('rider');
 const [messages,setMessages]=useState<OrderChatMessage[]>([]);
 const [draft,setDraft]=useState('');
 const [state,setState]=useState<'loading'|'ready'|'error'>('loading');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const list=useRef<HTMLDivElement>(null);

 useEffect(()=>{
  if(!isOpen)return;
  const node=modal.current;if(!node)return;
  const ticket=++generation.current;
  node.showModal();
  if(rehearsal){
   void orderChatProvider.read(order.id).then(rows=>{
    if(ticket===generation.current){setMessages(rows);setState('ready');}
   },()=>{if(ticket===generation.current)setState('error');});
  }
  return()=>{generation.current++;sending.current=false;if(node.open)node.close();};
 },[isOpen,order.id]);
 useEffect(()=>{if(list.current)list.current.scrollTop=list.current.scrollHeight;},[messages]);
 const close=()=>{setMessages([]);setDraft('');setRole('rider');setState('loading');setBusy(false);setError('');onClose();};
 const send=async(event:React.FormEvent)=>{
  event.preventDefault();
  const text=draft.trim();
  if(!rehearsal||state!=='ready'||sending.current||!text||text.length>500)return;
  const ticket=generation.current;
  sending.current=true;setBusy(true);setError('');
  try{
   const confirmed=await orderChatProvider.send(order.id,text,role);
   if(ticket===generation.current){setMessages(confirmed);setDraft('');}
  }catch{if(ticket===generation.current)setError('Message not sent. Try again when the conversation is available.');}
  finally{if(ticket===generation.current){sending.current=false;setBusy(false);}}
 };
 return <dialog ref={modal} aria-labelledby="rider-chat-title" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===modal.current)close();}} className="pointer-events-auto m-auto p-0 w-[min(96vw,460px)] max-h-[90dvh] rounded-3xl bg-rider-surface border border-rider-outline text-rider-content backdrop:bg-black/80 overflow-hidden">
  {isOpen&&<div className="flex flex-col h-[min(80dvh,650px)]">
   <header className="p-4 border-b border-rider-outline flex items-center gap-3">
    <div className="size-11 rounded-full bg-rider-warning-bg text-rider-action flex items-center justify-center shrink-0"><MessageCircle size={23} aria-hidden="true"/></div>
    <div className="min-w-0 flex-1"><h3 id="rider-chat-title" className="font-bold text-base">Order chat</h3><p className="text-xs text-rider-secondary">#{order.id.slice(-4).toUpperCase()} · Rider, customer & shop</p></div>
    <button type="button" aria-label="Close order chat" onClick={close} className="min-h-11 min-w-11 rounded-full border border-rider-outline flex items-center justify-center"><X size={19}/></button>
   </header>
   {rehearsal?<><div className="px-4 py-3 bg-rider-warning-bg border-b border-rider-outline">
    <p className="text-xs font-semibold text-rider-warning">Isolated demo · no real messages sent</p>
    <p className="text-[11px] mt-1 text-rider-secondary">One group. All three can read and reply.</p>
    <div className="mt-2 flex rounded-full border border-rider-outline p-1 gap-1 bg-rider-surface" role="group" aria-label="Preview participant">
     {(Object.keys(roles) as ChatRole[]).map(r=><button key={r} type="button" disabled={busy} aria-pressed={role===r} onClick={()=>setRole(r)} className={'min-h-11 flex-1 rounded-full text-xs px-2 font-semibold '+(role===r?'bg-rider-action text-rider-action-ink':'text-rider-secondary')}>{roles[r]}</button>)}
    </div>
   </div>
   <div ref={list} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3" aria-label="Conversation messages" aria-live="polite">
    {state==='loading'?<p className="text-sm text-rider-secondary">Loading messages…</p>:state==='error'?<p className="text-sm text-rider-secondary">Conversation unavailable. Close and reopen chat to try again.</p>:messages.length===0?<div className="text-center pt-6"><MessageCircle size={36} className="mx-auto text-rider-muted mb-2"/><p className="font-semibold">Start the conversation</p><p className="text-xs text-rider-secondary mt-1">Use this chat for pickup and delivery details.</p></div>:messages.map(m=><article key={m.id} data-message-side={m.role===role?'right':'left'} className={'flex flex-col gap-1 '+(m.role===role?'items-end':'items-start')}><div className={'flex flex-wrap items-center gap-x-1.5 gap-y-1 max-w-[88%] '+(m.role===role?'justify-end':'justify-start')}><span data-chat-role={m.role} className={'rounded-full px-2 py-0.5 text-[10px] font-bold leading-tight '+(m.role==='rider'?'bg-rider-warning-bg text-rider-warning':m.role==='merchant'?'bg-rider-info-bg text-rider-info':'bg-rider-positive/15 text-rider-positive')}>{roles[m.role]}</span><span className="text-[11px] font-semibold text-rider-content break-words">{m.displayName}</span><time dateTime={m.createdAt} className="text-[10px] text-rider-secondary">{new Date(m.createdAt).toLocaleTimeString('en-ZA',{hour:'2-digit',minute:'2-digit'})}</time></div><p className={'max-w-[88%] px-3 py-2.5 rounded-2xl text-sm whitespace-pre-wrap break-words '+(m.role===role?'bg-rider-action text-rider-action-ink rounded-br-md':'bg-rider-raised border border-rider-outline rounded-bl-md')}>{m.text}</p></article>)}
   </div>
   <form onSubmit={send} className="p-3 border-t border-rider-outline bg-rider-surface">
    {error&&<p id="chat-send-error" role="alert" className="mb-2 text-xs text-rider-negative">{error}</p>}
    <div className="flex items-center gap-2"><input value={draft} onChange={e=>setDraft(e.target.value)} maxLength={500} aria-label="Message" aria-describedby={error?'chat-send-error':undefined} placeholder="Write a message" disabled={state!=='ready'||busy} className="min-h-11 min-w-0 flex-1 rounded-full px-4 bg-rider-raised border border-rider-outline text-sm"/><button type="submit" aria-label="Send message" disabled={state!=='ready'||busy||!draft.trim()} className="size-11 rounded-full bg-rider-action text-rider-action-ink flex items-center justify-center disabled:opacity-50"><Send size={19}/></button></div>
   </form></>:<div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3"><Lock size={33} className="text-rider-action"/><h4 className="text-lg font-semibold">Chat is temporarily unavailable</h4><p className="text-sm text-rider-secondary max-w-xs">Private rider, customer and shop-owner messaging requires the verified order-chat service. No messages can be sent or loaded here yet.</p><button type="button" onClick={close} className="min-h-11 px-5 rounded-full bg-rider-action text-rider-action-ink font-semibold">Back to order</button></div>}
  </div>}
 </dialog>;
};
