import {useEffect} from 'react';
// The rehearsal has no camera capability. Exercise the real scanner UI's
// permission-denied/manual-code path without loading a camera SDK or WASM.
export function Scanner({onError}:{onError:(error:Error)=>void}){
 useEffect(()=>{onError(new Error('Rehearsal camera unavailable'));},[]);
 return <p className="p-4 text-sm text-rider-secondary">Camera unavailable in this demo.</p>;
}
