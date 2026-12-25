import React, { useState } from 'react';
import { ArrowRight, ChevronDown, MapPin, Power, ShieldCheck, ClipboardList, BarChart3, WifiOff } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { SOSButton } from './SOSButton';
import { AnimatedCounter } from './AnimatedCounter';
import { RiderProfile, DeliveryOrder, AppView, WeatherData } from '../types';
import { cn } from '../lib/utils';
import { canToggleRiderAvailability, getRiderVerificationView } from '../utils/riderVerification';
import { getRiderConsoleState, RIDER_STATE_COPY, type RiderConsoleState } from '../utils/riderConsolePolicy';
import { RiderStateStrip } from './RiderStateStrip';
import courierPhoto from '../assets/rider-home-courier.webp';

interface DashboardProps {
  profile:RiderProfile;
  todayEarnings:number|null;
  totalDeliveries?:number;
  history:DeliveryOrder[];
  onToggleOnline:()=>void;
  setView:(view:AppView)=>void;
  connectionCount:number;
  isListening?:boolean;
  onStartListening?:()=>void;
  weather?:WeatherData|null;
  setWeather?:React.Dispatch<React.SetStateAction<WeatherData|null>>;
  cashOnHand?:number;
  setCashOnHand?:React.Dispatch<React.SetStateAction<number>>;
  availability?:RiderConsoleState;
  map?:React.ReactNode;
  workingArea?:string;
  onRefreshAvailability?:()=>void;
  refreshing?:boolean;
  activeCount?:number;
  availableCount?:number;
  offerReadState?:'idle'|'loading'|'ready'|'unavailable';
}

