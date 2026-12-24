import * as React from 'react';
import { useState, useCallback } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { toast } from 'sonner';
import { 
  Power, 
  ShieldAlert, 
  ShieldCheck, 
  Download, 
  Eye, 
  EyeOff, 
  TrendingUp, 
  CheckCircle, 
  Rocket, 
  Clock, 
  ShoppingBag 
} from 'lucide-react';

import { BentoCard } from './BentoCard';
import { SOSButton } from './SOSButton';
import { AnimatedCounter } from './AnimatedCounter';
import { RiderProfile, DeliveryOrder, AppView, WeatherData } from '../types';
import { cn } from '../lib/utils';
import { detectRegion } from '../lib/geoContext';
import { canToggleRiderAvailability, getRiderVerificationView } from '../utils/riderVerification';

interface DashboardProps {
  profile: RiderProfile;
  todayEarnings: number;
  totalDeliveries: number;
  history: DeliveryOrder[];
  onToggleOnline: () => void;
  setView: (view: AppView) => void;
  connectionCount: number;
  isListening?: boolean;
  onStartListening?: () => void;
  weather?: WeatherData | null;
  setWeather?: React.Dispatch<React.SetStateAction<WeatherData | null>>;
  cashOnHand?: number;
  setCashOnHand?: React.Dispatch<React.SetStateAction<number>>;
}

