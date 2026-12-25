import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, QrCode, Keyboard, AlertTriangle } from 'lucide-react';
import {rehearsalDeliveryProof} from '../services/rehearsalDeliveryProof';
import { Html5QrcodePlugin } from './Html5QrcodePlugin';

interface DeliveryPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (proof: string) => Promise<boolean>;
}

export const DeliveryPinModal: React.FC<DeliveryPinModalProps> = ({
  isOpen,
  onClose,
  onSubmit
}) => {
  const [pin, setPin] = useState(rehearsalDeliveryProof?.pin??'');
  const [mode, setMode] = useState<'keypad' | 'qr'>('keypad');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [retryLocked,setRetryLocked]=useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef=useRef(false);
  const retryTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{if(retryTimer.current)clearTimeout(retryTimer.current);},[]);

  useEffect(() => {
    if (isOpen && mode === 'keypad') {
      const timer = setTimeout(() => inputRef.current?.focus(), 100);
      return () => clearTimeout(timer);
    }
  }, [isOpen, mode]);

  const submitProof = async (proof: string) => {
    if (submittingRef.current) return;
    submittingRef.current=true;
    const start=Date.now();
    setIsSubmitting(true);
    setError('');
    let accepted: boolean;
    try {
      accepted = await onSubmit(proof.trim());
    } catch {
      accepted = false;
    }
    if (accepted) return;
    setIsSubmitting(false);setRetryLocked(true);
    retryTimer.current=setTimeout(()=>{submittingRef.current=false;setRetryLocked(false);},Math.max(500,2000-(Date.now()-start)));
    setError('The server did not confirm this delivery. Check the code and try again.');
    if ('vibrate' in navigator) navigator.vibrate([200, 100, 200]);
    setPin('');
    inputRef.current?.focus();
  };

  const handleKeyPress = (num: string) => {
    if (pin.length < 4) {
      setPin(prev => prev + num);
      setError('');
    }
  };

  const handleDelete = () => {
    setPin(prev => prev.slice(0, -1));
    setError('');
  };

  const handleQrSuccess = (result: string) => {
    void submitProof(result);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 pointer-events-auto">
        <motion.div 
          role="dialog" aria-modal="true" aria-labelledby="delivery-proof-title"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-zinc-900 bg-zinc-900/50">
            <h2 id="delivery-proof-title" className="text-white font-bold tracking-wider text-sm">Confirm drop-off</h2>
            <button type="button" aria-label="Close delivery confirmation" disabled={isSubmitting} onClick={onClose} className="p-2 bg-zinc-900 rounded-full text-zinc-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-6">
            <div className="text-center mb-6">
              <p className="text-zinc-400 text-sm mb-2">
                Enter the customer’s order PIN or scan their order QR. This confirms handover, not payment.
              </p>
            </div>

            {/* Mode Switcher */}
            <div className="flex bg-zinc-900 p-1 rounded-xl mb-6">
              <button
                onClick={() => setMode('keypad')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  mode === 'keypad' ? 'bg-[#f59e0b] text-black shadow-lg' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Keyboard className="w-4 h-4" />
                KEYPAD
              </button>
              <button
                onClick={() => setMode('qr')}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  mode === 'qr' ? 'bg-[#f59e0b] text-black shadow-lg' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <QrCode className="w-4 h-4" />
                SCAN QR
              </button>
            </div>

            {mode === 'keypad' ? (
              <div className="flex flex-col items-center">
                {rehearsalDeliveryProof&&<div className="w-full mb-3 rounded-xl border border-rider-action/40 bg-rider-warning-bg p-2.5 flex flex-wrap justify-between items-center gap-1.5 text-xs"><span className="font-semibold text-rider-warning">Demo PIN: {rehearsalDeliveryProof.pin}{pin===rehearsalDeliveryProof.pin?' · filled':''}</span><button type="button" disabled={isSubmitting} className="min-h-11 px-2 font-semibold underline text-rider-action" onClick={()=>{setPin(pin===rehearsalDeliveryProof.pin?'':rehearsalDeliveryProof.pin);setError('');}}>{pin===rehearsalDeliveryProof.pin?'Clear PIN':'Fill demo PIN'}</button></div>}

                {/* Hidden Input for Keyboard Support */}
                <input
                  ref={inputRef}
                  type="text"
                  aria-label="Customer order PIN"
                  autoComplete="off"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    if (val.length <= 4) {
                      setPin(val);
                      setError('');
                    }
                  }}
                  className="absolute opacity-0 -z-10"
                  autoFocus
                />

                {/* PIN Display */}
                <div 
                  className={`grid grid-cols-4 gap-2 mb-4 w-full max-w-xs cursor-pointer ${error ? 'animate-shake' : ''}`}
                  onClick={() => inputRef.current?.focus()}
                >
                  {[0, 1, 2, 3].map(i => (
                    <div 
                      key={i}
                      className={`min-w-0 w-full h-12 sm:h-16 flex items-center justify-center text-2xl sm:text-3xl font-mono font-bold rounded-xl border-2 transition-all ${
                        pin[i] 
                      ? error ? 'border-red-500 text-red-500 bg-red-500/10' : 'border-[#f59e0b] text-[#f59e0b] bg-[#f59e0b]/10'
                          : (pin.length === i && !error) ? 'border-[#f59e0b]/50 text-zinc-600 bg-zinc-900 shadow-[0_0_15px_rgba(245,158,11,0.2)]' : 'border-zinc-800 text-zinc-600 bg-zinc-900/50'
                      }`}
                    >
                      {pin[i] ? '•' : ''}
                    </div>
                  ))}
                </div>

                {error && (
                  <div className="text-red-500 text-xs font-bold mb-4 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {error}
                  </div>
                )}

                {/* Keyboard */}
                <div className="grid grid-cols-3 gap-2 w-full">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                    <button
                      key={num}
                      onClick={() => { handleKeyPress(num.toString()); inputRef.current?.focus(); }}
                      className="min-h-11 sm:h-14 bg-zinc-900 hover:bg-zinc-800 text-white text-xl font-bold rounded-xl transition-all active:scale-95 border border-zinc-800 hover:border-zinc-700"
                    >
                      {num}
                    </button>
                  ))}
                  <div className="h-14"></div>
                  <button
                    onClick={() => { handleKeyPress('0'); inputRef.current?.focus(); }}
                    className="min-h-11 sm:h-14 bg-zinc-900 hover:bg-zinc-800 text-white text-xl font-bold rounded-xl transition-all active:scale-95 border border-zinc-800 hover:border-zinc-700"
                  >
                    0
                  </button>
                  <button
                    onClick={() => { handleDelete(); inputRef.current?.focus(); }}
                    className="min-h-11 sm:h-14 bg-zinc-900/50 hover:bg-zinc-800 text-zinc-400 hover:text-white text-sm font-bold rounded-xl transition-all active:scale-95 flex items-center justify-center"
                  >
                    DEL
                  </button>
                </div>
                <button
                  type="button"
                  disabled={pin.length !== 4 || isSubmitting || retryLocked}
                  aria-label={isSubmitting?'Confirming delivery':retryLocked?'Check the code':'Confirm delivery'}
                  onClick={() => void submitProof(pin)}
                  className="mt-5 w-full min-h-12 rounded-xl bg-[#f59e0b] px-4 py-3 text-sm font-black uppercase tracking-wider text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isSubmitting ? 'Confirming with LocalEats…' : retryLocked?'Check the code…':'Confirm delivery'}
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center w-full bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800 relative min-h-[300px]">
                {rehearsalDeliveryProof?<div className="p-5 flex flex-col items-center gap-3 text-center"><QrCode size={64} className="text-rider-action" aria-hidden="true"/><p className="font-semibold">Demo QR proof</p><p className="text-xs text-rider-secondary">Simulated QR, no camera or real proof.</p><button type="button" disabled={isSubmitting||retryLocked} className="min-h-11 px-4 rounded-xl bg-rider-action text-rider-action-ink font-semibold" onClick={()=>void submitProof(rehearsalDeliveryProof.qr)}>Confirm with demo QR</button></div>:<Html5QrcodePlugin
                  fps={10}
                  qrbox={250}
                  disableFlip={false}
                  qrCodeSuccessCallback={(decodedText) => handleQrSuccess(decodedText)}
                />}
                {error && (
                  <div className="absolute inset-0 bg-red-500/20 flex items-center justify-center z-20 backdrop-blur-sm">
                    <span className="bg-red-500 text-white px-4 py-2 rounded-lg font-bold text-sm shadow-xl">
                      {error}
                    </span>
                  </div>
                )}
              </div>
            )}
            
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
