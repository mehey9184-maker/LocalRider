import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
const Scanner=lazy(()=>import('@yudiel/react-qr-scanner').then(module=>({default:module.Scanner})));
import {Camera,X,Keyboard} from 'lucide-react';
import {ErrorBoundary} from 'react-error-boundary';
import {normalizeRiderPairingCode} from '../utils/riderRuntimePolicy';
interface QRScannerProps {onScan:(code:string)=>void;onClose:()=>void;}
export const QRScanner=React.memo(function QRScanner({onScan,onClose}:QRScannerProps){
 const [hasCamera,setHasCamera]=useState(true);
 const [manualCode,setManualCode]=useState('');
 const [showManual,setShowManual]=useState(false);
 const [error,setError]=useState('');
 const input=useRef<HTMLInputElement>(null);
 const emitted=useRef(false);
 const modal=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=modal.current;if(!dialog)return;dialog.showModal();return()=>{if(dialog.open)dialog.close();};},[]);
 const accept=(raw:string)=>{
  if(emitted.current)return;
  const clean=normalizeRiderPairingCode(raw);
  if(!clean){setError('Enter the six digits shown by the shop.');setShowManual(true);requestAnimationFrame(()=>input.current?.focus());return;}
  emitted.current=true;onScan(clean);
 };
 const handleManualSubmit=(event:React.FormEvent)=>{event.preventDefault();accept(manualCode);};
 return <dialog ref={modal} aria-modal="true" aria-labelledby="pair-qr-title" onCancel={e=>{e.preventDefault();onClose();}} className="m-0 fixed inset-0 w-full h-[100dvh] max-w-none max-h-none bg-rider-canvas text-rider-content backdrop:bg-black/90 flex flex-col items-center justify-center p-4 overflow-y-auto">
  <button type="button" aria-label="Close shop scanner" onClick={onClose} className="absolute top-4 right-4 min-h-11 min-w-11 bg-zinc-800 rounded-full flex items-center justify-center text-white"><X size={22}/></button>
  <div className="w-full max-w-sm space-y-4">
   <h3 id="pair-qr-title" className="text-xl font-bold text-center">Scan shop QR</h3>
   <p className="text-sm text-rider-secondary text-center">Pair with a preferred shop.</p>
   {!hasCamera||showManual?<form onSubmit={handleManualSubmit} className="bg-rider-surface border border-rider-outline p-4 rounded-2xl space-y-3">
    <Camera className="w-6 h-6 text-rider-action" aria-hidden="true"/>
    <p className="font-semibold">{!hasCamera?'Camera unavailable':'Enter shop code'}</p>
    <p className="text-xs text-rider-secondary">Use the six-digit code displayed on the Merchant Dashboard.</p>
    <label htmlFor="scanner-pairing-code" className="text-sm font-semibold">Six-digit pairing code</label>
    <input ref={input} id="scanner-pairing-code" type="text" inputMode="numeric" autoComplete="off" maxLength={24} value={manualCode} onChange={e=>{setManualCode(e.target.value);setError('');}} placeholder="001234" aria-invalid={Boolean(error)} aria-describedby={error?'scanner-pairing-error':undefined} className={'w-full min-h-12 rounded-xl bg-rider-raised px-3 text-lg font-mono border '+(error?'border-rider-negative':'border-rider-control-border')}/>
    {error&&<p id="scanner-pairing-error" role="alert" className="text-sm text-rider-negative">{error}</p>}
    <button type="submit" className="min-h-12 rounded-xl bg-rider-action text-rider-action-ink w-full font-semibold">Submit pairing code</button>
    {hasCamera&&<button type="button" onClick={()=>{setShowManual(false);setError('');}} className="min-h-11 text-sm text-rider-secondary underline">Switch back to camera</button>}
   </form>:<div className="space-y-4">
    <div className="rounded-2xl overflow-hidden border border-rider-action bg-black min-h-[260px]"><ErrorBoundary fallback={<p role="alert" className="p-4 text-sm text-rider-negative">Camera could not start. Enter the shop code manually below.</p>}><Suspense fallback={<p className="p-4 text-sm text-rider-secondary">Opening camera…</p>}><Scanner onScan={result=>{if(result[0]?.rawValue)accept(result[0].rawValue);}} onError={()=>{setHasCamera(false);}}/></Suspense></ErrorBoundary></div>
    <button type="button" onClick={()=>{setShowManual(true);setError('');}} className="min-h-12 w-full rounded-xl border border-rider-outline bg-rider-surface text-sm font-semibold flex items-center justify-center gap-2"><Keyboard size={18} aria-hidden="true"/>Enter code manually</button>
   </div>}
  </div>
 </dialog>;
});
