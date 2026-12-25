import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { 
  ArrowRight, 
  Play,
  Award,
  ChevronLeft,
  MousePointerClick
} from 'lucide-react';

interface TourStep {
  targetId: string | null;
  title: string;
  desc: string;
  view: string;
  arrowDir?: 'top' | 'bottom' | 'left' | 'right';
  tapTargetLabel?: string;
}

interface RiderInteractiveTourProps {
  onComplete: () => void;
  setView: (view: string) => void;
  currentView: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    targetId: null,
    title: "Welcome, rider",
    desc: "This short tour shows where your availability, deliveries, activity and profile are.",
    view: 'dash'
  },
  {
    targetId: "dash-online-btn",
    title: "Set your availability",
    desc: "LocalEats must approve your rider account first. Shop pairing is optional, and offers depend on the service being enabled.",
    view: 'dash',
    arrowDir: 'bottom',
    tapTargetLabel: "Toggle Online"
  },
  {
    targetId: "toggle-stats-btn",
    title: "Check your activity",
    desc: "Review recorded delivery fees and completed deliveries. Activity is not a payout confirmation.",
    view: 'dash',
    arrowDir: 'top',
    tapTargetLabel: "Session Stats"
  },
  {
    targetId: "nav-feed",
    title: "Find offers",
    desc: "The feed shows delivery offers when the service supports them.",
    view: 'feed',
    arrowDir: 'top',
    tapTargetLabel: "Markets Tab"
  },
  {
    targetId: "orders-move-tab",
    title: "Follow an active delivery",
    desc: "Review an active delivery, its confirmed status and the next step.",
    view: 'feed',
    arrowDir: 'top',
    tapTargetLabel: "Active orders"
  },
  {
    targetId: "nav-hub",
    title: "Connect a preferred shop",
    desc: "Open Profile to link a preferred shop. Pairing is optional. It does not control your LocalEats platform verification or Go Online eligibility.",
    view: 'hub',
    arrowDir: 'top',
    tapTargetLabel: "Profile"
  },
  {
    targetId: "nav-hub",
    title: "Manage your profile",
    desc: "Review your vehicle details, battery settings and privacy controls.",
    view: 'hub',
    arrowDir: 'top',
    tapTargetLabel: "Profile Settings Tab"
  },
  {
    targetId: null,
    title: "Tour complete",
    desc: "Tour complete. Refresh your verification status after LocalEats review. Once approved, you may go online; dispatch availability depends on supported mission sources.",
    view: 'dash'
  }
];

