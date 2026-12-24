import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Dashboard } from '../src/components/Dashboard';
import {AppMapBackground as DemoMap} from './rider-rehearsal/map';
import { ProfileOnboarding } from '../src/components/ProfileOnboarding';
import { OrderCardSkeleton } from '../src/components/ShimmerSkeleton';
import { StatusBadge } from '../src/components/StatusBadge';
import type { DeliveryOrder, RiderProfile, RiderVerificationStatus, DeliveryStatus } from '../src/types';
import '../src/index.css';

// The fixture is deliberately incapable of accessing real location or opening share destinations.
Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
  getCurrentPosition: (_success: PositionCallback, fail?: PositionErrorCallback) => fail?.({ code: 1, message: 'Location disabled in the rehearsal', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }),
} });
Object.defineProperty(navigator, 'share', { configurable: true, value: async () => { throw new DOMException('Sharing disabled in the rehearsal', 'AbortError'); } });
window.open = () => null;

const history: DeliveryOrder[] = [{
  id: 'sample-1', product_name: 'Sample meal', total_price: 60, delivery_fee: 22.5, customer_name: 'Example customer',
  phone: '', address: 'Example address', city: 'Example town', restaurant_name: 'Example restaurant with a long name for the phone layout',
  delivery_status: 'delivered', status: 'completed', order_type: 'delivery', shop_id: 'sample-shop', distance_km: 2,
  created_at: '2026-12-24T09:00:00+02:00', updated_at: '2026-12-24T09:30:00+02:00',
}];
const fixtureProfile: RiderProfile = {
  id: 'fictional-rider', name: 'Example rider', verification_status: 'approved', is_online: false,
  status: 'offline', vehicle_type: 'Road', total_deliveries: 1, active_points: 50
};
const states: RiderVerificationStatus[] = ['approved', 'pending', 'rejected', 'suspended'];
const statuses: DeliveryStatus[] = ['finding_rider','rider_assigned','picked_up','delivering','delivered','cancelled','none'];

function Fixture() {
  const [verification, setVerification] = useState<RiderVerificationStatus>('approved');
  const [online, setOnline] = useState(false);
  const [guide, setGuide] = useState<'onboarding' | 'helphub' | null>(null);
  const [display, setDisplay] = useState<'dashboard' | 'history' | 'loading'>('dashboard');
  const profile: RiderProfile = { ...fixtureProfile, verification_status: verification, is_online: online, status: online ? 'online' : 'offline' };
  return <>
    <header className="mx-auto max-w-5xl p-3 sm:p-4.5 bg-zinc-900 border-b border-zinc-800 space-y-3">
      <h1 className="font-bold text-base text-white">LocalRider · interface rehearsal</h1>
      <p className="text-sm text-amber-300">Fictional data and simulated local actions only. No real delivery, sharing, account or payment.</p>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="verification-fixture" className="text-sm font-semibold">Verification</label>
        <select id="verification-fixture" value={verification} onChange={e=>{setVerification(e.target.value as RiderVerificationStatus);setOnline(false);}} className="min-h-11 bg-zinc-800 border border-zinc-700 rounded-xl px-3 text-sm">
          {states.map(s=><option key={s}>{s}</option>)}
        </select>
        <button className="min-h-11 px-3 rounded-xl bg-zinc-800 font-semibold text-sm" onClick={()=>{setGuide('onboarding');}}>Guide</button>
        <button className="min-h-11 px-3 rounded-xl bg-zinc-800 font-semibold text-sm" onClick={()=>{setGuide('helphub');}}>Help</button>
        <button className="min-h-11 px-3 rounded-xl bg-zinc-800 font-semibold text-sm" onClick={()=>setDisplay('loading')}>Loading</button>
        <button className="min-h-11 px-3 rounded-xl bg-zinc-800 font-semibold text-sm" onClick={()=>setDisplay('dashboard')}>Dashboard</button>
      </div>
    </header>
    {display==='dashboard' ? <Dashboard profile={profile} map={online?<DemoMap/>:null} todayEarnings={22.5} totalDeliveries={1} history={history} connectionCount={0} onToggleOnline={()=>{if(verification==='approved'||online)setOnline(v=>!v);}} setView={()=>setDisplay('history')} cashOnHand={40}/> : display==='history' ? <section className="max-w-5xl mx-auto p-4 space-y-4" aria-label="Fictional history"><h2 className="text-lg font-bold">History</h2><p>Example delivery · R22.50 delivery fee</p><div className="flex flex-wrap gap-2">{statuses.map(status=><StatusBadge key={status} status={status}/>)}</div></section> : <div className="max-w-lg p-4 mx-auto"><p role="status" className="mb-4 text-sm font-semibold">Loading example delivery…</p><OrderCardSkeleton/><div className="mt-3"><OrderCardSkeleton isHighContrastMode/></div></div>}
    {guide && <ProfileOnboarding mode={guide} onComplete={()=>setGuide(null)}/>}
  </>;
}

createRoot(document.getElementById('root')!).render(<Fixture/>);
