import {useMemo,useState} from 'react';
import {Download, Search, RefreshCw} from 'lucide-react';
import type {DeliveryOrder,ShopConnection} from '../types';
import {feeLabel,merchantNameForOrder,riderFeeCsv,riderFeeSummary,riderOrderReference} from '../utils/riderOperations';
import {StatusBadge} from './StatusBadge';
type Props={history:DeliveryOrder[];connections:ShopConnection[];readState:'idle'|'loading'|'ready'|'unavailable';onRefresh:()=>Promise<void>;now:number};
export function RiderHistory({history,connections,readState,onRefresh,now}:Props){
 const [period,setPeriod]=useState<'7d'|'30d'|'all'>('7d');
 const [query,setQuery]=useState('');
 const rows=useMemo(()=>history.filter(o=>o.delivery_status==='delivered'&&(period==='all'||(Number.isFinite(Date.parse(o.updated_at))&&Date.parse(o.updated_at)<=now&&now-Date.parse(o.updated_at)<=Number(period.slice(0,-1))*86400000))).map(o=>({...o,restaurant_name:merchantNameForOrder(o,connections)})),[history,connections,period,now]);
 const total=riderFeeSummary(rows), filtered=rows.filter(o=>(o.restaurant_name+' '+riderOrderReference(o.id)+' '+o.id).toLowerCase().includes(query.toLowerCase().trim()));
 const exportLedger=()=>{const url=URL.createObjectURL(new Blob([riderFeeCsv(rows)],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download='localeats-recorded-delivery-fees.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);};
 return <section className="max-w-2xl mx-auto space-y-3 pb-4" aria-label="Delivery history">
  <div className="flex justify-between gap-3 items-center"><div><h2 className="font-bold text-lg">Delivery history</h2><p className="text-xs text-rider-secondary">Confirmed completed deliveries</p></div><button type="button" onClick={()=>void onRefresh()} className="min-h-11 rounded-full border border-rider-outline px-3 inline-flex items-center gap-2 text-xs font-semibold"><RefreshCw size={18}/>Refresh</button></div>
  <div className="grid grid-cols-3 gap-1 rounded-full border border-rider-outline bg-rider-raised p-1">{(['7d','30d','all'] as const).map(p=><button key={p} type="button" aria-pressed={period===p} onClick={()=>setPeriod(p)} className={'min-h-11 rounded-full text-xs font-semibold '+(period===p?'bg-rider-warning-bg text-rider-warning':'text-rider-secondary')}>{p==='7d'?'Last 7 days':p==='30d'?'Last 30 days':'All'}</button>)}</div>
  {readState!=='ready'&&<p role="status" className="rounded-xl p-3 bg-rider-warning-bg text-rider-warning text-xs">{readState==='unavailable'?'History could not be refreshed. Last confirmed records may be incomplete.':'Checking history…'}</p>}
  <div className="rounded-2xl bg-rider-surface border border-rider-outline p-4">
   <p className="text-xs text-rider-secondary">Recorded delivery fees</p>
   <p className="mt-1 text-3xl font-bold text-rider-action tabular-nums">{readState!=='ready'&&!rows.length?'Unavailable':feeLabel(total.knownFees)}</p>
   <p className="mt-1 text-sm text-rider-content">{total.completed} completed{total.missingFees? ` · ${total.missingFees} fee unavailable`:''}</p>
   <p className="mt-2 text-xs text-rider-secondary">Fees are not a statement of earnings paid. Payouts and adjustments need separate confirmation.</p>
   {readState==='ready'&&rows.length>0&&<button type="button" onClick={exportLedger} className="min-h-11 mt-2 inline-flex items-center gap-2 text-rider-warning text-sm font-semibold"><Download size={18}/>Export recorded fees</button>}
  </div>
  <label className="min-h-11 flex items-center gap-2 px-3 rounded-xl bg-rider-raised border border-rider-outline"><Search size={20} aria-hidden="true"/><input className="w-full bg-transparent text-sm text-rider-content outline-none min-h-11" placeholder="Search merchant or reference" aria-label="Search delivery history" value={query} onChange={e=>setQuery(e.target.value)}/></label>
  {filtered.map(o=><article key={o.id} className="rounded-2xl p-3 bg-rider-surface border border-rider-outline flex justify-between items-start gap-3">
   <div className="min-w-0"><h3 className="font-semibold text-sm break-words">{o.restaurant_name}</h3><p className="text-xs text-rider-secondary mt-1">{riderOrderReference(o.id)} · {Number.isFinite(Date.parse(o.updated_at))?new Date(o.updated_at).toLocaleDateString('en-ZA'):'Date unavailable'}</p><div className="mt-2"><StatusBadge status={o.delivery_status}/></div></div>
   <div className="text-right shrink-0"><p className="text-xs text-rider-secondary">Recorded fee</p><p className="font-semibold text-rider-content tabular-nums">{feeLabel(o.delivery_fee)}</p></div>
  </article>)}
  {!filtered.length&&readState==='ready'&&<p className="p-4 rounded-xl bg-rider-surface text-rider-secondary text-sm">No matching completed deliveries.</p>}
 </section>;
}
