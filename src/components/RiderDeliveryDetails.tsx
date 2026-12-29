import {useState} from 'react';
import {ClipboardCheck, MapPin, HelpCircle, ChevronDown, ShieldAlert} from 'lucide-react';
import type {DeliveryOrder} from '../types';
import {riderOrderReference} from '../utils/riderOperations';
import {formatOrderItem} from '../lib/appUtils';
const issues=[
 {id:'delay',label:'Shop is taking longer',guidance:'Ask the merchant for the expected ready time. Do not confirm pickup before receiving the food.'},
 {id:'missing',label:'Item or drink missing',guidance:'Ask the merchant to check the order reference and missing item before leaving.'},
 {id:'address',label:'Cannot find the customer',guidance:'Check the delivery notes and request help. Do not mark the delivery complete without the required proof.'},
 {id:'pin',label:'PIN does not work',guidance:'Check the PIN with the customer or use their valid LocalEats QR. Do not bypass delivery proof.'},
 {id:'safety',label:'Location feels unsafe',guidance:'Move to a safe place first. If you are in immediate danger, call local emergency services.'},
] as const;
export function RiderDeliveryDetails({order,pickedUp}:{key?:string;order:DeliveryOrder;pickedUp:boolean}){
 const [help,setHelp]=useState(false);const [issue,setIssue]=useState<(typeof issues)[number]['id']|null>(null);
 const rawItems=Array.isArray(order.items)?order.items:[];const items=rawItems.map(formatOrderItem).filter(Boolean);
 const notes=typeof order.notes==='string'?order.notes.trim():'';
 return <section className="space-y-3 text-left" aria-label="Pickup and delivery details">
 <div className="rounded-2xl bg-rider-raised border border-rider-outline p-3">
  <p className="text-xs text-rider-secondary">Order reference</p><p className="text-xl font-bold tabular-nums text-rider-content">{(import.meta.env.MODE==='localride'?order.reference:undefined)??riderOrderReference(order.id)}</p>
  {!pickedUp&&<><p className="flex items-center gap-2 text-sm text-rider-content font-semibold mt-3"><ClipboardCheck size={18} aria-hidden="true"/>Pickup checklist</p><ul className="mt-2 space-y-1.5 text-sm text-rider-content">{(items.length?items.slice(0,12):order.product_name?[formatOrderItem(order.product_name)]:[]).map((name,i)=><li className="break-words" key={i}>• {name}</li>)}</ul>{items.length>12&&<details className="text-xs text-rider-secondary mt-2"><summary className="min-h-11 cursor-pointer flex items-center gap-2">More items <ChevronDown size={16}/></summary><ul className="space-y-1">{items.slice(12,40).map((name,i)=><li key={i} className="break-words">• {name}</li>)}</ul></details>}<p className="mt-2 text-xs text-rider-secondary">Match the reference and check items and drinks with the merchant.</p></>}
  {pickedUp&&<><p className="flex items-center gap-2 text-sm font-semibold mt-3"><MapPin size={18} aria-hidden="true"/>Delivery location</p><p className="text-sm mt-1 break-words">{[order.address,order.city].filter(Boolean).join(', ')||'Address not supplied'}</p></>}
  <p className="mt-3 text-xs font-semibold text-rider-secondary">Delivery notes</p>
  <p className="text-sm break-words whitespace-pre-line">{notes?notes.slice(0,1500):'No notes supplied.'}{notes.length>1500?' … (additional notes truncated)':''}</p>
 </div>
 <button type="button" aria-expanded={help} aria-controls="rider-delivery-help" onClick={()=>setHelp(v=>!v)} className="min-h-11 rounded-xl bg-rider-raised border border-rider-outline px-3 w-full flex items-center justify-between font-semibold text-sm"><span className="flex items-center gap-2"><HelpCircle size={20}/>Need help?</span><ChevronDown size={18}/></button>
 {help&&<div id="rider-delivery-help" className="p-3 bg-rider-surface border border-rider-outline rounded-xl space-y-2"><p className="text-xs text-rider-secondary">Choose a problem for guidance. Reports are not sent yet.</p>{issues.map(i=><button type="button" key={i.id} aria-pressed={issue===i.id} className={'min-h-11 rounded-lg w-full text-left px-3 text-sm font-semibold border '+(issue===i.id?'bg-rider-warning-bg text-rider-warning border-rider-warning/30':'bg-rider-raised border-rider-outline')} onClick={()=>setIssue(i.id)}>{i.label}</button>)}{issue&&<p role="status" className="text-sm text-rider-content p-2 rounded-lg bg-rider-info-bg flex gap-2"><ShieldAlert size={18} className="shrink-0"/>{issues.find(i=>i.id===issue)?.guidance}</p>}</div>}
 </section>;
}
