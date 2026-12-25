import React, { useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Bike, Eye, EyeOff, Globe, Loader2, ShieldCheck } from 'lucide-react';
import { createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from '@supabase/supabase-js';
import { getFirebaseApp } from '../lib/firebase';
import type { UserVehicle } from '../types';
import { saveRiderProfile, type RiderAccessProfile } from '../services/riderAccessBackend';
import courierPhoto from '../assets/rider-home-courier.webp';

type EntryPage = 'welcome' | 'login' | 'signup';

const primary = 'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-rider-action px-4 py-3 text-sm font-bold text-rider-action-ink transition-colors hover:bg-rider-action-hover disabled:cursor-not-allowed disabled:opacity-60';
const secondary = 'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-[14px] border border-rider-control-border bg-rider-surface px-4 py-3 text-sm font-semibold text-rider-content hover:bg-rider-hover disabled:opacity-60';
const field = 'mt-1.5 block min-h-12 w-full min-w-0 rounded-xl border border-rider-control-border bg-rider-raised px-3.5 py-3 text-base text-rider-content placeholder:text-rider-muted focus:border-rider-action disabled:opacity-60';

function EntryShell({children}:{children:React.ReactNode}) {
  const reduceMotion=useReducedMotion();
  return <div className="min-h-dvh flex items-center justify-center bg-rider-canvas px-4 py-5 text-rider-content font-body sm:py-10">
    <motion.main initial={reduceMotion?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:reduceMotion?0:0.34,ease:'easeOut'}} className="w-full max-w-md space-y-4">
      {children}
    </motion.main>
  </div>;
}
function Wordmark() {
  return <div className="inline-flex items-center gap-2 text-lg font-bold tracking-tight"><Bike aria-hidden="true" strokeWidth={1.9} className="h-6 w-6 text-rider-action" /><span>Local<span className="text-rider-action">Rider</span></span></div>;
}
function Back({onClick,disabled=false}:{onClick:()=>void;disabled?:boolean}) {
  return <button type="button" disabled={disabled} onClick={onClick} className="-ml-2 min-h-11 inline-flex items-center gap-2 rounded-xl px-2 text-sm font-semibold text-rider-secondary hover:text-rider-content disabled:opacity-60"><ArrowLeft aria-hidden="true" className="w-5 h-5" /> Back</button>;
}
function Feedback({message}:{message:string}) {
  return message ? <p role="alert" className="rounded-xl border border-rider-negative/40 bg-rider-negative-bg px-3 py-2.5 text-sm font-medium leading-relaxed text-rider-negative">{message}</p> : null;
}
function authError(error: unknown): string {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  switch (code) {
    case 'auth/invalid-credential': case 'auth/wrong-password': case 'auth/user-not-found': return 'Check your email and password, then try again.';
    case 'auth/email-already-in-use': return 'This email may already have an account. Try signing in instead.';
    case 'auth/weak-password': return 'Choose a stronger password with at least 6 characters.';
    case 'auth/invalid-email': return 'Enter a valid email address.';
    case 'auth/network-request-failed': return 'Check your connection and try again.';
    case 'auth/too-many-requests': return 'Too many attempts. Wait a little and try again.';
    case 'auth/popup-closed-by-user': case 'auth/cancelled-popup-request': return 'Google sign-in was cancelled. Try again when ready.';
    default: return 'We could not confirm your sign-in. Please try again.';
  }
}

