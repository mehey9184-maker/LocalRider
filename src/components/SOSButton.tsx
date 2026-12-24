import * as React from 'react';
import { useState, useEffect, useRef } from 'react';
import { LifeBuoy } from 'lucide-react';
import { toast } from 'sonner';

interface SOSButtonProps {
  riderName: string;
}

export const SOSButton = ({ riderName }: SOSButtonProps) => {
  const [isHolding, setIsHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [preparing, setPreparing] = useState(false);
  const interval = useRef<ReturnType<typeof setInterval> | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);

  const triggerSOS = async () => {
    if (busy.current) return;
    busy.current = true;
    setPreparing(true);
    let locationUrl: string | undefined;
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error('Location unavailable'));
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 });
      });
      if (Number.isFinite(pos.coords.latitude) && Number.isFinite(pos.coords.longitude)) {
        locationUrl = `https://www.openstreetmap.org/?mlat=${pos.coords.latitude}&mlon=${pos.coords.longitude}#map=17/${pos.coords.latitude}/${pos.coords.longitude}`;
      }
    } catch { /* still allow a text-only share */ }
    const message = `EMERGENCY: Rider ${riderName} needs help. ${locationUrl ?? 'Location unavailable.'}`;
    try {
      if (!mounted.current) return;
      if (navigator.share) {
        await navigator.share({ title: 'Rider emergency', text: message });
        toast.info('Share action completed. Check that your recipient received it.');
      } else {
        const opened = window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
        // Browsers may return null even when noopener successfully opens a tab.
        toast.info(opened ? 'Choose a recipient and send the message.' : 'If WhatsApp opened, choose a recipient and send the message.');
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        toast.error('Could not open sharing. Contact someone directly.');
      }
    } finally {
      busy.current = false;
      if (mounted.current) setPreparing(false);
    }
  };

  const endHold = () => {
    if (interval.current !== null) clearInterval(interval.current);
    interval.current = null;
    setIsHolding(false);
    setProgress(0);
  };

  const startHold = () => {
    if (interval.current !== null || busy.current) return;
    setIsHolding(true);
    setProgress(0);
    const started = performance.now();
    interval.current = setInterval(() => {
      const value = Math.min((performance.now() - started) / 20, 100);
      setProgress(value);
      if (value >= 100) {
        endHold();
        void triggerSOS();
      }
    }, 50);
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (interval.current !== null) clearInterval(interval.current);
      interval.current = null;
    };
  }, []);

  return (
    <div className="rounded-[20px] border border-red-500/30 bg-red-600/5 px-3 py-2">
      <button
        type="button"
        disabled={preparing}
        onPointerDown={e => { if (e.button === 0) startHold(); }}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        onKeyDown={e => {
          if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) startHold(); }
        }}
        onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); endHold(); } }}
        onBlur={endHold}
        className="relative min-h-14 w-full rounded-xl flex items-center gap-3 px-2 text-left overflow-hidden select-none disabled:opacity-60"
        aria-label="Share emergency message. Hold for two seconds."
        aria-describedby="rider-sos-caption"
      >
        <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-red-600/20 transition-[width] duration-100 pointer-events-none" style={{ width: `${progress}%` }} />
        <LifeBuoy aria-hidden="true" className="w-6 h-6 shrink-0 relative text-red-400" />
        <span className="relative flex-1">
          <span className="block font-semibold text-sm text-white">{preparing ? 'Preparing message…' : 'Share emergency message'}</span>
          <span id="rider-sos-caption" className="block text-xs font-medium text-red-300">{isHolding ? `Hold… ${Math.round(progress)}%. Release to cancel.` : 'Hold for 2 seconds, then choose a recipient. Not an emergency dispatch service.'}</span>
        </span>
      </button>
    </div>
  );
};

SOSButton.displayName = 'SOSButton';