export function RiderInteractiveTour({ onComplete, setView, currentView }: RiderInteractiveTourProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  const resizeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const step = TOUR_STEPS[stepIdx];

  // Helper to find target element and calculate bounding box
  const updateTargetCoords = () => {
    if (!step.targetId) {
      setCoords(null);
      return;
    }

    const element = document.getElementById(step.targetId);
    if (element) {
      const rect = element.getBoundingClientRect();
      setCoords({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height
      });
    } else {
      setCoords(null);
    }
  };

  // Change view and recalculate when step index changes
  useEffect(() => {
    if (currentView !== step.view) {
      setView(step.view);
    }
    // Delay slightly to give screen components time to mount
    const timer = setTimeout(updateTargetCoords, 100);
    const settleTimer = setTimeout(updateTargetCoords, 400);

    return () => { clearTimeout(timer); clearTimeout(settleTimer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx]);

  // Recalculate if user changes window sizes
  useEffect(() => {
    const handleResize = () => {
      if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
      resizeTimeoutRef.current = setTimeout(() => {
        updateTargetCoords();
      }, 100);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (resizeTimeoutRef.current) clearTimeout(resizeTimeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx]);

  const handleNext = () => {
    if (navigator.vibrate) navigator.vibrate(20);
    if (stepIdx < TOUR_STEPS.length - 1) {
      setStepIdx(stepIdx + 1);
    } else {
      onComplete();
    }
  };

  const handlePrev = () => {
    if (navigator.vibrate) navigator.vibrate(15);
    if (stepIdx > 0) {
      setStepIdx(stepIdx - 1);
    }
  };

  const handleSkip = () => {
    if (navigator.vibrate) navigator.vibrate([30, 20]);
    onComplete();
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="fixed inset-0 z-[9999] overflow-hidden pointer-events-none select-none">
      {/* Absolute full-screen backdrop overlay */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-all duration-300 pointer-events-auto" />

      {/* Dynamic Target Finder Highlight Ring */}
      <AnimatePresence>
        {coords && (
          <motion.div
            initial={{ opacity: 0, scale: 1.15 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            style={{
              position: 'absolute',
              top: coords.top - 6,
              left: coords.left - 6,
              width: coords.width + 12,
              height: coords.height + 12,
            }}
            className="rounded-3xl border-2 border-[#f59e0b] shadow-[0_0_30px_rgba(245,158,11,0.5)] z-[10000] pointer-events-none"
          >
            {/* Visual pulsing ripple inside target */}
            <span className="absolute -inset-2 rounded-[2rem] border border-dashed border-[#f59e0b]/40" />
            
            {/* Hover Helper Label pointing to the element */}
            {step.tapTargetLabel && (
              <span className="absolute -top-6 left-1/2 transform -translate-x-1/2 bg-[#f59e0b] text-black font-mono font-black uppercase text-[8px] tracking-widest px-2 py-0.5 rounded shadow-lg border border-yellow-400">
                {step.tapTargetLabel}
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Instructions Dialog Card */}
      <div role="dialog" aria-modal="true" aria-label="Interactive rider guide" className="absolute inset-x-4 bottom-6 sm:bottom-28 md:bottom-32 md:max-w-md md:mx-auto flex flex-col items-center pointer-events-auto z-[10005]">
        <motion.div
          key={stepIdx}
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
          className="w-full bg-zinc-950 border border-zinc-800/80 rounded-[28px] p-4 sm:p-6 max-h-[calc(100dvh-48px)] overflow-y-auto shadow-[0_15px_50px_rgba(0,0,0,0.9)] flex flex-col "
        >
          {/* Top Line Tech Tracker */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-zinc-500 text-xs font-semibold">
              <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full" />
              <span>Rider guide</span>
            </div>
            <div className="text-xs font-semibold text-[#f59e0b]">
              {stepIdx + 1} / {TOUR_STEPS.length}
            </div>
          </div>

          {/* Icon + Title Header */}
          <div className="flex items-center gap-3.5 mb-3">
            <div className="w-9 h-9 rounded-xl bg-[#f59e0b]/10 flex items-center justify-center text-[#f59e0b] border border-[#f59e0b]/20">
              {stepIdx === 0 ? (
                <Play className="w-4 h-4 fill-current" />
              ) : stepIdx === TOUR_STEPS.length - 1 ? (
                <Award className="w-4 h-4 text-emerald-400" />
              ) : (
                <MousePointerClick className="w-4 h-4" />
              )}
            </div>
            <h3 className="text-base font-bold text-white leading-snug">
              {step.title}
            </h3>
          </div>

          <p className="text-sm text-zinc-300 font-sans font-medium leading-relaxed mb-6">
            {step.desc}
          </p>

          {/* Interactive Navigation Rows */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-zinc-900">
            <button
              onClick={handleSkip}
              className="min-h-11 px-2 text-sm font-semibold text-zinc-300 hover:text-zinc-350 uppercase tracking-widest py-1 transition-colors"
            >
              Skip
            </button>

            <div className="flex items-center gap-2">
              {stepIdx > 0 && (
                <button
                  onClick={handlePrev}
                  aria-label="Previous step"
                  className="w-11 h-11 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-all active:scale-95"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}

              <button
                onClick={handleNext}
                className="min-h-11 px-4 py-2.5 bg-[#f59e0b] hover:bg-[#d97706] text-black font-black uppercase text-sm rounded-xl transition-all active:scale-95 shadow-md flex items-center gap-2"
              >
                <span>
                  {stepIdx === TOUR_STEPS.length - 1 ? "Done" : "Next"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
    </MotionConfig>
  );
}