export const AuthView = () => {
  const [page,setPage]=useState<EntryPage>('welcome');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [loading,setLoading]=useState<'email'|'google'|null>(null);
  const [error,setError]=useState('');
  const pending=useRef(false);
  const heading=useRef<HTMLHeadingElement>(null);
  const isSignUp=page==='signup';
  const navigate=(next:EntryPage)=>{
    if (pending.current) return;
    setPage(next);setPassword('');setShowPassword(false);setError('');
    requestAnimationFrame(()=>heading.current?.focus());
  };
  const handleAuth=async(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if (pending.current) return;
    if (!navigator.onLine){setError('You are offline. Reconnect and try again.');return;}
    pending.current = true;
    setLoading('email');setError('');
    try {
      const app=getFirebaseApp();if(!app)throw new Error('Authentication unavailable');
      const auth=getAuth(app);
      // Identity first. App's authenticated profile read determines whether step 2 is required.
      // Do not create a profile here while authentication is mounting the profile completion view.
      if(isSignUp) await createUserWithEmailAndPassword(auth,email.trim(),password);
      else await signInWithEmailAndPassword(auth,email.trim(),password);
    } catch (err) {setError(authError(err));}
    finally {pending.current = false;setLoading(null);}
  };
  const google=async()=>{
    if (pending.current) return;
    if(!navigator.onLine){setError('You are offline. Reconnect and try again.');return;}
    pending.current = true;setLoading('google');setError('');
    try{
      const app=getFirebaseApp();if(!app)throw new Error('Authentication unavailable');
      await signInWithPopup(getAuth(app),new GoogleAuthProvider());
    }catch(err){setError(authError(err));}
    finally{pending.current = false;setLoading(null);}
  };

  if(page==='welcome')return <EntryShell>
    <header className="flex items-center"><Wordmark/></header>
    <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] border border-rider-outline bg-rider-surface sm:aspect-[16/10]">
      <img src={courierPhoto} alt="Illustrative bicycle courier on a neighbourhood street" width={560} height={840} className="absolute inset-0 h-full w-full object-cover object-[50%_43%]" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent"/>
    </div>
    <div className="space-y-2">
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-bold leading-tight tracking-tight">Welcome to LocalRider</h1>
      <p className="text-sm font-medium leading-relaxed text-rider-secondary">Get ready to collect and deliver meals in your community.</p>
      <p className="flex items-start gap-2 text-xs font-medium leading-relaxed text-rider-muted"><ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-rider-action"/>Rider approval and service availability are required.</p>
    </div>
    <div className="space-y-2.5">
      <button type="button" onClick={()=>navigate('signup')} className={primary}>Create account <ArrowRight aria-hidden="true" className="w-4 h-4"/></button>
      <button type="button" onClick={()=>navigate('login')} className={secondary}>Sign in</button>
    </div>
  </EntryShell>;

  return <EntryShell>
    <header className="flex flex-wrap items-center justify-between gap-2"><Back disabled={loading!==null} onClick={()=>navigate('welcome')}/><Wordmark/></header>
    <section className="rounded-[20px] border border-rider-outline bg-rider-surface p-4 sm:p-6">
      <div className="mb-5 space-y-2">
        {isSignUp && <div className="space-y-2">
          <p className="text-xs font-semibold text-rider-action">Step 1 of 2 · Account</p>
          <div role="progressbar" aria-label="Account setup progress" aria-valuemin={1} aria-valuemax={2} aria-valuenow={1} className="flex gap-1.5">
            <span className="h-1.5 flex-1 rounded-full bg-rider-action"/><span className="h-1.5 flex-1 rounded-full bg-rider-outline"/>
          </div>
        </div>}
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold tracking-tight">{isSignUp?'Create your account':'Welcome back'}</h1>
        <p className="text-sm text-rider-secondary">{isSignUp?'Create your sign-in first. Add your rider details next.':'Sign in to your rider account.'}</p>
      </div>
      <form onSubmit={handleAuth} aria-busy={loading==='email'} className="space-y-4">
        <div>
          <label htmlFor="rider-email" className="text-sm font-semibold">Email address</label>
          <input id="rider-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} value={email} onChange={e=>setEmail(e.target.value)} disabled={loading!==null} className={field} required/>
        </div>
        <div>
          <label htmlFor="rider-password" className="text-sm font-semibold">Password</label>
          <div className="relative">
            <input id="rider-password" type={showPassword?'text':'password'} autoComplete={isSignUp ? 'new-password' : 'current-password'} value={password} onChange={e=>setPassword(e.target.value)} disabled={loading!==null} minLength={isSignUp?6:undefined} aria-describedby={isSignUp?'rider-password-hint':undefined} className={field+' pr-14'} required/>
            <button aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword} type="button" onClick={()=>setShowPassword(v=>!v)} className="absolute inset-y-0 right-1.5 flex w-11 items-center justify-center rounded-xl text-rider-secondary hover:text-rider-content">
              {showPassword?<EyeOff aria-hidden="true" className="w-5 h-5"/>:<Eye aria-hidden="true" className="w-5 h-5"/>}
            </button>
          </div>
          {isSignUp&&<p id="rider-password-hint" className="mt-1.5 text-xs text-rider-secondary">Use at least 6 characters.</p>}
        </div>
        <Feedback message={error}/>
        <button type="submit" disabled={loading!==null} className={primary}>
          {loading==='email'&&<Loader2 aria-hidden="true" className="w-4 h-4 animate-spin"/>}
          {loading==='email'?(isSignUp?'Creating account…':'Signing in…'):(isSignUp?'Continue':'Sign in')}
        </button>
      </form>
      <div className="flex items-center gap-3 my-5"><span className="h-px flex-1 bg-rider-outline"/><span className="text-xs text-rider-muted">or</span><span className="h-px flex-1 bg-rider-outline"/></div>
      <button type="button" disabled={loading!==null} onClick={()=>void google()} className={secondary}>
        {loading==='google'?<Loader2 aria-hidden="true" className="w-4 h-4 animate-spin"/>:<Globe aria-hidden="true" className="w-5 h-5 text-rider-action"/>} {loading==='google'?'Connecting…':'Continue with Google'}
      </button>
      <button type="button" disabled={loading!==null} onClick={()=>navigate(isSignUp?'login':'signup')} className="min-h-11 w-full mt-2 rounded-xl text-sm font-semibold text-rider-action hover:underline disabled:opacity-60">
        {isSignUp?'Already have an account? Sign in':'New to LocalRider? Create account'}
      </button>
    </section>
  </EntryShell>;
};

