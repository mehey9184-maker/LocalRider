import {useCallback,useEffect,useRef} from 'react';
import {motion,useReducedMotion} from 'motion/react';
import {Check} from 'lucide-react';

// The existing audio/haptic feedback is triggered only after the checkmark
// finishes its visual transition and a paint has had time to occur.
export function ConfirmationTick({className,size=48,onVisible}:{className:string;size?:number;onVisible:()=>void}){
 const reduced=useReducedMotion();
 const node=useRef<HTMLDivElement>(null);
 const callback=useRef(onVisible);
 const fired=useRef(false);
 const frame=useRef<number|null>(null);
 useEffect(()=>{callback.current=onVisible;},[onVisible]);
 const settled=useCallback(()=>{
  if(fired.current||frame.current!==null)return;
  frame.current=requestAnimationFrame(()=>{
   frame.current=requestAnimationFrame(()=>{
    frame.current=null;
    const el=node.current;
    if(fired.current||!el?.isConnected)return;
    fired.current=true;
    el.dataset.tickSettled='true';
    callback.current();
   });
  });
 },[]);
 useEffect(()=>{
  if(reduced)settled();
  return()=>{if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null;};
 },[reduced,settled]);
 return <motion.div ref={node} data-confirmation-tick aria-hidden="true" initial={reduced?false:{opacity:0,scale:.8}} animate={{opacity:1,scale:1}} transition={{duration:reduced?0:.32,ease:'easeOut'}} onAnimationComplete={settled} className={className}>
  <Check size={size} strokeWidth={2.25}/>
 </motion.div>;
}
