import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, QrCode, Keyboard, AlertTriangle } from 'lucide-react';
import {rehearsalDeliveryProof} from '../services/rehearsalDeliveryProof';
import { Html5QrcodePlugin } from './Html5QrcodePlugin';
import {proofFailureMessage,type DeliveryProofOutcome} from '../utils/riderProofOutcome';

interface DeliveryPinModalProps {
  pickup?: boolean;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (proof: string) => Promise<DeliveryProofOutcome>;
}

export const DeliveryPinModal: React.FC<DeliveryPinModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  pickup=false
}) => {
  const local=import.meta.env.MODE==='localride';
  const digits=local?6:4;
  const confirm=pickup?'Confirm pickup':'Confirm delivery';
  const [pin, setPin] = useState('');
  const [mode, setMode] = useState<'keypad' | 'qr'>('keypad');
  const [error, setError] = useState('');
  const [invalidProof,setInvalidProof]=useState(false);
  const [blockedUntilRefresh,setBlockedUntilRefresh]=useState(false);
  const [scannerRetry,setScannerRetry]=useState(false);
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

  const clearFieldError=()=>{if(!blockedUntilRefresh){setError('');setInvalidProof(false);}};
  const submitProof = async (proof:string) => {
    if(submittingRef.current||blockedUntilRefresh)return;
    if(mode==='keypad'&&(!/^\d+$/.test(proof)||proof.length!==digits)){
      setInvalidProof(true);setError(local?'Enter all six digits.':'Enter all four digits of the customer’s order PIN.');inputRef.current?.focus();return;
    }
    submittingRef.current=true;
    const start=Date.now();
    setIsSubmitting(true);clearFieldError();
    let outcome:DeliveryProofOutcome;
    try{outcome=await onSubmit(proof.trim());}catch{outcome={kind:'unconfirmed'};}
    if(outcome.kind==='confirmed')return;
    setIsSubmitting(false);setError(local&&outcome.kind==="invalid"?"Incorrect PIN. Check the six digits.":proofFailureMessage(outcome.kind,mode));
    const invalid=outcome.kind==='invalid';
    setInvalidProof(invalid);
    if(!invalid){setBlockedUntilRefresh(true);setPin('');return;}
    if(mode==='keypad')setPin('');
    if(mode==='qr')setScannerRetry(true);
    setRetryLocked(true);
    retryTimer.current=setTimeout(()=>{
      submittingRef.current=false;setRetryLocked(false);
      if(mode==='keypad')requestAnimationFrame(()=>inputRef.current?.focus());
    },Math.max(500,2000-(Date.now()-start)));
  };
  const handleKeyPress = (num: string) => {
    if(submittingRef.current||blockedUntilRefresh)return;
    if (pin.length < digits) {
      setPin(prev => prev + num);
      clearFieldError();
    }
  };

  const handleDelete = () => {
    if(submittingRef.current||blockedUntilRefresh)return;
    setPin(prev => prev.slice(0, -1));
    clearFieldError();
  };

  const handleQrSuccess = (result: string) => {
    void submitProof(result);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-rider-canvas/95 backdrop-blur-sm p-4 pointer-events-auto">
        <motion.div 
          role="dialog" aria-modal="true" aria-labelledby="delivery-proof-title"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-zinc-900 bg-zinc-900/50">
            <h2 id="delivery-proof-title" className="text-white font-bold tracking-wider text-sm">{pickup?'Confirm pickup':'Confirm drop-off'}</h2>
            <button type="button" aria-label="Close delivery confirmation" disabled={isSubmitting} onClick={onClose} className="p-2 bg-zinc-900 rounded-full text-zinc-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-6">
            <div className="text-center mb-6">
              <p className="text-zinc-400 text-sm mb-2">
                {local?(pickup?'Ask the shop for the pickup code.':'Ask the customer for the handover code.'):"Enter the customer’s order PIN or scan their order QR. This confirms handover, not payment."}
              </p>
            </div>

            {/* Mode Switcher */}
            {!local&&<div className="flex bg-zinc-900 p-1 rounded-xl mb-6">
              <button
                disabled={isSubmitting||retryLocked||blockedUntilRefresh} aria-pressed={mode==='keypad'} onClick={() => {setMode('keypad');clearFieldError();}}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  mode === 'keypad' ? 'bg-[#f59e0b] text-black shadow-lg' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Keyboard className="w-4 h-4" />
                KEYPAD
              </button>
              <button
                disabled={isSubmitting||retryLocked||blockedUntilRefresh} aria-pressed={mode==='qr'} onClick={() => {setMode('qr');setScannerRetry(false);clearFieldError();}}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  mode === 'qr' ? 'bg-[#f59e0b] text-black shadow-lg' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <QrCode className="w-4 h-4" />
                SCAN QR
              </button>
            </div>}

            {mode === 'keypad' ? (
              <div className="flex flex-col items-center">
                {rehearsalDeliveryProof&&<p className="w-full mb-3 text-center text-xs font-semibold text-rider-warning">Demo PIN: {rehearsalDeliveryProof.pin} · enter manually</p>}

                {/* Hidden Input for Keyboard Support */}
                <input
                  ref={inputRef}
                  type="text"
                  aria-label={pickup?'Shop pickup PIN':'Customer order PIN'}
                  aria-invalid={invalidProof}
                  aria-describedby={error?'delivery-proof-error':'delivery-proof-hint'}
                  autoComplete="off"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={digits}
                  value={pin}
                  disabled={isSubmitting||retryLocked||blockedUntilRefresh}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    if (val.length <= digits) {
                      setPin(val);
                      clearFieldError();
                    }
                  }}
                  className="absolute opacity-0 -z-10"
                  autoFocus
                />

                {/* PIN Display */}
                <div 
                  className={`grid ${local?"grid-cols-6":"grid-cols-4"} gap-2 mb-4 w-full max-w-xs cursor-pointer ${invalidProof ? 'motion-safe:animate-shake' : ''}`}
                  onClick={() => inputRef.current?.focus()}
                >
                  {Array.from({length:digits},(_,i)=>i).map(i => (
                    <div 
                      key={i}
                      className={`min-w-0 w-full h-12 sm:h-16 flex items-center justify-center text-2xl sm:text-3xl font-mono font-bold rounded-xl border-2 transition-all ${
                        invalidProof?'border-rider-negative text-rider-negative bg-rider-negative-bg':pin[i]
                      ? 'border-[#f59e0b] text-[#f59e0b] bg-[#f59e0b]/10'
                          : (pin.length === i) ? 'border-[#f59e0b]/50 text-zinc-600 bg-zinc-900 shadow-[0_0_15px_rgba(245,158,11,0.2)]' : 'border-zinc-800 text-zinc-600 bg-zinc-900/50'
                      }`}
                    >
                      {pin[i] ? '•' : ''}
                    </div>
                  ))}
                </div>

                <p id="delivery-proof-hint" className="text-xs text-rider-secondary mb-2">{local?(pickup?'Six digits from the shop.':'Six digits from the customer.'):'Four digits from the customer.'}</p>
                {error&&<div id="delivery-proof-error" role="alert" className="text-rider-negative text-sm font-semibold mb-3 flex items-start gap-2"><AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true"/>{error}</div>}

                {/* Keyboard */}
                <div className="grid grid-cols-3 gap-2 w-full">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
                    <button
                      key={num}
                      disabled={isSubmitting||retryLocked||blockedUntilRefresh}
                      onClick={() => { handleKeyPress(num.toString()); inputRef.current?.focus(); }}
                      className="min-h-11 sm:h-14 bg-zinc-900 hover:bg-zinc-800 text-white text-xl font-bold rounded-xl transition-all active:scale-95 border border-zinc-800 hover:border-zinc-700"
                    >
                      {num}
                    </button>
                  ))}
                  <div className="h-14"></div>
                  <button
                    disabled={isSubmitting||retryLocked||blockedUntilRefresh}
                    onClick={() => { handleKeyPress('0'); inputRef.current?.focus(); }}
                    className="min-h-11 sm:h-14 bg-zinc-900 hover:bg-zinc-800 text-white text-xl font-bold rounded-xl transition-all active:scale-95 border border-zinc-800 hover:border-zinc-700"
                  >
                    0
                  </button>
                  <button
                    disabled={isSubmitting||retryLocked||blockedUntilRefresh}
                    onClick={() => { handleDelete(); inputRef.current?.focus(); }}
                    className="min-h-11 sm:h-14 bg-zinc-900/50 hover:bg-zinc-800 text-zinc-400 hover:text-white text-sm font-bold rounded-xl transition-all active:scale-95 flex items-center justify-center"
                  >
                    DEL
                  </button>
                </div>
                <button
                  type="button"
                  disabled={pin.length !== digits || isSubmitting || retryLocked || blockedUntilRefresh}
                  aria-label={blockedUntilRefresh?'Refresh delivery required':isSubmitting?'Confirming delivery':retryLocked?'Check the code':confirm}
                  onClick={() => void submitProof(pin)}
                  className="mt-5 w-full min-h-12 rounded-xl bg-[#f59e0b] px-4 py-3 text-sm font-black uppercase tracking-wider text-black transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {blockedUntilRefresh?'Refresh delivery required':isSubmitting?'Confirming…':retryLocked?'Check the code…':confirm}
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center w-full bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800 relative min-h-[300px]">
                {blockedUntilRefresh||isSubmitting?<p role="status" className="text-sm text-rider-secondary p-4">{isSubmitting?'Confirming…':'Refresh delivery required'}</p>:scannerRetry?<button type="button" disabled={retryLocked} onClick={()=>{setScannerRetry(false);clearFieldError();}} className="min-h-11 px-4 rounded-xl bg-rider-action text-rider-action-ink font-semibold">Scan again</button>:rehearsalDeliveryProof?<div className="p-5 flex flex-col items-center gap-3 text-center"><QrCode size={64} className="text-rider-action" aria-hidden="true"/><p className="font-semibold">Demo QR proof</p><p className="text-xs text-rider-secondary">Simulated QR, no camera or real proof.</p><button type="button" disabled={isSubmitting||retryLocked||blockedUntilRefresh} className="min-h-11 px-4 rounded-xl bg-rider-action text-rider-action-ink font-semibold" onClick={()=>void submitProof(rehearsalDeliveryProof.qr)}>Confirm with demo QR</button></div>:<Html5QrcodePlugin
                  fps={10}
                  qrbox={250}
                  disableFlip={false}
                  qrCodeSuccessCallback={(decodedText) => handleQrSuccess(decodedText)}
                />}
                {error&&<p id="delivery-proof-error" role="alert" className="text-sm text-rider-negative p-3 font-semibold">{error}</p>}
              </div>
            )}
            
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
