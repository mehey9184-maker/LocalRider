import { WifiOff, CheckCircle, Circle, Clock } from 'lucide-react';
import { cn } from '../lib/utils';
import { RIDER_STATE_COPY, type RiderConsoleState } from '../utils/riderConsolePolicy';

export function RiderStateStrip({state, compact=false}: {state:RiderConsoleState; compact?:boolean}) {
  const copy=RIDER_STATE_COPY[state];
  const Icon=state==='disconnected'?WifiOff:state==='online'?CheckCircle:state==='offline'?Circle:Clock;
  return <div role="status" aria-live="polite" data-rider-state={state} className={cn(
    'flex items-center gap-2 min-w-0 rounded-xl px-3 py-2 border transition-colors duration-300',
    copy.tone==='red'?'border-red-500/35 bg-red-950/45 text-red-200':copy.tone==='green'?'border-emerald-500/30 bg-emerald-950/35 text-emerald-200':'border-amber-500/30 bg-amber-950/35 text-amber-200',
    compact?'py-1.5':'')}>
    <Icon size={compact?14:18} aria-hidden="true" className="shrink-0"/>
    <div className="min-w-0"><p className="text-sm font-semibold leading-tight">{copy.title}</p>{!compact&&<p className="text-xs font-medium mt-0.5 text-zinc-200">{copy.detail}</p>}</div>
  </div>;
}