export const Dashboard=React.memo(({profile,todayEarnings,totalDeliveries,history,onToggleOnline,setView,cashOnHand,
  availability,map,workingArea,onRefreshAvailability,refreshing=false,activeCount=0,availableCount=0,offerReadState='ready'}:DashboardProps)=>{
  const state=availability??getRiderConsoleState({networkConnected:true,profileConfirmed:true,verification:profile.verification_status,isOnline:profile.is_online,updating:false});
  const [isStatsVisible,setIsStatsVisible]=useState(false);
  const blocked=state==='disconnected'||state==='checking'||state==='updating';
  const color=RIDER_STATE_COPY[state].tone;
  return <MotionConfig reducedMotion="user">
    <div className="w-full max-w-2xl mx-auto pt-4 pb-6 space-y-3" aria-label="Rider home">
      <div className="flex items-end justify-between gap-3 px-1">
        <div className="min-w-0"><p className="text-xs font-medium text-rider-secondary truncate">{workingArea||'Your working area'}</p><h1 className="text-2xl font-bold tracking-tight text-white truncate">Home</h1></div>
        {profile.verification_status==='approved'&&<span className="shrink-0 inline-flex items-center gap-1.5 text-xs text-rider-secondary"><ShieldCheck size={15} className="text-rider-positive" aria-hidden="true"/>Verified</span>}
      </div>
      <section aria-label="Availability and map" data-tone={color} className="rider-status-frame rounded-3xl overflow-hidden border bg-rider-surface transition-colors duration-300">
        <div className={cn("relative overflow-hidden bg-rider-raised",state==='offline'?"h-[190px] sm:h-[220px]":"h-[260px] sm:h-[330px]")} data-map-state={map&&state==='online'?'device-map':'placeholder'}>
          {map&&state==='online'?map:state==='offline'?<div className="absolute inset-0 isolate" data-home-photo>
            <img src={courierPhoto} alt="" aria-hidden="true" decoding="async" className="rider-home-photo absolute inset-y-0 right-0 h-full w-[53%] sm:w-[50%] object-cover object-[50%_47%]"/>
            <div className="absolute inset-0 bg-gradient-to-r from-rider-surface from-[40%] via-rider-surface/45 via-[56%] to-transparent"/>
            <div className="relative h-full flex flex-col justify-center items-start pl-4 sm:pl-6 pr-[48%] gap-2">
              <p className="text-xs font-semibold text-rider-warning">LOCAL FOOD DELIVERY</p>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight text-rider-content">Ready when you are.</h2>
              <p className="text-xs sm:text-sm font-medium text-rider-secondary leading-5">Map paused. Go online when ready.</p>
            </div>
            <span className="absolute bottom-1.5 right-1.5 bg-black/70 px-1.5 py-1 rounded text-[10px] text-white">Illustrative photo</span>
          </div>:<div className="absolute inset-0 flex flex-col justify-center items-center px-8 text-center overflow-hidden">
            <div aria-hidden="true" className="absolute inset-0 opacity-[0.08]" style={{backgroundImage:'linear-gradient(90deg, #a1a1aa 1px, transparent 1px), linear-gradient(#a1a1aa 1px, transparent 1px)',backgroundSize:'36px 36px',transform:'rotate(-12deg) scale(1.3)'}}/>
            <div data-tone={color} className="rider-state-strip relative mb-3 rounded-full p-3 border">{state==='disconnected'?<WifiOff size={26} strokeWidth={1.9} aria-hidden="true"/>:<MapPin size={26} strokeWidth={1.9} aria-hidden="true"/>}</div>
            <h2 className="relative font-semibold text-zinc-100 text-base">{state==='online'?'Location unavailable':'Map paused'}</h2>
            <p className="relative text-sm leading-5 text-rider-secondary mt-1 max-w-xs">{state==='online'?'Enable device location to view nearby streets. No position is guessed.':state==='disconnected'?'Reconnect to resume the live map.':'Go online to view your working area.'}</p>
          </div>}
        </div>
        <div className="p-3 sm:p-4 space-y-3">
          <RiderStateStrip state={state}/>
          {state==='approval'&&<p className="text-sm leading-5 text-rider-secondary">{getRiderVerificationView(profile.verification_status).message}</p>}
          {state==='online'&&<p className="text-xs text-rider-secondary">Delivery offers depend on the service being enabled.</p>}
          <button id="dash-online-btn" type="button" disabled={!canToggleRiderAvailability(profile.verification_status,profile.is_online)||blocked} onClick={onToggleOnline}
            className={cn('w-full min-h-13 rounded-full px-5 flex items-center justify-center gap-2 font-bold text-base transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed',
              profile.is_online?'bg-rider-hover border border-rider-control-border text-white hover:bg-zinc-700':'bg-rider-action text-rider-action-ink hover:bg-rider-action-hover')}>
            <Power size={22} strokeWidth={1.9} aria-hidden="true"/>{state==='updating'?'Updating…':profile.is_online?'Go offline':'Go online'}
          </button>
          {(state==='checking'||state==='approval')&&onRefreshAvailability&&<button type="button" onClick={onRefreshAvailability} disabled={refreshing} className="text-sm font-semibold text-amber-300 min-h-11 w-full">{refreshing?"Refreshing…":"Refresh status"}</button>}
        </div>
      </section>
      <button type="button" onClick={()=>setView(activeCount>0?'move':'feed')} className="flex min-h-14 items-center justify-between w-full rounded-2xl border border-rider-outline bg-rider-raised px-4 text-left transition-colors hover:bg-rider-hover">
        <div className="flex min-w-0 items-center gap-3"><ClipboardList size={22} strokeWidth={1.9} className="shrink-0 text-rider-secondary" aria-hidden="true"/><div><p className="font-semibold text-rider-content">{activeCount>0?'Active delivery':'Orders'}</p><p className="text-xs text-rider-secondary">{activeCount>0?`${activeCount} active · continue your delivery`:state==='online'?(offerReadState==='ready'?`${availableCount} available`:offerReadState==='unavailable'?'Offers unavailable':'Checking offers…'):'Review orders and history'}</p></div></div><ArrowRight size={20} strokeWidth={1.9} className="text-rider-secondary" aria-hidden="true"/>
      </button>
      <section className="rounded-2xl border border-rider-outline bg-rider-raised/50">
        <button id="toggle-stats-btn" type="button" aria-expanded={isStatsVisible} aria-controls="dash-stats-panel" onClick={()=>setIsStatsVisible(v=>!v)} className="min-h-12 w-full flex justify-between items-center px-4 text-sm font-semibold text-zinc-200"><span className="inline-flex items-center gap-3"><BarChart3 size={20} strokeWidth={1.9} aria-hidden="true"/>Your activity</span><ChevronDown size={20} strokeWidth={1.9} className={cn('transition-transform',isStatsVisible&&'rotate-180')} aria-hidden="true"/></button>
        <div id="dash-stats-panel" hidden={!isStatsVisible} className="px-4 pb-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 border-t border-rider-outline pt-3">
            <div><p className="text-xs text-rider-secondary">Recorded delivery fees</p><p className="text-lg font-semibold text-white">{todayEarnings===null?'Unavailable':<AnimatedCounter value={todayEarnings} isCurrency/>}</p><p className="text-xs text-rider-secondary">Not a payout confirmation</p></div>
            <div><p className="text-xs text-rider-secondary">Completed deliveries</p><p className="text-lg font-semibold text-white">{totalDeliveries!=null?totalDeliveries:'Unavailable'}</p></div>
          </div>
          {!!cashOnHand&&cashOnHand>0&&<p className="text-xs text-rider-secondary">Cash held: R{cashOnHand.toFixed(2)}. Recorded locally. Cash deposits must be confirmed separately.</p>}
          <p className="text-xs text-rider-secondary">Route history is not stored on this device. {history.length>0?'View confirmed orders in History.':''}</p>
          <button type="button" onClick={()=>setView('log')} className="min-h-11 font-semibold text-sm text-amber-300 flex items-center gap-2">View history <ArrowRight size={15}/></button>
        </div>
      </section>
      <SOSButton riderName={profile.name}/>
    </div>
  </MotionConfig>;
});
Dashboard.displayName='Dashboard';