export const ProfileCompletionView = ({user,onSaved}:{user:User;onSaved:(profile:RiderAccessProfile)=>void}) => {
  const [fullName,setFullName]=useState(String(user.user_metadata?.full_name||user.user_metadata?.name||''));
  const [phone,setPhone]=useState(String(user.user_metadata?.phone||''));
  const [vehicleType,setVehicleType]=useState<UserVehicle>('Road');
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const pending=useRef(false);
  const submit = async (event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if (pending.current) return;
    if(!fullName.trim()||!phone.trim()){setError('Enter your name and phone number.');return;}
    if(!navigator.onLine){setError('You are offline. Reconnect and try again.');return;}
    pending.current = true;setSaving(true);setError('');
    try{
      const saved=await saveRiderProfile({full_name:fullName.trim(),phone:phone.trim(),vehicle_type: vehicleType});
      onSaved(saved);
    }catch{setError('Your profile was not confirmed. Check your details or connection and try again.');}
    finally{pending.current = false;setSaving(false);}
  };
  const leave=async()=>{
    if(pending.current)return;
    pending.current=true;setSaving(true);setError('');
    try{const app=getFirebaseApp();if(!app)throw new Error('Authentication unavailable');await signOut(getAuth(app));}
    catch{setError('Could not sign out. Try again.');}
    finally{pending.current=false;setSaving(false);}
  };
  return <EntryShell>
    <header className="flex items-center"><Wordmark/></header>
    <section className="rounded-[20px] border border-rider-outline bg-rider-surface p-4 sm:p-6">
      <div className="space-y-2 mb-5">
        <p className="text-xs font-semibold text-rider-action">Step 2 of 2 · Rider profile</p>
        <div role="progressbar" aria-label="Account setup progress" aria-valuemin={1} aria-valuemax={2} aria-valuenow={2} className="flex gap-1.5">
          <span className="h-1.5 flex-1 rounded-full bg-rider-action"/><span className="h-1.5 flex-1 rounded-full bg-rider-action"/>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Your rider details</h1>
        <p className="text-sm text-rider-secondary">Finish your profile so LocalEats can review your account.</p>
      </div>
      <form onSubmit={submit} aria-busy={saving} className="space-y-4">
        <div>
          <label className="text-sm font-semibold" htmlFor="rider-full-name">Full name</label>
          <input id="rider-full-name" autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} required disabled={saving} className={field}/>
        </div>
        <div>
          <label htmlFor="rider-phone" className="text-sm font-semibold">Phone number</label>
          <input id="rider-phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="e.g. 082 123 4567" value={phone} onChange={e=>setPhone(e.target.value)} required disabled={saving} className={field}/>
        </div>
        <div>
          <label htmlFor="rider-vehicle" className="text-sm font-semibold">Transport</label>
          <select id="rider-vehicle" value={vehicleType} onChange={e=>setVehicleType(e.target.value as UserVehicle)} required disabled={saving} className={field}>
            <option value="Road">Road bike</option><option value="MTB">Mountain bike</option><option value="E-Bike">Electric bike</option><option value="Motor">Motorbike</option>
          </select>
        </div>
        <div className="flex items-start gap-2 rounded-xl bg-rider-raised p-3 text-xs leading-relaxed text-rider-secondary"><ShieldCheck aria-hidden="true" className="mt-0.5 w-4 h-4 shrink-0 text-rider-action"/>Approval is required before accepting deliveries.</div>
        <Feedback message={error}/>
        <button type="submit" disabled={saving} className={primary}>{saving?'Saving…':'Save profile'}</button>
      </form>
      <button type="button" disabled={saving} onClick={()=>void leave()} className="min-h-11 mt-2 w-full rounded-xl text-sm font-semibold text-rider-secondary hover:text-rider-content">Sign out</button>
    </section>
  </EntryShell>;
};
