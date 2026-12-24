import { WifiOff, CheckCircle2, PowerOff, Clock, ShieldAlert } from 'lucide-react';
import { cn } from '../lib/utils';
import { RIDER_STATE_COPY, type RiderConsoleState } from '../utils/riderConsolePolicy';

export function RiderStateStrip({state, compact=false}: {state:RiderConsoleState; compact?:boolean}) {
  const copy=RIDER_STATE_COPY[state];
  const Icon=state==='disconnected'?WifiOff:state==='online'?CheckCircle2:state==='offline'?PowerOff:state==='approval'?ShieldAlert:Clock;
  return <div role="status" aria-live="polite" data-rider-state={state} data-tone={copy.tone} className={cn(
    'rider-state-strip flex items-center gap-2 min-w-0 rounded-xl px-3 py-2 border transition-colors duration-300',
    compact?'py-1.5':'')}>
    <Icon size={compact?16:20} strokeWidth={1.9} aria-hidden="true" className="shrink-0"/>
    <div className="min-w-0"><p className="text-sm font-semibold leading-tight">{copy.title}</p>{!compact&&<p className="text-xs font-medium mt-0.5 text-rider-content">{copy.detail}</p>}</div>
  </div>;
}
