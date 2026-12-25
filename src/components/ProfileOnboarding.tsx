import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ShieldCheck, Crosshair, Radar, Navigation, Mic, QrCode, X, ArrowRight, ChevronRight, LifeBuoy } from 'lucide-react';
import { cn } from '../lib/utils';

interface ProfileOnboardingProps {
  onComplete: () => void;
  mode?: 'onboarding' | 'helphub';
  onStartInteractiveTour?: () => void;
}

interface StepItem {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  desc: string;
}

const STEPS: StepItem[] = [
  {
    title: 'Get verified',
    icon: ShieldCheck,
    color: 'text-orange-400 border-orange-500/30 bg-orange-500/10',
    desc: 'LocalEats reviews rider accounts before they can go online. Shop pairing is optional.'
  },
  {
    title: 'Find deliveries',
    icon: Crosshair,
    color: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    desc: 'Go online to set your availability after approval. Delivery offers depend on the service being enabled. Review an offer before accepting it.'
  },
  {
    title: 'Plan your route',
    icon: Navigation,
    color: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10',
    desc: 'Review the pickup and destination, then open navigation. Stop somewhere safe before using your phone.'
  },
  {
    title: 'Voice controls',
    icon: Mic,
    color: 'text-pink-400 border-pink-500/30 bg-pink-500/10',
    desc: 'Microphone access is optional. Check the confirmed delivery status before continuing. Use your phone only when it is safe to do so.'
  },
  {
    title: 'Connect a shop',
    icon: QrCode,
    color: 'text-indigo-400 border-indigo-500/30 bg-indigo-500/10',
    desc: 'Enter the shop’s six-character invitation code or scan its QR code. A request does not mean you are approved.'
  },
  {
    title: 'Location and connection',
    icon: ShieldCheck,
    color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
    desc: 'Location is needed for supported delivery tracking. If a connection is lost, verify the latest confirmed order status when you reconnect.'
  }
];

export function ProfileOnboarding({ onComplete, mode: initialMode = 'onboarding', onStartInteractiveTour }: ProfileOnboardingProps) {
  const [currentMode, setCurrentMode] = useState<'onboarding' | 'helphub'>(initialMode);
  const [step, setStep] = useState(0);
  const [openSection, setOpenSection] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const currentStep = STEPS[step];
  const next = () => {
    if (step < STEPS.length - 1) setStep(n => n + 1);
    else if (initialMode === 'helphub') setCurrentMode('helphub');
    else onComplete();
  };
  const handleLaunchTour = () => {
    if (onStartInteractiveTour) onStartInteractiveTour();
    else {
      setStep(0);
      setCurrentMode('onboarding');
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 p-3 sm:p-4 pointer-events-auto">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={currentMode === 'onboarding' ? 'Rider guide' : 'Rider help'}
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.32 }}
        className="max-w-md w-full max-h-[calc(100dvh-24px)] overflow-y-auto bg-zinc-900 border border-zinc-800 rounded-[28px] p-4 sm:p-6 shadow-xl"
      >
        <div className="flex items-center justify-between gap-3 mb-5 pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <LifeBuoy aria-hidden="true" className="w-5 h-5 text-[#f59e0b] shrink-0" />
            <h2 className="text-sm font-semibold text-[#f59e0b]">Rider guide</h2>
          </div>
          <button type="button" onClick={onComplete} className="w-11 h-11 rounded-full bg-zinc-800 text-zinc-300 hover:text-white flex items-center justify-center" aria-label="Close guide">
            <X size={20} />
          </button>
        </div>
        {currentMode === 'onboarding' ? (
          <div className="flex flex-col items-center text-center gap-4">
            <p className="text-sm font-semibold text-zinc-300">Step {step + 1} of {STEPS.length}</p>
            <motion.div key={step} initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.3 }} className={cn('w-16 h-16 rounded-2xl flex items-center justify-center p-4 border', currentStep.color)}>
              <currentStep.icon className="w-full h-full" />
            </motion.div>
            <div className="space-y-2 min-h-24">
              <h3 className="text-xl font-bold tracking-tight text-white">{currentStep.title}</h3>
              <p className="text-sm font-medium leading-relaxed text-zinc-300" aria-live="polite">{currentStep.desc}</p>
            </div>
            <div role="progressbar" aria-label="Guide progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} className="flex gap-1.5 w-full py-2">
              {STEPS.map((_, idx) => <span key={idx} className={cn('flex-1 h-1.5 rounded-full transition-colors duration-300', idx <= step ? 'bg-[#f59e0b]' : 'bg-zinc-700')} />)}
            </div>
            <div className="flex gap-2 w-full">
              {step > 0 && <button type="button" onClick={() => setStep(n => n - 1)} className="min-h-11 flex-1 bg-zinc-800 text-zinc-200 rounded-xl font-semibold text-sm">Back</button>}
              <button type="button" onClick={next} className="min-h-11 flex-[2] bg-[#f59e0b] hover:bg-amber-500 text-black rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors">
                {step === STEPS.length - 1 ? (initialMode === 'helphub' ? 'Back to help' : 'Done') : 'Next'}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <button type="button" onClick={initialMode === 'helphub' ? () => setCurrentMode('helphub') : onComplete} className="min-h-11 px-4 text-sm font-semibold text-zinc-300 hover:text-[#f59e0b]">
              {initialMode === 'helphub' ? 'Back to help' : 'Skip tour'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h3 className="text-xl font-bold text-white">How it works</h3>
              <p className="text-sm text-zinc-300 mt-1">Learn at your own pace.</p>
            </div>
            <button type="button" onClick={handleLaunchTour} className="min-h-11 w-full flex items-center gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-left">
              <Radar className="w-5 h-5 text-[#f59e0b] shrink-0" />
              <span className="flex-1 text-sm font-semibold text-white">Start interactive tour</span>
              <ChevronRight className="w-4 h-4 text-[#f59e0b]" />
            </button>
            <div className="space-y-2">
              {STEPS.map((s, idx) => {
                const isOpen = openSection === s.title;
                return (
                  <section key={s.title} className="border border-zinc-800 rounded-xl overflow-hidden">
                    <button type="button" aria-expanded={isOpen} aria-controls={`rider-guide-${idx}`} onClick={() => setOpenSection(isOpen ? null : s.title)} className="min-h-11 w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-zinc-800/40">
                      <s.icon className="w-5 h-5 shrink-0 text-[#f59e0b]" />
                      <span className="flex-1 text-sm font-semibold text-zinc-200">{s.title}</span>
                      <ChevronRight aria-hidden="true" className={cn('w-4 h-4 text-zinc-400 transition-transform', isOpen && 'rotate-90')} />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div id={`rider-guide-${idx}`} initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.25 }} className="p-3 border-t border-zinc-800 text-sm leading-relaxed text-zinc-300">
                          {s.desc}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </section>
                );
              })}
            </div>
            <button type="button" onClick={onComplete} className="min-h-11 w-full bg-[#f59e0b] text-black rounded-xl font-bold text-sm">Close help</button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