export const Dashboard = React.memo(({ 
  profile, 
  todayEarnings, 
  totalDeliveries, 
  history, 
  onToggleOnline, 
  setView, 
  connectionCount,
  cashOnHand,
}: DashboardProps) => {
  const region = detectRegion(profile.current_latitude, profile.current_longitude);

  const getRank = (pts: number) => {
    if (pts >= 7500) return { title: 'GOLD', next: 10000, target: 10000, progress: 100, color: 'text-[#f59e0b]' };
    if (pts >= 2500) return { title: 'SILVER', next: 7500, target: 7500, progress: ((pts - 2500) / 5000) * 100, color: 'text-zinc-300' };
    return { title: 'BRONZE', next: 2500, target: 2500, progress: (pts / 2500) * 100, color: 'text-orange-700' };
  };

  const rank = getRank(profile.active_points || 0);

  const [isStatsVisible, setIsStatsVisible] = useState(true);

  const handleExportData = useCallback(() => {
    try {
      const timestamp = new Date().toISOString();
      const csvContent = `ID,Metric,Value,Standing
1,Today delivery fees,R ${Number(todayEarnings || 0).toFixed(2)},${rank.title}
2,Completed deliveries,${totalDeliveries} UNITS,${rank.title}
3,Active Points,${profile.active_points} EXP,${rank.title}
4,Export Timestamp,${timestamp},--
`;
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `localeats_stats_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('Activity report downloaded.');
    } catch {
      toast.error('Could not download your activity report.');
    }
  }, [todayEarnings, totalDeliveries, profile.active_points, rank.title]);

  return (
    <MotionConfig reducedMotion="user">
    <div className="px-3 xs:px-4 sm:px-6 py-4 xs:py-6 space-y-5 pb-28 xs:pb-32 sm:pb-36 max-w-5xl mx-auto w-full">
      <header className="flex flex-col gap-1 pt-1 opacity-90 transition-all">
        <span className="text-xs font-semibold text-[#f59e0b] mb-1">{region.id !== 'global' ? region.name : 'LocalEats'}</span>
        <h1 className="text-xl xs:text-2xl sm:text-3xl font-headline font-bold tracking-tight text-white leading-none whitespace-normal">
          Rider dashboard
        </h1>
      </header>

      <section className={cn(
        'rounded-2xl border p-4 sm:p-5',
        profile.verification_status === 'approved' ? 'border-emerald-500/40 bg-emerald-500/10' :
        profile.verification_status === 'pending' ? 'border-amber-500/40 bg-amber-500/10' :
        'border-red-500/40 bg-red-500/10'
      )} aria-label="Platform verification">
        <div className="flex items-center gap-3">
          <ShieldCheck aria-hidden="true" className={cn('h-6 w-6 shrink-0',
            profile.verification_status === 'approved' ? 'text-emerald-400' :
            profile.verification_status === 'pending' ? 'text-amber-400' : 'text-red-400')} />
          <div>
            <p className="text-xs font-semibold text-zinc-300">Platform verification</p>
            <h2 className="mt-0.5 text-lg font-black text-white">{getRiderVerificationView(profile.verification_status).title}</h2>
          </div>
        </div>
        <p className="mt-3 text-sm leading-6 text-zinc-200">{profile.verification_status === 'approved' ? 'Your account is approved. Delivery availability depends on the service being enabled.' : getRiderVerificationView(profile.verification_status).message}</p>
        <p className="mt-2 text-xs text-zinc-400">{connectionCount > 0 ? 'Preferred shop connected' : 'Preferred shop pairing is optional.'}</p>
      </section>

      {/* Power Toggle */}
      <div className="flex flex-col gap-2">
        <button 
          id="dash-online-btn"
          type="button"
          disabled={!canToggleRiderAvailability(profile.verification_status, profile.is_online)}
          onClick={() => {
            onToggleOnline();
            if (navigator.vibrate) navigator.vibrate([30, 20, 30]);
          }}
          className={cn(
            "w-full min-h-[76px] px-4 sm:px-6 py-3 rounded-[20px] flex items-center justify-start gap-3 transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-[#f59e0b]/40 disabled:cursor-not-allowed disabled:opacity-50",
            profile.is_online 
              ? "bg-[#0b130e] border border-emerald-500/30 hover:border-emerald-400/50 shadow-[0_8px_30px_rgba(34,197,94,0.04)]"
              : profile.verification_status === 'approved'
                ? "bg-[#f59e0b] border border-[#f59e0b] text-black hover:bg-[#ffb132] shadow-[0_8px_30px_rgba(245,158,11,0.18)]"
                : "bg-zinc-900 border border-zinc-800/80 text-zinc-400"
          )}
        >
          <div className={cn(
            "w-12 h-12 shrink-0 rounded-xl flex items-center justify-center transition-all duration-300",
            profile.is_online 
              ? "text-emerald-400 bg-emerald-500/10 ring-1 ring-emerald-500/25 shadow-[0_0_20px_rgba(16,185,129,0.3)]" 
              : profile.verification_status === 'approved' ? "text-black bg-black/10" : "text-zinc-400 bg-zinc-800/60"
          )}>
            <Power className={cn("w-5 h-5 transition-all duration-300", profile.is_online && "scale-110")} />
          </div>
          <div className="flex flex-col items-start leading-tight">
            <div className="flex items-center gap-3">
              <span className={cn("text-base font-headline font-bold tracking-tight transition-colors duration-300", profile.is_online ? "text-white" : profile.verification_status === 'approved' ? "text-black" : "text-zinc-400")}>
                {profile.is_online ? 'Go offline' : profile.verification_status === 'approved' ? 'Go online' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className={cn("text-[13px] font-sans font-medium transition-colors duration-300", profile.is_online ? "text-emerald-300" : profile.verification_status === 'approved' ? "text-black/80" : "text-zinc-500")}>
                {profile.is_online ? 'Your status: online' : profile.verification_status === 'approved' ? 'Set your availability' : 'Approval required'}
              </span>
            </div>
          </div>
        </button>

        {profile.is_online && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-green-500/10 border border-green-500/20 p-4 rounded-xl flex items-start gap-3 mt-2 mx-1"
          >
            <div className="w-2 h-2 mt-1.5 rounded-full bg-green-500 shrink-0" />
            <p className="text-sm text-green-300 font-medium leading-relaxed">
              Your availability is online. Delivery offers depend on the service being enabled.
            </p>
          </motion.div>
        )}
      </div>

      {/* Keep emergency access visible without competing with the primary availability action. */}
      <SOSButton riderName={profile.name} />

      {/* Stats Bento */}
      <div className="space-y-4 relative">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <span className="text-xs font-black tracking-widest text-zinc-400 uppercase">Your activity</span>
          <div className="flex items-center gap-2">
            <button
              id="export-stats-btn"
              onClick={handleExportData}
              className="min-h-11 px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-[#f59e0b] border border-zinc-800 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold active:scale-[0.98] justify-center"
              title="Download activity summary"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
            <button
              id="toggle-stats-btn"
              aria-expanded={isStatsVisible}
              aria-controls="dash-stats-panel"
              onClick={() => setIsStatsVisible(!isStatsVisible)}
              className="min-h-11 px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 text-xs font-semibold active:scale-[0.98] justify-center"
              title={isStatsVisible ? "Hide activity" : "Show activity"}
            >
              {isStatsVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              <span>{isStatsVisible ? "Hide" : "Show"}</span>
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isStatsVisible && (
            <motion.div 
              id="dash-stats-panel" 
              initial={{ opacity: 0, height: 0, scale: 0.95 }}
              animate={{ opacity: 1, height: 'auto', scale: 1 }}
              exit={{ opacity: 0, height: 0, scale: 0.95 }}
              transition={{ duration: 0.36, ease: 'easeOut' }}
              className="grid grid-cols-2 gap-3 sm:gap-4 overflow-hidden"
            >
              {/* Earnings Stat Card */}
              <BentoCard className="min-w-0 bg-gradient-to-br from-zinc-950 to-zinc-900 border-zinc-800/80 p-3 sm:p-5 flex flex-col justify-between" glow>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-1 px-1.5 bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/20 rounded text-xs font-semibold">
                      Today
                    </div>
                  </div>
                  <div className="p-1.5 bg-[#f59e0b]/10 rounded-lg border border-[#f59e0b]/20">
                    <TrendingUp className="w-4 h-4 text-[#f59e0b]" />
                  </div>
                </div>
                <div>
                  <span className="text-sm font-semibold text-zinc-300 block mb-1">Delivery fees</span>
                  <p className="text-xl sm:text-3xl font-headline font-bold tracking-tight tabular-nums text-white break-words">
                    <AnimatedCounter value={todayEarnings || 0} isCurrency />
                  </p>
                  <div className="mt-2 text-xs font-medium text-zinc-400">
                    Not a payout confirmation
                  </div>
                </div>
              </BentoCard>

              {/* Deliveries Stat Card */}
              <BentoCard className="min-w-0 bg-gradient-to-br from-zinc-950 to-zinc-900 border-zinc-800/80 p-3 sm:p-5 flex flex-col justify-between" glow>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="p-1 px-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded text-xs font-semibold">
                      All time
                    </div>
                  </div>
                  <div className="p-1.5 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                  </div>
                </div>
                <div>
                  <span className="text-sm font-semibold text-zinc-300 block mb-1">Completed deliveries</span>
                  <p className="text-xl sm:text-3xl font-headline font-bold tracking-tight tabular-nums text-white break-words">
                    <AnimatedCounter value={totalDeliveries || 0} />
                  </p>
                  <div className="mt-2 text-xs font-medium text-zinc-400">
                    From your profile
                  </div>
                </div>
              </BentoCard>

              {/* Cash-on-hand is a local display only, never a payable balance. */}
              {typeof cashOnHand === 'number' && Number.isFinite(cashOnHand) && cashOnHand > 0 && <BentoCard className="col-span-2 sm:col-span-1 bg-gradient-to-br from-zinc-950 to-zinc-900 border-zinc-800/80 p-5 flex flex-col justify-between" glow>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "p-1 px-1.5 rounded text-xs font-semibold",
                      (cashOnHand || 0) >= 200 
                        ? "bg-red-500/10 text-red-500 border border-red-500/20" 
                        : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    )}>
                      Local record
                    </div>
                  </div>
                  <div className={cn(
                    "p-1.5 rounded-lg border",
                    (cashOnHand || 0) >= 200 
                      ? "bg-red-500/10 border-red-500/20" 
                      : "bg-[#f59e0b]/10 border-[#f59e0b]/20"
                  )}>
                    <ShieldAlert className={cn("w-4 h-4", (cashOnHand || 0) >= 200 ? "text-red-400" : "text-[#f59e0b]")} />
                  </div>
                </div>
                <div>
                  <span className="text-sm font-semibold text-zinc-300 block mb-1">Cash held (local only)</span>
                  <div className="flex flex-wrap gap-2 justify-between items-baseline">
                    <p className="text-2xl sm:text-3xl font-headline font-bold tracking-tight tabular-nums text-white break-words">
                      R{Number(cashOnHand || 0).toFixed(2)}
                    </p>
                    <span className="text-xs font-medium text-zinc-400">
                      {Math.min(100, Math.round(((cashOnHand || 0) / 200) * 100))}% Limit
                    </span>
                  </div>

                  {/* Limit progress bar */}
                  <div className="h-2 w-full bg-zinc-950 rounded-full overflow-hidden p-0.5 border border-zinc-850 mt-2.5">
                    <motion.div 
                      initial={{ width: 0 }} 
                      animate={{ width: `${Math.min(((cashOnHand || 0) / 200) * 100, 100)}%` }} 
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        (cashOnHand || 0) >= 200 
                          ? "bg-red-500 shadow-[0_0_15px_rgba(239,68,68,0.5)]" 
                          : "bg-[#f59e0b] shadow-[0_0_15px_rgba(245,158,11,0.5)]"
                      )} 
                    />
                  </div>

                  <p className="text-xs text-zinc-300 font-medium leading-relaxed mt-3">
                    Recorded locally. Cash deposits must be confirmed separately. This display is not a payment or balance confirmation.
                  </p>
                </div>
              </BentoCard>}

              {/* Level / Tier EXP Card */}
              <BentoCard className="col-span-2 sm:col-span-1 bg-zinc-900/50 border-zinc-800/80 p-5">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-300">Rider tier</span>
                  </div>
                  <span className={cn("text-xs font-semibold px-2 py-1 rounded-full border",
                    rank.title === 'BRONZE' ? 'text-amber-400 bg-amber-950/20 border-amber-900/40' :
                    rank.title === 'SILVER' ? 'text-slate-400 bg-slate-950/20 border-slate-800/40' :
                    rank.title === 'GOLD' ? 'text-yellow-500 bg-[#f59e0b]/10 border-[#f59e0b]/40' :
                    'text-purple-400 bg-purple-950/20 border-purple-900/40'
                  )}>{rank.title} TIER</span>
                </div>

                <div className="space-y-3">
                  <div className="flex justify-between items-end">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-headline font-bold text-white tabular-nums leading-none">{profile.active_points}</span>
                      <span className="text-xs font-bold text-zinc-300 uppercase tracking-widest">EXP</span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-200">Next Tier: {rank.next.toLocaleString()} Pts</p>
                  </div>
                  <div className="h-3 w-full bg-zinc-950 rounded-full overflow-hidden p-0.5 border border-zinc-800">
                    <motion.div 
                      initial={{ width: 0 }} 
                      animate={{ width: `${Math.min(rank.progress, 100)}%` }} 
                      className="h-full bg-gradient-to-r from-amber-500 to-[#f59e0b] rounded-full shadow-[0_0_15px_rgba(245,158,11,0.5)]" 
                    />
                  </div>
                </div>
              </BentoCard>

              {/* Quest Radar */}
              <BentoCard className="col-span-2 p-5 bg-zinc-900/30 border-zinc-900">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 bg-amber-500/10 rounded-lg">
                    <Rocket className="w-4 h-4 text-amber-500" />
                  </div>
                  <span className="text-xs font-semibold text-zinc-400 italic font-headline">Your Progress</span>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-zinc-200">First 3 deliveries</p>
                        <p className="text-xs text-zinc-400 font-medium">A simple personal milestone</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-black text-amber-500">{Math.min(totalDeliveries, 3)}/3</p>
                      </div>
                  </div>
                  <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min((totalDeliveries / 3) * 100, 100)}%` }} className="h-full bg-amber-500" />
                  </div>
                </div>
              </BentoCard>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="text-sm leading-relaxed text-zinc-400 px-1">Route history is not stored on this device.</p>

        {/* Logs */}
        <section className="space-y-4 pt-4 pb-12">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="text-lg font-bold tracking-tight flex items-center gap-3">
              <Clock className="w-5 h-5 text-zinc-600" /> Recent deliveries
            </h2>
            <button onClick={() => setView('log')} className="min-h-11 px-2 text-sm font-semibold text-[#f59e0b] hover:underline">View history</button>
          </div>
          <div className="space-y-3">
            {history.length === 0 ? (
              <div className="py-12 text-center bg-zinc-900/10 rounded-[2rem] border border-dashed border-zinc-850">
                <p className="text-sm font-medium text-zinc-400">No recent deliveries.</p>
              </div>
            ) : (
              history.slice(0, 3).map(order => (
                <BentoCard key={order.id} className="p-5 border-zinc-800/40 bg-zinc-900/10 transition-colors group">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="w-12 h-12 shrink-0 bg-zinc-900 border border-zinc-800 rounded-2xl flex items-center justify-center group-hover:border-[#f59e0b]/30 transition-all">
                        <ShoppingBag className="w-6 h-6 text-zinc-500 group-hover:text-[#f59e0b] transition-all" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-zinc-100 break-words mb-1">{order.restaurant_name}</h4>
                        <div className="flex flex-wrap items-center gap-2">
                           <span className="text-xs font-medium text-zinc-300">{order.delivery_status.replaceAll('_', ' ')}</span>
                           <div className="w-1 h-1 rounded-full bg-zinc-800" />
                           <span className="text-xs text-zinc-400">{new Date(order.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      </div>
                    </div>
                    <p className="text-base font-bold tabular-nums text-[#f59e0b] font-headline shrink-0">R{Number(order.delivery_fee || 0).toFixed(2)}</p>
                  </div>
                </BentoCard>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
    </MotionConfig>
  );
});

Dashboard.displayName = 'Dashboard';
