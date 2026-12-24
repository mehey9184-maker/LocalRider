import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';

// Suppress harmless Recharts warning during animations
const originalWarn = console.error;
const originalConsoleWarn = console.warn;

console.error = (...args) => {
  if (typeof args[0] === 'string' && /width\(-?\d+\).*height\(-?\d+\).*should be greater than 0/.test(args[0])) {
    return;
  }
  const isTransient = args.some(arg => {
    if (!arg) return false;
    const msg = typeof arg === 'string' ? arg : (arg instanceof Error ? arg.message : String(arg));
    return /failed to fetch|networkerror|operation timed out|operation timeout|timed out|timeout|jwt expired|refresh token|invalid refresh token|token_not_found/i.test(msg);
  });
  if (isTransient) {
    return;
  }
  originalWarn(...args);
};

console.warn = (...args) => {
  if (typeof args[0] === 'string' && /width\(-?\d+\).*height\(-?\d+\).*should be greater than 0/.test(args[0])) {
    return;
  }
  const isTransient = args.some(arg => {
    if (!arg) return false;
    const msg = typeof arg === 'string' ? arg : (arg instanceof Error ? arg.message : String(arg));
    return /failed to fetch|networkerror|operation timed out|operation timeout|timed out|timeout|jwt expired|refresh token|invalid refresh token|token_not_found/i.test(msg);
  });
  if (isTransient) {
    return;
  }
  originalConsoleWarn(...args);
};

import { ErrorBoundary } from 'react-error-boundary';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { 

  House, ClipboardList, UserRound, ArrowLeft,
  Bike, ShoppingBag,
  Zap, 
  List, 
  Navigation, 
  CheckCircle, 
  ChevronRight,
  MapPin,
  LogOut,
  ArrowRight,
  Globe,
  ShieldAlert,
  QrCode,
  Link2,
  Radar,
  RefreshCw,
  Activity,
  Plus,
  Rocket,
  X,
  HelpCircle,
  Check,
  Trash2,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Battery,
  Sun,
  MessageSquare,
  BellRing,
  Volume2,
  Camera,
  Loader2
} from 'lucide-react';

import 'maplibre-gl/dist/maplibre-gl.css';
import { Toaster, toast } from 'sonner';
import { createRiderReadGate, acceptLocalPosition, shouldWatchRider, shouldRefreshRider, type LocalRiderPosition, riderOrderForView } from './utils/riderRuntimePolicy';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { getErrorMessage } from './lib/errorHandling';
import { getFirebaseApp } from './lib/firebase';
import { User } from '@supabase/supabase-js';
import { RiderProfile, DeliveryOrder, UserVehicle, DeliveryStatus, ShopConnection, AppView } from './types';
import { canToggleRiderAvailability, getRiderVerificationView } from './utils/riderVerification';
import { cn } from './lib/utils';
import { BentoCard } from './components/BentoCard';
import { DeliveryPinModal } from './components/DeliveryPinModal';

import { RiderOffers } from './components/RiderOffers';
import { RiderHistory } from './components/RiderHistory';
import {arrivalProximity,protectedActionCooldownMs} from './utils/riderArrival';
import { DeliveryProgressSteps } from './components/DeliveryProgressSteps';
import { RiderDeliveryDetails } from './components/RiderDeliveryDetails';
import { riderFeeSummary, mustClearRiderReads, merchantNameForOrder, ledgerOrderForView } from './utils/riderOperations';
import { Dashboard } from './components/Dashboard';
import { RiderStateStrip } from './components/RiderStateStrip';
import { riderGpsView, RIDER_TILE_CACHE_NAME, RIDER_TILE_META_NAME } from './utils/riderMapPolicy';
import { getRiderConsoleState, getRiderPrimaryView, canShowRiderHomeMap, getRiderActivePresentation } from './utils/riderConsolePolicy';
import {
  safeJsonParse,
  isTodayLocal,
  useBatteryStatus,
  formatOrderItem
} from './lib/appUtils';
import { QRScanner } from './components/QRScanner';
import { AppMapBackground } from './components/MapboxAppMapBackground';

import { ProfileOnboarding } from './components/ProfileOnboarding';
import { RiderInteractiveTour } from './components/RiderInteractiveTour';
import { OrderChatModal } from './components/OrderChatModal';
import { audioSynth } from './lib/audioSynth';
import { PhoneInput } from './components/PhoneInput';

import {
  claimDeliveryMission,
  completeDelivery,
  fetchAvailableDeliveries,
  fetchRiderDeliveries,
  fetchRiderDelivery,
  markOrderDelivering,
  markOrderPickedUp,
} from './services/riderDeliveryBackend';
import {
  getRiderConnections,
  getRiderProfile,
  requestRiderConnection,
  RiderAccessError,
  saveRiderProfile,
  setRiderAvailability,
  type RiderAccessProfile,
} from './services/riderAccessBackend';
import { OrderTrackingSkeleton, MainBootstrapSkeleton } from './components/ShimmerSkeleton';
import { GlobalLegalModal } from './components/GlobalLegalModal';
import { NetworkHealthIndicator } from './components/NetworkHealthIndicator';


// --- Auth Views ---

// --- UI Helpers ---
const mapFirebaseUser = (firebaseUser: FirebaseUser): User => ({
  id: firebaseUser.uid,
  email: firebaseUser.email,
  phone: firebaseUser.phoneNumber ?? undefined,
  user_metadata: {
    full_name: firebaseUser.displayName ?? undefined,
    name: firebaseUser.displayName ?? undefined,
    phone: firebaseUser.phoneNumber ?? undefined,
  },
} as unknown as User);

const mapAccessProfile = (profile: RiderAccessProfile): RiderProfile => ({
  id: String(profile.id),
  name: profile.full_name.trim() || 'Rider',
  full_name: profile.full_name,
  phone: profile.phone,
  is_online: profile.is_online,
  status: profile.status,
  vehicle_type: profile.vehicle_type,
  verification_status: profile.verification_status,
});

const AuthView = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicleType, setVehicleType] = useState<UserVehicle>('Road');
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const app = getFirebaseApp();
      if (!app) throw new Error('Firebase authentication is unavailable.');
      const auth = getAuth(app);
      if (isSignUp) {
        if (!fullName.trim() || !phone.trim()) throw new Error('Enter your full name and phone number.');
        await createUserWithEmailAndPassword(auth, email.trim(), password);
        try {
          await saveRiderProfile({ full_name: fullName.trim(), phone: phone.trim(), vehicle_type: vehicleType });
          toast.success('Account and rider profile created successfully.');
        } catch (profileError) {
          toast.error(profileError instanceof Error ? profileError.message : 'Account created. Complete your rider profile to continue.');
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        toast.success('Logged in successfully!');
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const app = getFirebaseApp();
      if (!app) throw new Error('Firebase authentication is unavailable.');
      await signInWithPopup(getAuth(app), new GoogleAuthProvider());
      toast.success('Logged in with Google.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-rider-canvas flex flex-col items-center justify-center p-6 text-rider-content font-body relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-zinc-900/40 via-black to-black" />
      
      {/* Dynamic Background Grid Pattern */}
      <div className="absolute inset-0 opacity-[0.03] bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />

      {/* STANDARD RIDER AUTHENTICATION FORM (SINGLE ACCOUNT BOUND) */}
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-xl relative z-10"
        >
          <div className="text-center mb-8 relative">
            <div className="inline-flex p-4 bg-rider-raised rounded-3xl border border-rider-outline mb-6 neon-glow">
              <Bike className="w-10 h-10 text-rider-action" />
            </div>
            <h1 className="text-3xl font-headline font-black tracking-tighter italic uppercase leading-none font-sans">
              Local<span className="text-rider-action">Eats</span><br/>
              <span className="text-lg opacity-50 tracking-wide lowercase italic font-light">{isSignUp ? 'Create your rider account' : 'Rider sign in'}</span>
            </h1>
          </div>

          <BentoCard className="border-rider-outline/50 p-6">
            <form onSubmit={handleAuth} className="space-y-4">
              {isSignUp && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4"
                >
                  <div className="md:col-span-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-rider-action ml-1">Your Full Name</label>
                    <input 
                      type="text" 
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full mt-1 bg-rider-raised border border-rider-outline rounded-xl px-4 py-3 text-sm focus:border-rider-action outline-none transition-all"
                      placeholder="e.g. John Doe"
                      required={isSignUp}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-rider-action ml-1">Your Phone Number</label>
                    <PhoneInput 
                      value={phone}
                      onChange={(val) => setPhone(val)}
                      className="w-full mt-1 bg-rider-raised border border-rider-outline rounded-xl px-4 py-3 text-sm focus:border-rider-action outline-none transition-all font-mono"
                      placeholder="e.g. +27 83 456 7890"
                      required={isSignUp}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase tracking-widest text-rider-action ml-1">Select Your Bicycle / Vehicle</label>
                    <select 
                      value={vehicleType}
                      onChange={(e) => setVehicleType(e.target.value as UserVehicle)}
                      className="w-full mt-1 bg-rider-raised border border-rider-outline rounded-xl px-4 py-3 text-sm focus:border-rider-action outline-none transition-all appearance-none text-rider-action font-bold"
                    >
                      <option value="Road">Road Bike</option>
                      <option value="MTB">Mountain Bike</option>
                      <option value="E-Bike">Electric/E-Bike</option>
                      <option value="Motor">Motorbike</option>
                    </select>
                  </div>
                </motion.div>
              )}

              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-rider-action ml-1">Your Email Address</label>
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full mt-1 bg-rider-raised border border-rider-outline rounded-xl px-4 py-3 text-sm focus:border-rider-action outline-none transition-all"
                  placeholder="e.g. rider@example.com"
                  required
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest text-rider-action ml-1">Your Password</label>
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full mt-1 bg-rider-raised border border-rider-outline rounded-xl px-4 py-3 text-sm focus:border-rider-action outline-none transition-all"
                  placeholder="••••••••"
                  required
                />
              </div>

              <button 
                type="submit" 
                disabled={loading}
                className={cn(
                  "w-full py-4 bg-rider-action text-black font-black uppercase italic tracking-widest rounded-xl transition-all active:scale-95 shadow-[0_0_20px_rgba(245,158,11,0.2)] mt-4 cursor-pointer hover:bg-rider-action-hover font-sans",
                  loading && "opacity-50"
                )}
              >
                {loading ? 'Please wait...' : isSignUp ? 'Create Account & Log In' : 'Log In & Start Delivering'}
              </button>
              {!isSignUp && (
                <p className="mt-4 text-[10px] text-rider-muted text-center uppercase tracking-normal">
                  Enter your details to sign in and trace your drops.
                </p>
              )}
            </form>

            <div className="relative my-8">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-rider-outline"></div>
              </div>
              <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest">
                <span className="bg-rider-surface px-4 text-rider-muted">Quick Options</span>
              </div>
            </div>

            <button 
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-4 bg-rider-raised border border-rider-outline text-rider-content font-black uppercase italic tracking-widest rounded-xl flex items-center justify-center gap-3 active:scale-95 transition-all mb-3 cursor-pointer hover:bg-rider-hover hover:text-white font-sans"
            >
              <Globe className="w-5 h-5 text-rider-action" />
              Sign In with Google
            </button>

            <button 
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="w-full mt-6 text-[10px] font-bold text-rider-muted uppercase tracking-widest hover:text-white transition-colors cursor-pointer"
            >
              {isSignUp ? 'Already have an account? Log in here' : 'New rider? Create an account here'}
            </button>
          </BentoCard>
        </motion.div>
    </div>
  );
};

// --- Main App Views ---

// --- Dashboard Component ---


const ProfileCompletionView = ({
  user,
  onSaved,
}: {
  user: User;
  onSaved: (profile: RiderAccessProfile) => void;
}) => {
  const [fullName, setFullName] = useState(user.user_metadata?.full_name || user.user_metadata?.name || '');
  const [phone, setPhone] = useState(user.user_metadata?.phone || '');
  const [vehicleType, setVehicleType] = useState<UserVehicle>('Road');
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!fullName.trim() || !phone.trim()) {
      toast.error('Enter your full name and phone number.');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveRiderProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        vehicle_type: vehicleType,
      });
      onSaved(saved);
      toast.success('Rider profile saved.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save your rider profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-rider-outline bg-rider-surface p-6 space-y-5">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-rider-action">Profile required</p>
          <h1 className="mt-2 text-2xl font-black uppercase italic">Complete your rider profile</h1>
          <p className="mt-2 text-xs text-rider-secondary">Your Firebase account is signed in. Complete these details before using rider operations.</p>
        </div>
        <label className="block text-xs font-bold text-rider-secondary">Full name
          <input value={fullName} onChange={(event) => setFullName(event.target.value)} required className="mt-2 w-full rounded-xl border border-rider-outline bg-black px-4 py-3 text-sm outline-none focus:border-rider-action" />
        </label>
        <label className="block text-xs font-bold text-rider-secondary">Phone number
          <input value={phone} onChange={(event) => setPhone(event.target.value)} required className="mt-2 w-full rounded-xl border border-rider-outline bg-black px-4 py-3 text-sm outline-none focus:border-rider-action" />
        </label>
        <label className="block text-xs font-bold text-rider-secondary">Vehicle type
          <select value={vehicleType} onChange={(event) => setVehicleType(event.target.value as UserVehicle)} className="mt-2 w-full rounded-xl border border-rider-outline bg-black px-4 py-3 text-sm outline-none focus:border-rider-action">
            <option value="Road">Road</option><option value="MTB">MTB</option><option value="E-Bike">E-Bike</option><option value="Motor">Motor</option>
          </select>
        </label>
        <button type="submit" disabled={saving} className="w-full rounded-xl bg-rider-action py-3 text-sm font-black uppercase text-black disabled:opacity-50">{saving ? 'Saving…' : 'Save rider profile'}</button>
        <button type="button" onClick={() => { const app = getFirebaseApp(); if (app) void firebaseSignOut(getAuth(app)); }} className="w-full py-2 text-xs font-bold text-rider-secondary">Sign out</button>
      </form>
    </div>
  );
};

const ActiveMissionView = React.memo(({ orders, onUpdateStatus, onShowTracking, profile, isHighContrastMode, riderFix, gpsNow, readState, onRefresh, onCheckPosition }: {
  orders: DeliveryOrder[], 
  onUpdateStatus: (id: string, status: DeliveryStatus, deliveryProof?: string) => Promise<boolean>;
  onShowTracking?: (id: string) => void;
  profile?: RiderProfile;
  isHighContrastMode?: boolean;
  riderFix: LocalRiderPosition | null;
  gpsNow: number;
  readState: string;
  onRefresh: ()=>Promise<void>;
  onCheckPosition: ()=>Promise<boolean>;
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [chatOpen,setChatOpen]=useState(false);
  const [checkingLocation,setCheckingLocation]=useState(false);
  const [locationHelp,setLocationHelp]=useState(false);
  const [actionFeedback,setActionFeedback]=useState<{orderId:string;phase:'working'|'done'|'failed';label:string}|null>(null);
  const feedbackLock=useRef(false);
  const feedbackTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const mounted=useRef(true);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(feedbackTimer.current)clearTimeout(feedbackTimer.current);};},[]);
  const protectedAction=async(orderId:string,working:string,success:string,act:()=>Promise<boolean>|boolean)=>{
    if(feedbackLock.current)return;
    feedbackLock.current=true;
    const started=Date.now();
    setActionFeedback({orderId,phase:'working',label:working});
    let ok:boolean;
    try{ok=await act();}catch{ok=false;}
    if(!mounted.current)return;
    setActionFeedback({orderId,phase:ok?'done':'failed',label:ok?success:'Not confirmed'});
    feedbackTimer.current=setTimeout(()=>{feedbackLock.current=false;setActionFeedback(null);},protectedActionCooldownMs(started,Date.now()));
  };

  const reduceMotion = useReducedMotion();
  const toggleSheet = useCallback(() => setSheetOpen(open => !open), []);
  const closeSheet = () => {
    setSheetOpen(false);
    requestAnimationFrame(() => document.getElementById('active-delivery-dock')?.focus());
  };
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [arrivedAtCustomer, setArrivedAtCustomer] = useState<Record<string, boolean>>({});
  const [arrivedAtMerchant, setArrivedAtMerchant] = useState<Record<string, boolean>>({});

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalOrderId, setPinModalOrderId] = useState<string | null>(null);
  const handleCompleteDelivery = async (orderId: string, deliveryProof: string): Promise<boolean> => {
    const confirmed = await onUpdateStatus(orderId, 'delivered', deliveryProof);
    if (!confirmed) return false;
    if ('vibrate' in navigator) navigator.vibrate([150, 100, 150, 100, 200]);
    setShowSuccessOverlay(true);
    audioSynth.playOrderDelivered();
    setTimeout(() => {
      setShowSuccessOverlay(false);
      setArrivedAtCustomer(prev => ({ ...prev, [orderId]: false }));
      setArrivedAtMerchant(prev => ({ ...prev, [orderId]: false }));
    }, 3000);
    return true;
  };


  const displayOrders = orders;
  const currentOrder = displayOrders[activeIndex] || displayOrders[0];
  const isPickedUp = currentOrder?.delivery_status === 'picked_up' || currentOrder?.delivery_status === 'delivering';
  const needsShopArrival=Boolean(currentOrder?.delivery_status==='rider_assigned'&&!arrivedAtMerchant[currentOrder.id]);
  const needsCustomerArrival=Boolean(currentOrder?.delivery_status==='delivering'&&!arrivedAtCustomer[currentOrder.id]);
  const needsArrival=needsShopArrival||needsCustomerArrival;
  const target=needsShopArrival?{latitude:currentOrder?.shop_lat,longitude:currentOrder?.shop_lng}:needsCustomerArrival?{latitude:currentOrder?.lat,longitude:currentOrder?.lng}:null;
  const arrival=arrivalProximity(riderFix,target,gpsNow);
  const arrivalLabel=needsShopArrival?'Arrived at shop':'Arrived at customer';
  const arrivalDestination=needsShopArrival?'shop':'customer';
  const currentFeedback=actionFeedback?.orderId===currentOrder?.id?actionFeedback:null;
  const activeActionLabel=currentFeedback?.label??(needsArrival?arrivalLabel:!isPickedUp?'Confirm pickup':currentOrder?.delivery_status==='picked_up'?'Start delivery':'Confirm delivery');

  const buildNavigationUrl = (originLat: number, originLng: number, destLat: number, destLng: number, vehicleType: string) => {
    let travelMode = 'driving';
    if (vehicleType === 'Road' || vehicleType === 'MTB' || vehicleType === 'E-Bike') travelMode = 'bicycling';
    // Google maps universal link handles two-wheeler mostly as driving or two-wheeler if available
    if (vehicleType === 'Motor') travelMode = 'two-wheeler';
    
    return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destLat},${destLng}&travelmode=${travelMode}`;
  };

  const buildWazeNavigationUrl = (destLat: number, destLng: number) => {
    return `https://waze.com/ul?ll=${destLat},${destLng}&navigate=yes`;
  };

  const handleStartNav = useCallback((e: React.MouseEvent, provider: 'google' | 'waze' = 'google') => {
    e.stopPropagation();
    
    const originLat = riderFix?.latitude;
    const originLng = riderFix?.longitude;
    if (!riderGpsView(riderFix,Date.now()).usable) { toast.error('GPS not current', {description:'Wait for a fresh device location before navigating.'}); return; }
    
    if (!Number.isFinite(originLat) || !Number.isFinite(originLng)) {
      toast.error('Location Unavailable', { description: 'Missing rider coordinates.' });
      return;
    }

    let destLat: number | undefined;
    let destLng: number | undefined;

    if (currentOrder?.delivery_status === 'rider_assigned') {
      destLat = currentOrder.shop_lat;
      destLng = currentOrder.shop_lng;
    } else if (currentOrder?.delivery_status === 'picked_up' || currentOrder?.delivery_status === 'delivering') {
      destLat = currentOrder.lat;
      destLng = currentOrder.lng;
    } else {
      toast.error('Navigation is not available for this delivery right now.');
      return;
    }

    if (!Number.isFinite(destLat) || !Number.isFinite(destLng)) {
      toast.error('Location Unavailable', { description: 'Missing destination coordinates.' });
      return;
    }

    const url = provider === 'waze' 
      ? buildWazeNavigationUrl(destLat, destLng)
      : buildNavigationUrl(originLat, originLng, destLat, destLng, profile?.vehicle_type || 'car');
    
    // Open in new tab/native maps app
    window.open(url, '_blank', 'noreferrer');
  }, [currentOrder, profile, riderFix]);
  if (!currentOrder) return null;

  return (
    <div className="absolute inset-0 flex flex-col pointer-events-none w-full h-full" data-active-map-workspace>
      <DeliveryPinModal key={pinModalOpen ? pinModalOrderId ?? "open" : "closed"}
        isOpen={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        onSubmit={async (proof) => {
          if (!pinModalOrderId) return false;
          const confirmed = await handleCompleteDelivery(pinModalOrderId, proof);
          if (confirmed) setPinModalOpen(false);
          return confirmed;
        }}
      />
      <AnimatePresence>{showSuccessOverlay&&<motion.div initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} role="status" className="absolute inset-0 z-[100] bg-black/95 flex flex-col gap-3 items-center justify-center text-center pointer-events-auto"><CheckCircle className="w-14 h-14 text-rider-positive" aria-hidden="true"/><h2 className="text-2xl font-bold text-white">Delivery confirmed</h2><p className="text-sm text-rider-secondary">Your handover was confirmed by the server.</p></motion.div>}</AnimatePresence>
      {chatOpen&&<OrderChatModal key={currentOrder.id} order={currentOrder} isOpen={true} onClose={()=>setChatOpen(false)} currentRiderId={profile?.id} currentRiderName={profile?.name}/>}
      {/* One local navigation map; no automatic provider iframe. */}
      <div className="absolute inset-0 z-0 bg-rider-raised">
        {riderFix?
          <AppMapBackground isOnline={true} activeOrder={currentOrder} onMapClick={toggleSheet} riderProfileLat={riderFix.latitude} riderProfileLng={riderFix.longitude} riderFix={riderFix} gpsNow={gpsNow} hideNavigationHUD={sheetOpen} highContrast={isHighContrastMode}/>
          :<div className="absolute inset-0 flex items-center justify-center text-rider-secondary text-sm">Device location unavailable</div>}
      </div>

      {/* Map Area placeholder (transparent overlay container) */}
      <div 
        className="flex-1 relative overflow-hidden pointer-events-none group"
      >
        {/* Multi-stop Preview */}
        {displayOrders.length > 1 && (
          <div className="absolute bottom-6 left-6 right-6 pointer-events-none">
            <div className="flex justify-center gap-1">
              {displayOrders.map((_, i) => (
                <div 
                  key={i}
                  className={cn(
                    "h-1 rounded-full transition-all",
                    i === activeIndex ? "bg-rider-action w-8" : "bg-zinc-700 w-4"
                  )} 
                />
              ))}
            </div>
          </div>
        )}

        {/* Need Help & Close Grouped Buttons */}
        <div className="absolute right-3 md:right-6 top-20 z-[70] pointer-events-auto flex flex-col items-center gap-2 md:gap-3.5 max-h-[40vh] overflow-y-auto no-scrollbar py-2">
          <button type="button" onClick={(e)=>handleStartNav(e,localStorage.getItem('localeats_nav_pref')==='waze'?'waze':'google')} disabled={!riderGpsView(riderFix,gpsNow).usable} className="disabled:opacity-50 min-w-11 min-h-11 rounded-full bg-rider-action px-3 flex items-center justify-center gap-2 font-semibold text-sm text-rider-action-ink"><Navigation size={20} strokeWidth={1.9} aria-hidden="true"/>Navigate</button>

        </div>
      </div>

      {!sheetOpen && <button id="active-delivery-dock" type="button" aria-expanded={false} aria-controls="active-delivery-sheet" onClick={toggleSheet}
        className="absolute left-1/2 -translate-x-1/2 bottom-[max(3rem,calc(env(safe-area-inset-bottom)+2rem))] z-[80] pointer-events-auto min-h-12 max-w-[calc(100%_-_1.5rem)] rounded-full border border-amber-500/60 bg-rider-surface/95 px-4 py-2.5 flex items-center gap-2 text-sm font-semibold text-white shadow-xl">
        <span className="active-order-pulse shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex flex-col items-start leading-tight"><span className="whitespace-nowrap">{displayOrders.length === 1 ? 'Active order' : `${displayOrders.length} active orders`}</span><span className="text-[11px] text-rider-secondary">{isPickedUp?'Drop-off':'Pickup'} · #{currentOrder.id.slice(-4).toUpperCase()}</span></span>
        <ChevronUp size={18} className="text-amber-400" aria-hidden="true"/>
      </button>}

      <AnimatePresence>
        {sheetOpen && (
          <motion.div 
            id="active-delivery-sheet"
            aria-label="Active delivery controls"
            role="region"
            initial={{ y: reduceMotion ? 0 : '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: reduceMotion ? 0 : '100%', opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.38, ease: "easeInOut" }}
            className="absolute bottom-0 left-0 right-0 max-w-3xl mx-auto max-h-[66dvh] sm:max-h-[55dvh] overflow-y-auto overscroll-contain bg-rider-surface/95 backdrop-blur-2xl rounded-t-3xl border-t border-rider-outline/80 p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-20px_50px_rgba(0,0,0,0.8)] pointer-events-auto z-50 flex flex-col gap-3"
          >
            <button type="button" aria-label="Hide delivery controls" aria-expanded={true} aria-controls="active-delivery-sheet" onClick={closeSheet}
              className="min-h-11 w-full flex flex-col items-center justify-center gap-1 text-rider-secondary font-semibold text-xs rounded-xl shrink-0 hover:bg-rider-raised">
              <span className="w-10 h-1 bg-zinc-600 rounded-full" aria-hidden="true"/>
              <span className="flex items-center gap-1">Hide controls <ChevronDown size={14} aria-hidden="true"/></span>
            </button>

          {displayOrders.length > 1 && <div className="flex gap-2 flex-wrap">{displayOrders.map((o,idx)=><button key={o.id} type="button" aria-pressed={idx===activeIndex} className={cn("min-h-11 px-3 rounded-full border text-sm font-semibold",idx===activeIndex?"bg-rider-action text-rider-action-ink":"bg-rider-raised border-rider-outline")} onClick={()=>setActiveIndex(idx)}>#{o.id.slice(-4).toUpperCase()}</button>)}</div>}
          <div>
            <p className="text-xs font-semibold text-rider-action">{isPickedUp?'Delivery':'Pickup'}</p>
            <h2 className="text-lg font-semibold text-white break-words">{isPickedUp?'Deliver to customer':currentOrder.restaurant_name || 'Merchant'}</h2>
            <p className="text-sm text-rider-secondary">{currentOrder.delivery_status==='rider_assigned'?'Assigned by LocalEats':currentOrder.delivery_status==='picked_up'?'Pickup confirmed':'Delivery in progress'}</p>
          </div>
          {readState!=='ready'&&<div role="status" className="p-3 rounded-xl bg-rider-warning-bg text-rider-warning text-sm">Connection or delivery status is not verified. <button type="button" className="min-h-11 underline font-semibold" onClick={()=>void onRefresh()}>Refresh delivery</button></div>}
          <DeliveryProgressSteps status={currentOrder.delivery_status} stale={readState!=='ready'}/>
          <button type="button" onClick={()=>setChatOpen(true)} aria-label="Order chat" className="min-h-11 rounded-2xl bg-rider-raised border border-rider-outline px-3 flex items-center gap-2 text-sm font-semibold"><MessageSquare size={20} className="text-rider-action" aria-hidden="true"/> <span className="flex-1 text-left">Chat</span><span className="text-xs text-rider-secondary">3 participants</span><ChevronRight size={17} aria-hidden="true"/></button>
          <RiderDeliveryDetails key={currentOrder.id} order={currentOrder} pickedUp={isPickedUp}/>
          {isPickedUp&&onShowTracking&&<button type="button" className="min-h-11 text-sm text-rider-secondary underline" onClick={()=>onShowTracking(currentOrder.id)}>View tracking details</button>}
          <div className="sticky bottom-0 bg-rider-surface pt-2 space-y-2">
            {needsArrival&&!currentFeedback&&<div className="rounded-xl bg-rider-raised border border-rider-outline p-3">
              <div role="status" className="flex items-start gap-2 text-sm font-semibold">
                <MapPin size={19} className={arrival.kind==='near'?'text-rider-positive shrink-0':'text-rider-warning shrink-0'} aria-hidden="true"/>
                <span>{arrival.kind==='near'?(readState==='ready'?`Near the ${arrivalDestination} · arrival available`:'Nearby · reconnect to confirm'):arrival.kind==='far'?`Approach the ${arrivalDestination}`:arrival.kind==='no-target'?'Destination pin unavailable':arrival.kind==='uncertain'?'GPS accuracy too low for arrival':'Fresh GPS needed'}</span>
              </div>
              {arrival.kind==='far'&&arrival.distanceMeters!==undefined&&<p className="text-xs text-rider-secondary mt-1">About {Math.round(arrival.distanceMeters)} m away · arrival within 20 m</p>}
              {arrival.kind!=='near'&&<div className="flex items-center gap-2 mt-1"><button type="button" className="min-h-11 text-xs font-bold text-rider-action underline disabled:opacity-50" disabled={checkingLocation||readState!=='ready'} onClick={async()=>{setCheckingLocation(true);try{await (arrival.kind==='no-target'?onRefresh():onCheckPosition());}finally{if(mounted.current)setCheckingLocation(false);}}}>{checkingLocation?'Checking…':arrival.kind==='no-target'?'Refresh delivery':'Check location'}</button><button type="button" className="min-h-11 text-xs font-semibold text-rider-secondary underline" aria-expanded={locationHelp} onClick={()=>setLocationHelp(v=>!v)}>GPS help</button></div>}
              {locationHelp&&arrival.kind!=='near'&&<p className="text-xs text-rider-secondary">Check location permissions, move safely into an open area, or contact the shop/customer. If the pin is wrong, a verified manual arrival recovery is required; do not mark handover as complete.</p>}
            </div>}
            {(!needsArrival||arrival.kind==='near'||currentFeedback)&&<motion.button
              type="button" disabled={readState!=='ready'||Boolean(actionFeedback)} aria-label={activeActionLabel} aria-busy={currentFeedback?.phase==='working'}
              whileTap={reduceMotion?undefined:{scale:0.97}} transition={{duration:0.18}}
              className={cn(
                "disabled:opacity-80 w-full min-h-14 py-4 rounded-2xl text-sm font-bold uppercase tracking-wide font-headline transition-colors duration-300 flex items-center justify-center gap-2",
                currentFeedback?.phase==='done'?"bg-rider-positive text-black":currentFeedback?.phase==='failed'?"bg-rider-negative-bg text-rider-negative border border-rider-negative/40":"bg-rider-action hover:bg-rider-action-hover text-rider-action-ink border border-rider-action shadow-sm"
              )}
              onClick={async () => {
                if(readState!=='ready'||feedbackLock.current)return;
                const orderId=currentOrder.id;
                if(needsArrival){
                  if(arrivalProximity(riderFix,target,Date.now()).kind!=='near')return;
                  await protectedAction(orderId,'Checking location…','Arrival noted',()=>{
                    if(needsShopArrival)setArrivedAtMerchant(prev=>({...prev,[orderId]:true}));
                    else setArrivedAtCustomer(prev=>({...prev,[orderId]:true}));
                    audioSynth.playArrivedDestination();
                    toast.info('Arrival noted on this device. Confirm handover separately.');
                    return true;
                  });
                }else if(!isPickedUp&&arrivedAtMerchant[orderId]){
                  await protectedAction(orderId,'Confirming pickup…','Pickup confirmed',async()=>{
                    if('vibrate' in navigator)navigator.vibrate([100,50,100]);
                    const confirmed=await onUpdateStatus(orderId,'picked_up');
                    if(confirmed)audioSynth.playArrivedDestination();
                    return confirmed;
                  });
                }else if(currentOrder.delivery_status==='picked_up'){
                  await protectedAction(orderId,'Starting delivery…','Delivery started',()=>onUpdateStatus(orderId,'delivering'));
                }else if(arrivedAtCustomer[orderId]){
                  setPinModalOrderId(orderId);setPinModalOpen(true);
                }
              }}>
              {currentFeedback?.phase==='working'?<Loader2 className={cn('size-5',!reduceMotion&&'animate-spin')} aria-hidden="true"/>:currentFeedback?.phase==='done'?<CheckCircle size={20} aria-hidden="true"/>:currentFeedback?.phase==='failed'?<ShieldAlert size={19} aria-hidden="true"/>:needsArrival?<MapPin size={20} aria-hidden="true"/>:!isPickedUp?<ShoppingBag size={20} aria-hidden="true"/>:<Navigation size={19} aria-hidden="true"/>}
              <span role="status">{activeActionLabel}</span>
            </motion.button>}
          </div>
        </motion.div>
        )}
      </AnimatePresence>


  </div>
  );
});





// --- Settings View Helpers (Imported) ---

interface SettingToggleProps {
  icon: React.ElementType;
  iconColor?: string;
  title: string;
  description: string;
  isActive: boolean;
  onToggle: () => void;
  activeColorClass?: string;
}

const SettingToggle = React.memo(({ 
  icon: Icon, 
  iconColor = "text-rider-secondary",
  title, 
  description, 
  isActive, 
  onToggle, 
  activeColorClass = "bg-rider-action"
}: SettingToggleProps) => (
  <div className="flex items-center justify-between">
    <div className="flex items-center gap-3">
      <div className="p-2 bg-rider-hover rounded-xl">
        <Icon size={22} strokeWidth={1.9} aria-hidden="true" className={iconColor} />
      </div>
      <div className="flex flex-col">
        <span className="text-sm font-semibold text-rider-content font-sans">{title}</span>
        <span className="text-xs text-rider-secondary font-sans mt-0.5">{description}</span>
      </div>
    </div>
    <button type="button" role="switch" aria-label={title} aria-checked={isActive}
      onClick={onToggle} className="min-w-12 min-h-11 flex items-center shrink-0">
      <span aria-hidden="true" className={cn("relative w-12 h-6 rounded-full border transition-colors",isActive?activeColorClass+" border-rider-action":"bg-rider-hover border-rider-control-border")}>
        <span className={cn("w-5 h-5 rounded-full absolute top-[1px] transition-transform",isActive?"translate-x-[25px] left-[1px] bg-rider-action-ink":"translate-x-0 left-[1px] bg-rider-secondary")}/>
      </span>
    </button>
  </div>
));

const ProfileView = React.memo(({ 
  profile, 
  connections,
  workingArea,
  onSaveWorkingArea,
  onUpdateVehicle, 
  onLogout, 
  onPair, 
  onBack, 
  isEcoMode, 
  onToggleEcoMode, 
  isHighContrastMode, 
  onToggleHighContrastMode,
  notificationTitle,
  onUpdateNotificationTitle,
  notificationBody,
  onUpdateNotificationBody,
  onShowOnboarding,
  onShowLegal,
  onClearCache
}: { 
  profile: RiderProfile,
  workingArea:string,
  onSaveWorkingArea:(area:string)=>void,
  connections: ShopConnection[],
  onUpdateVehicle: (v: UserVehicle) => void,
  onLogout: () => void,
  onPair: (code?: string) => void,
  onBack: () => void,
  isEcoMode: boolean,
  onToggleEcoMode: () => void,
  isHighContrastMode: boolean,
  onToggleHighContrastMode: () => void,
  notificationTitle: string,
  onUpdateNotificationTitle: (title: string) => void,
  notificationBody: string,
  onUpdateNotificationBody: (body: string) => void,
  onShowOnboarding?: () => void,
  onShowLegal?: () => void,
  onClearCache?: () => void
}) => {
  const [cachedTileCount,setCachedTileCount]=useState<number|null>(null);
  const [areaDraft,setAreaDraft]=useState(workingArea);
  const [forceOffline,setForceOffline]=useState(()=>localStorage.getItem('localeats_force_offline')==='true');
  const { level: batteryLevel, charging: batteryCharging } = useBatteryStatus();
  const updateCacheMetrics=useCallback(async()=>{
    if(!('caches' in window))return;
    try {
      const cache=await caches.open(RIDER_TILE_CACHE_NAME);
      const keys=await cache.keys();setCachedTileCount(keys.length);
    } catch {setCachedTileCount(null);}
  },[]);
  useEffect(()=>{const timer=setTimeout(()=>void updateCacheMetrics(),0);return()=>clearTimeout(timer);},[updateCacheMetrics]);
  const toggleForceOffline=()=>{
    const next=!forceOffline;setForceOffline(next);localStorage.setItem('localeats_force_offline',String(next));
    window.dispatchEvent(new Event('storage'));
    toast.info(next?'Cached map only. Coverage may be incomplete.':'Live map requests enabled.');
  };
  const clearMapCache=async()=>{
    try {
      if(!('caches' in window))return;
      await Promise.all([caches.delete(RIDER_TILE_CACHE_NAME),caches.delete(RIDER_TILE_META_NAME),caches.delete('localeats-map-tiles-v1')]);
      setCachedTileCount(0);toast.success('Saved map tiles cleared');
    } catch {toast.error('Could not clear map tiles');}
  };
  const [licensePlate, setLicensePlate] = useState(() => localStorage.getItem(`localeats_plate_${profile.id}`) || '');
  const [vehicleDetails, setVehicleDetails] = useState(() => localStorage.getItem(`localeats_vehDetail_${profile.id}`) || '');
  const [showLicenseSaved, setShowLicenseSaved] = useState(false);

  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'identity' | 'settings'>('overview');

  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);

  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const uploadingAvatar = false;
  const avatarFileRef = useRef<HTMLInputElement | null>(null);

  const saveSpecs = () => {
    localStorage.setItem(`localeats_plate_${profile.id}`, licensePlate);
    localStorage.setItem(`localeats_vehDetail_${profile.id}`, vehicleDetails);
    setShowLicenseSaved(true);
    toast.success("Vehicle notes saved on this device", {
      description: `Plate: ${licensePlate || 'None'} • Details: ${vehicleDetails || 'None'}`
    });
    setTimeout(() => {
      setShowLicenseSaved(false);
    }, 2000);
  };

  const runDiagnostics = async () => {
    setPinging(true); setPingResult(null);
    const start = performance.now();
    try {
      const verified = await getRiderProfile();
      if (String(verified.id) !== profile.id) throw new Error('Rider identity changed.');
      setPingResult(Math.max(1, Math.round(performance.now() - start)));
      toast.success('Rider profile verified by LocalEats.');
    } catch { toast.error('Could not verify your connection.'); }
    finally { setPinging(false); }
  };

  return (
    <div className="px-3 xs:px-4 sm:px-6 py-4 xs:py-6 space-y-6 pb-28 xs:pb-32 sm:pb-36 max-w-5xl mx-auto w-full">
      <div className="flex items-center justify-between pt-1 w-full">
        <button 
          onClick={onBack}
          className="p-2 -ml-2 rounded-xl text-rider-muted hover:text-white transition-colors"
        >
          <ArrowRight className="w-5 h-5 rotate-180" />
        </button>
        <div className="flex items-center gap-3">
          {batteryLevel !== null && (
            <div 
              className={cn(
                "flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs font-mono font-bold transition-all border",
                batteryLevel < 20 && !batteryCharging
                  ? "bg-red-500/10 border-red-500/30 text-red-500 animate-pulse" 
                  : "bg-rider-raised/80 border-rider-outline text-rider-secondary"
              )}
              title={batteryCharging ? "Charging" : `Battery: ${batteryLevel}%`}
            >
              <div className="relative w-4 h-2 border border-current rounded-[1px] flex items-center p-[1px]">
                <div 
                  className={cn(
                    "h-full rounded-[0.5px] transition-all",
                    batteryLevel < 20 && !batteryCharging ? "bg-red-500 animate-pulse" : batteryCharging ? "bg-emerald-400" : "bg-zinc-400"
                  )} 
                  style={{ width: `${batteryLevel}%` }} 
                />
              </div>
              <span className="text-[9px] font-bold font-mono">{Math.round(batteryLevel)}%</span>
              {batteryCharging && <span className="text-[8px] text-rider-positive">⚡</span>}
            </div>
          )}
          <NetworkHealthIndicator onRefreshOrders={onClearCache} />
          <button 
            onClick={onLogout}
            className="text-[10px] font-black uppercase text-red-500/80 border border-red-500/20 px-4 py-2 rounded-xl bg-red-500/5 active:scale-95 transition-all"
          >
            Logout
          </button>
        </div>
      </div>

      <header className="flex flex-col items-center pb-6 text-center">
        <div className="relative mb-6">
          <div className="w-28 h-28 rounded-[2.5rem] bg-rider-raised border-2 border-rider-outline flex items-center justify-center p-1.5 glow ring-4 ring-rider-action/5 relative group overflow-hidden">
            {uploadingAvatar ? (
              <div className="flex flex-col items-center justify-center gap-1">
                <Loader2 className="w-7 h-7 text-rider-action animate-spin" />
                <span className="text-[8px] font-black uppercase text-amber-400 tracking-wider">Compressing</span>
              </div>
            ) : profile.photo_url ? (
              <img 
                src={profile.photo_url} 
                className="w-full h-full object-cover rounded-[2rem] group-hover:scale-105 transition-transform duration-300 animate-fade-in" 
                alt="Profile" 
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="text-5xl font-headline font-black italic text-rider-action">{profile.name ? profile.name[0].toUpperCase() : 'R'}</div>
            )}

            <button
              type="button"
              onClick={() => avatarFileRef.current?.click()}
              disabled={uploadingAvatar}
              title="Upload Profile Picture (<200KB max)"
              className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1 text-amber-400 font-black text-[9px] uppercase tracking-wider cursor-pointer rounded-[2rem]"
            >
              <Camera className="w-6 h-6 text-rider-action" />
              <span>Update Photo</span>
            </button>
          </div>

          <input
            ref={avatarFileRef}
            type="file"
            accept="image/*"
            capture="user"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.[0]) {
                toast.info('Profile photo saving is parked until an authoritative Rider API is available.');
              }
              e.target.value = '';
            }}
          />


        </div>

        <h2 className="text-4xl font-headline font-black italic text-white uppercase tracking-tight leading-none mb-1 items-center flex gap-3">
          {profile.name}

        </h2>

        <button
          type="button"
          onClick={() => avatarFileRef.current?.click()}
          disabled={uploadingAvatar}
          className="mb-2 text-[9px] font-black uppercase text-amber-400 hover:text-amber-300 border border-amber-500/30 hover:border-amber-500/60 bg-amber-500/10 px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
        >
          <Camera className="w-3.5 h-3.5" />
          {uploadingAvatar ? 'Compressing (<200KB)...' : 'Update Profile Photo'}
        </button>
        <div className="flex items-center gap-3">
           <p className="text-[10px] text-rider-muted font-black uppercase tracking-widest">{getRiderVerificationView(profile.verification_status).title}</p>
        </div>
      </header>

      {/* Tabs */}
      <div className="flex bg-black/40 p-1.5 rounded-2xl mb-6 shadow-inner border border-zinc-900/50 max-w-sm mx-auto overflow-x-auto no-scrollbar">
        {(['overview', 'identity', 'settings'] as const).map(tab => (
          <button
            key={tab} type="button" aria-pressed={activeTab===tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "flex-1 min-h-11 px-3 text-xs font-semibold capitalize rounded-xl transition-colors whitespace-nowrap",
              activeTab === tab 
                ? "bg-rider-raised text-rider-action shadow-[0_4px_15px_rgba(0,0,0,0.5)] border border-rider-outline"
                : "text-rider-muted hover:text-rider-secondary"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-6 animate-fade-in">



      {/* Fleet Configuration (Gated residential access identification specs solved!) */}
      <section className="space-y-4">
        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-rider-muted ml-1">Fleet Configuration</h3>
        <BentoCard className="bg-rider-raised border-rider-outline p-5 space-y-5">
           <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-rider-secondary">Vehicle Type</span>
              <span className="px-2 py-0.5 bg-rider-action/10 text-rider-action text-[9px] font-black uppercase rounded border border-rider-action/20">Active</span>
           </div>
           
           <div className="grid grid-cols-2 gap-2">
              {(['Road', 'MTB', 'E-Bike', 'Motor'] as UserVehicle[]).map(v => (
                <button
                  key={v}
                  onClick={() => onUpdateVehicle(v)}
                  className={cn(
                    "flex items-center justify-center gap-2 px-4 py-3 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95",
                    profile.vehicle_type === v 
                      ? "bg-rider-action text-rider-action-ink border-rider-action shadow-[0_0_20px_rgba(245,158,11,0.2)]"
                      : "bg-black/40 text-rider-muted border-rider-outline/50 hover:border-rider-control-border"
                  )}
                >
                   {v === 'Motor' && <Rocket size={12} />}
                   {v === 'E-Bike' && <Zap size={12} />}
                   {v === 'Road' && <Bike size={12} />}
                   {v === 'MTB' && <Bike size={12} />}
                   {v}
                </button>
              ))}
           </div>

           {/* Dynamic Vehicle Identification Specs for Security Gates & Customers */}
           <div className="border-t border-zinc-950 pt-4 space-y-4">
             <div className="flex items-center justify-between">
               <span className="text-[9px] font-black uppercase tracking-widest text-rider-secondary">Security Gate Identification</span>
               {showLicenseSaved ? (
                 <span className="text-[8px] font-black text-rider-positive uppercase tracking-widest flex items-center gap-1 bg-emerald-950/20 border border-emerald-500/20 px-2 py-0.5 rounded-lg animate-fade-in animate-pulse">
                   <Check className="w-2.5 h-2.5" /> Specs Locked
                 </span>
               ) : (
                 <span className="text-[8px] font-bold text-zinc-650 uppercase tracking-widest">Instant local update</span>
               )}
             </div>

             <div className="grid grid-cols-2 gap-3">
               <div className="space-y-1.5 text-left">
                 <label className="text-[8px] font-black uppercase text-rider-muted tracking-widest block font-sans">License Plate ID</label>
                 <input 
                   type="text"
                   value={licensePlate}
                   onChange={e => {
                     setLicensePlate(e.target.value.toUpperCase());
                   }}
                   onBlur={saveSpecs}
                   placeholder="e.g. CZ 99 GP"
                   className="w-full bg-black/65 border border-rider-outline px-3.5 py-2.5 rounded-xl text-xs font-mono text-white placeholder-zinc-800 outline-none focus:border-rider-action transition-colors"
                 />
               </div>

               <div className="space-y-1.5 text-left">
                 <label className="text-[8px] font-black uppercase text-rider-muted tracking-widest block font-sans">Vehicle Make / Color</label>
                 <input 
                   type="text"
                   value={vehicleDetails}
                   onChange={e => {
                     setVehicleDetails(e.target.value);
                   }}
                   onBlur={saveSpecs}
                   placeholder="e.g. White Yamaha NMAX"
                   className="w-full bg-black/65 border border-rider-outline px-3.5 py-2.5 rounded-xl text-xs text-white placeholder-zinc-800 outline-none focus:border-rider-action transition-colors"
                 />
               </div>
             </div>
             
             <button
               onClick={saveSpecs}
               className="w-full py-2.5 bg-rider-surface hover:bg-rider-hover border border-rider-outline text-[10px] font-black text-rider-secondary uppercase tracking-widest rounded-xl transition-colors active:scale-95"
             >
               Save device notes
              </button>
            </div>
          </BentoCard>
        </section>

        </div>
      )}

      {activeTab === 'identity' && (
        <div className="space-y-6 animate-fade-in">
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-zinc-200">Rider identity</h3>
            <p className="text-xs text-rider-secondary">Use a six-digit shop code provided by the merchant. Pairing stays pending until approved.</p>
          </section>
      {/* Store Connections */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-rider-muted">Preferred Shop Connections (optional)</h3>
          <button 
            onClick={() => onPair()}
            className="flex items-center gap-2 text-[10px] font-black uppercase text-rider-action border border-rider-action/30 px-4 py-2 rounded-2xl bg-rider-action/5 active:scale-95 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Link Preferred Shop
          </button>
        </div>
        
        {connections.length === 0 ? (
          <BentoCard className="p-8 border-dashed border-rider-outline bg-transparent text-center">
            <Link2 className="w-8 h-8 mx-auto mb-3 text-zinc-650" />
            <p className="text-[10px] font-bold uppercase tracking-widest text-rider-muted mb-4">No preferred shop connection</p>
            <p className="text-xs text-rider-muted max-w-[200px] mx-auto leading-relaxed font-sans">
              Shop pairing is optional for platform verification and going online. Connected-shop deliveries remain available where supported.
            </p>
          </BentoCard>
        ) : (
          <div className="space-y-2">
            {connections.map(conn => (
                <div 
                  key={String(conn.id)}
                  className="w-full min-h-[60px] px-4 py-3 rounded-xl flex items-center justify-between bg-rider-raised border border-rider-outline"
                >
                  <div className="flex items-center justify-start gap-3 flex-1 min-w-0">
                    <div className="flex items-center justify-center shrink-0">
                      <Globe className={cn("w-6 h-6", conn.status === 'approved' ? "text-rider-positive" : conn.status === 'pending' ? "text-rider-action" : "text-red-500")} />
                    </div>
                    <div className="flex flex-col items-start leading-[1.2] truncate w-full">
                      <span className="text-[16px] font-sans font-medium tracking-normal truncate w-full text-white">
                        {conn.shop.name || `Merchant ${String(conn.shop.id).slice(0, 4)}`}
                      </span>
                      <div className="flex items-center gap-2 mt-0.5">
                         <span className={cn("text-[13px] font-sans tracking-normal", conn.status === 'approved' ? "text-rider-positive" : conn.status === 'pending' ? "text-amber-400" : "text-red-400")}>
                           {conn.status === 'approved' ? 'Approved / Connected' : conn.status === 'pending' ? 'Waiting for merchant approval' : 'Rejected / Revoked'}
                         </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right pl-3 shrink-0">
                    <span className="text-[9px] font-black uppercase tracking-wider text-rider-muted">Requested</span>
                    <p className="text-[10px] text-rider-secondary">{new Date(conn.created_at).toLocaleDateString('en-ZA')}</p>
                  </div>
                </div>
            ))}
            <p className="px-1 text-[10px] text-rider-muted">Merchant controls revocation during the pilot.</p>
          </div>
        )}
      </section>
      </div>
      )}

      {activeTab === 'settings' && (
        <div className="space-y-6 animate-fade-in">

      {/* System Settings */}
      <section className="space-y-4">
        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-rider-muted ml-1">Device Settings</h3>
        <div className="bg-rider-raised border border-rider-outline rounded-[2rem] p-5 space-y-4">
          <SettingToggle 
            icon={Battery} 
            iconColor="text-rider-secondary"
            title="Battery Saver Mode"
            description="Dims screen & limits background updates"
            isActive={isEcoMode}
            onToggle={onToggleEcoMode}
            activeColorClass="bg-rider-action"
          />

          <div className="h-px bg-rider-hover w-full" />

          <SettingToggle 
            icon={Sun} 
            iconColor="text-rider-secondary"
            title="High Contrast Day Mode"
            description="Increases map visibility under sunlight"
            isActive={isHighContrastMode}
            onToggle={onToggleHighContrastMode}
            activeColorClass="bg-rider-action"
          />
          
          <div className="h-px bg-rider-hover w-full" />

          <SettingToggle 
            icon={Volume2} 
            iconColor="text-rider-secondary"
            title="Alert Sounds & Voice"
            description="Audio feedback and vocal announcements"
            isActive={localStorage.getItem('localeats_muted') !== 'true'}
            onToggle={() => {
              const isMuted = localStorage.getItem('localeats_muted') === 'true';
              localStorage.setItem('localeats_muted', (!isMuted).toString());
              toast.success(isMuted ? "Sound and Voice enabled" : "Sound muted");
              window.dispatchEvent(new Event('storage'));
            }}
            activeColorClass="bg-rider-action"
          />

          <div className="h-px bg-rider-hover w-full" />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-rider-hover rounded-xl">
                <Navigation size={22} strokeWidth={1.9} aria-hidden="true" className="text-rider-secondary" />
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-white font-sans">Default Navigation</span>
                <span className="text-[10px] text-rider-muted font-sans mt-0.5">Launch maps for order drop-offs</span>
              </div>
            </div>
            <select
              value={localStorage.getItem('localeats_nav_pref') || 'google'}
              onChange={(e) => {
                localStorage.setItem('localeats_nav_pref', e.target.value);
                toast.success(`Navigation set to ${e.target.value === 'waze' ? 'Waze' : 'Google Maps'}`);
                window.dispatchEvent(new Event('storage'));
              }}
              className="bg-rider-hover text-xs font-bold text-white border border-rider-control-border rounded-xl px-3 py-2 outline-none focus:border-rider-action"
            >
              <option value="google">Google Maps</option>
              <option value="waze">Waze</option>
            </select>
          </div>

        </div>
      </section>

      <section className="space-y-3" aria-label="Working area and offline maps">
        <h3 className="text-sm font-semibold text-rider-content">Working area</h3>
        <div className="bg-rider-surface border border-rider-outline rounded-2xl p-4 space-y-3">
          <p className="text-sm text-rider-secondary">Choose where you usually work. This saves your preference on this device; it does not download maps yet.</p>
          <label htmlFor="rider-working-area" className="block text-xs font-semibold text-rider-content">Area</label>
          <input id="rider-working-area" maxLength={60} value={areaDraft} onChange={e=>setAreaDraft(e.target.value)} list="rider-work-area-options" placeholder="e.g. Ivory Park" className="min-h-11 w-full rounded-xl bg-rider-raised border border-rider-control-border px-3 text-sm text-rider-content"/>
          <datalist id="rider-work-area-options"><option value="Ivory Park"/><option value="Tembisa"/><option value="Kaalfontein"/></datalist>
          <button type="button" className="min-h-11 rounded-xl bg-rider-action text-rider-action-ink px-4 font-semibold text-sm" onClick={()=>{onSaveWorkingArea(areaDraft.trim());toast.success('Working area saved');}}>Save area</button>
          <div className="border-t border-rider-outline pt-3 space-y-2">
            <SettingToggle icon={MapPin} title="Cached map only" description="Use already viewed map tiles. Missing roads may be blank." isActive={forceOffline} onToggle={toggleForceOffline}/>
            <p className="text-xs text-rider-secondary">{cachedTileCount===null?'Cache count unavailable':`${cachedTileCount} saved tile entries`} · not a guarantee of area coverage.</p>
            <button type="button" onClick={()=>void clearMapCache()} className="min-h-11 text-sm font-semibold text-rider-negative inline-flex items-center gap-2"><Trash2 size={18} aria-hidden="true"/>Clear map tiles</button>
            <p className="text-xs text-rider-secondary">Offline area packs and road directions need a licensed map source and verified routing service. Direct lines are not directions.</p>
          </div>
        </div>
      </section>

      {/* Support & Privacy Section */}
      <section className="space-y-4">
        <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-rider-muted ml-1">Support & Privacy</h3>
        <div className="bg-rider-raised border border-rider-outline rounded-[2rem] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-zinc-850 rounded-xl text-rider-action">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold text-white font-sans">Operator Manual & Tour</span>
                <span className="text-[10px] text-rider-muted font-sans mt-0.5 leading-tight">View system documentation and complete the user tour</span>
              </div>
            </div>
            <button 
              onClick={onShowOnboarding}
              className="px-4.5 py-2.5 bg-zinc-850 hover:bg-rider-hover text-[10px] font-black uppercase text-rider-action rounded-xl active:scale-95 transition-all shrink-0 font-bold"
            >
              Open Guide
            </button>
          </div>

          <div className="h-px bg-rider-hover/80 w-full" />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-zinc-850 rounded-xl text-rider-secondary">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="flex flex-col text-left">
                <span className="text-xs font-bold text-white font-sans">POPIA & Legal Compliance</span>
                <span className="text-[10px] text-rider-muted font-sans mt-0.5 leading-tight">Review personal data usage and regulatory terms</span>
              </div>
            </div>
            <button 
              onClick={onShowLegal}
              className="px-4.5 py-2.5 bg-zinc-850 hover:bg-rider-hover text-[10px] font-black uppercase text-rider-secondary hover:text-white rounded-xl active:scale-95 transition-all shrink-0 font-bold"
            >
              View Legal
            </button>
          </div>
        </div>
      </section>

      {/* Advanced Settings Toggle */}
      <button
        onClick={() => setShowAdvancedSettings(!showAdvancedSettings)}
        className="w-full bg-rider-raised border border-rider-outline rounded-[2rem] p-4 flex items-center justify-between text-left hover:border-zinc-750 transition-colors mt-8"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 bg-rider-hover rounded-xl">
            <SlidersHorizontal className="w-5 h-5 text-rider-secondary" />
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.1em] text-white">Advanced Tools</p>
            <p className="text-[8.5px] font-black uppercase text-rider-muted tracking-widest mt-0.5">Diagnostics, Map Cache, Deactivation</p>
          </div>
        </div>
        <ChevronRight className={cn("w-4 h-4 text-rider-muted transition-transform duration-200", showAdvancedSettings ? "rotate-90 text-rider-secondary" : "")} />
      </button>

      {showAdvancedSettings && (
        <div className="space-y-6 animate-fade-in mt-4">
          
          {/* Dynamic Customizable Notifications */}
          <section className="space-y-4">
            <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-rider-muted ml-1">Order Alert Customization</h3>
            <div className="bg-rider-raised border border-rider-outline rounded-[2rem] p-5 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-rider-action shrink-0">
                  <BellRing className="w-5 h-5 shrink-0" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-widest text-rider-action font-headline italic">Dynamic Notification Swapper</h4>
                  <p className="text-[10px] text-rider-secondary mt-0.5 leading-relaxed font-sans font-semibold">
                    Swap the system's dispatch announcements dynamically.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 text-left">
                  <label htmlFor="custom-noti-title" className="text-[8px] font-black uppercase text-rider-muted tracking-widest block font-sans">Notification Title</label>
                  <input 
                    id="custom-noti-title"
                    type="text" 
                    value={notificationTitle}
                    onChange={e => onUpdateNotificationTitle(e.target.value)}
                    placeholder="e.g. New Order"
                    className="w-full bg-black/65 border border-rider-outline px-3.5 py-2.5 rounded-xl text-xs text-white placeholder-zinc-800 outline-none focus:border-rider-action transition-colors font-sans font-bold"
                  />
                </div>
                <div className="space-y-1.5 text-left">
                  <label htmlFor="custom-noti-desc" className="text-[8px] font-black uppercase text-rider-muted tracking-widest block font-sans">Notification Body / Desc</label>
                  <input 
                    id="custom-noti-desc"
                    type="text" 
                    value={notificationBody}
                    onChange={e => onUpdateNotificationBody(e.target.value)}
                    placeholder="e.g. A new order is available in your area."
                    className="w-full bg-black/65 border border-rider-outline px-3.5 py-2.5 rounded-xl text-xs text-white placeholder-zinc-800 outline-none focus:border-rider-action transition-colors font-sans"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-2">
                <button
                  onClick={() => {
                    if ('vibrate' in navigator) {
                      navigator.vibrate(100);
                    }
                    toast(notificationTitle, { 
                      description: notificationBody,
                      duration: 5000,
                      icon: <Zap className="w-4 h-4 text-rider-action" />,
                      style: { background: '#050505', color: '#f59e0b', border: '1px solid #f59e0b', textTransform: 'uppercase', fontStyle: 'italic', fontWeight: 900 }
                    });
                  }}
                  className="flex-1 py-2.5 bg-rider-action hover:bg-amber-600 text-black text-[10px] font-black uppercase tracking-widest rounded-xl transition-all active:scale-95 text-center flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" /> Test Custom Notification
                </button>
                <button
                  onClick={() => {
                    onUpdateNotificationTitle('New Order');
                    onUpdateNotificationBody('A new order is available in your area.');
                    toast.success('Reset notifications to default templates');
                  }}
                  className="px-4 py-2.5 bg-rider-surface hover:bg-rider-hover border border-rider-outline text-[10px] font-black text-rider-secondary uppercase tracking-widest rounded-xl transition-colors active:scale-[0.97]"
                >
                  Reset Default
                </button>
              </div>

            </div>
          </section>

          {/* System Diagnostics & Bypass Hotlines */}
          <section className="space-y-3">
            <button
              onClick={() => setShowDiagnostics(!showDiagnostics)}
              className="w-full bg-rider-raised border border-rider-outline rounded-2xl p-4 flex items-center justify-between text-left hover:border-zinc-750 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Activity className="w-5 h-5 text-rider-info" />
                <div>
                  <p className="text-[11px] font-black uppercase tracking-[0.1em] text-white">System Diagnostics & Dispatch Comms</p>
                  <p className="text-[8.5px] font-black uppercase text-rider-muted tracking-widest mt-0.5">Bypass Support Hotlines</p>
                </div>
              </div>
              <ChevronRight className={cn("w-4 h-4 text-rider-muted transition-transform duration-200", showDiagnostics ? "rotate-90 text-rider-info" : "")} />
            </button>

            <AnimatePresence>
              {showDiagnostics && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden"
                >
                  <div className="bg-rider-surface border border-zinc-900 rounded-[2rem] p-5 space-y-4">
                    <div className="bg-rider-raised/60 p-4 rounded-2xl border border-rider-outline space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] font-black uppercase text-rider-secondary tracking-widest flex items-center gap-1.5">
                          <Radar className="w-3.5 h-3.5 text-rider-action" /> Network Signal Analyzer
                        </span>
                        <button
                          onClick={runDiagnostics}
                          disabled={pinging}
                          className="px-2.5 py-1 bg-cyan-950 text-rider-info hover:text-white border border-cyan-800/30 text-[8px] font-black uppercase rounded shadow-md font-mono transition-all"
                        >
                          {pinging ? "PINGING..." : "PING TEST"}
                        </button>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-black/40 border border-zinc-900 p-3 rounded-xl flex justify-between items-center text-[10px] font-mono">
                          <span className="text-rider-muted uppercase font-black">Latency</span>
                          {pingResult ? (
                            <span className="text-rider-action font-bold">{pingResult}ms</span>
                          ) : pinging ? (
                            <span className="text-zinc-650 animate-pulse">Testing</span>
                          ) : (
                            <span className="text-zinc-700">Not Tested</span>
                          )}
                        </div>
                        <div className="bg-black/40 border border-zinc-900 p-3 rounded-xl flex justify-between items-center text-[10px] font-mono">
                          <span className="text-rider-muted uppercase font-black">GPS Lock</span>
                          <span className="text-rider-secondary font-semibold">{profile.current_latitude != null && profile.current_longitude != null ? "Device location" : "Unavailable"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-amber-950/20 border border-amber-800/40 p-4 rounded-2xl space-y-2 text-left">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider flex items-center gap-1.5">
                          <Zap className="w-3.5 h-3.5 text-amber-400" /> Order Discrepancy & Sync Diagnostics
                        </span>
                      </div>
                      <p className="text-[9px] text-rider-secondary font-medium leading-relaxed">
                        If you observe order discrepancies, missing feeds, or stale status, click below to clear local order cache, run connection diagnostics, and force a fresh uplink resync.
                      </p>
                      <button
                        onClick={onClearCache}
                        className="w-full py-2.5 px-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 active:scale-95 shadow-lg"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Clear Local Order Cache & Resync Uplinks
                      </button>
                    </div>

                    <div className="space-y-2 text-left">
                      <p className="text-xs text-rider-secondary">LocalRider support channels are not enabled yet.</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Wipe Hub Device Sync */}
          <section className="space-y-3 pt-4 border-t border-rider-outline">
            <h3 className="text-[11px] font-black uppercase tracking-[0.2em] text-red-500 ml-1">Danger Zone</h3>
            
            <div className="grid grid-cols-2 gap-2">
              <BentoCard className="p-2 border-zinc-900 bg-red-500/5 hover:bg-red-500/10 transition-colors cursor-pointer">
                <button 
                  onClick={() => {
                    if(window.confirm('CRITICAL: This will wipe all local order history, caches, and telemetry. Proceed?')) {
                      localStorage.clear();
                      window.location.reload();
                    }
                  }}
                  className="w-full flex items-center justify-between p-3 text-red-500/70 hover:text-red-500 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <Trash2 className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Factory<br/>Wipe</span>
                  </div>
                </button>
              </BentoCard>

              <BentoCard className="p-2 border-zinc-900 bg-red-500/5 hover:bg-red-500/10 transition-colors cursor-pointer">
                <button 
                  onClick={onLogout}
                  className="w-full flex items-center justify-between p-3 text-red-500/70 hover:text-red-500 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <LogOut className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Deactivate<br/>Hub</span>
                  </div>
                </button>
              </BentoCard>
            </div>
          </section>

        </div>
      )}

        </div>
      )}

      <div className="text-center pt-8">
        <p className="text-[8px] font-mono text-zinc-700 uppercase tracking-widest">LocalRider 0.1.0</p>
      </div>
    </div>
  );
});

const OrderTrackingScreen = ({ orderId, onBack, isHighContrastMode, riderId, riderLocation }: { orderId: string, onBack: () => void, isHighContrastMode?: boolean, riderId?: string, riderLocation: [number, number] | null; key?: string }) => {
  const [order, setOrder] = useState<DeliveryOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [isChatOpen, setIsChatOpen] = useState(false);

  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [channelStatus, setChannelStatus] = useState<'VERIFIED' | 'CONNECTING' | 'UNAVAILABLE'>('CONNECTING');
  const [refresh, setRefresh] = useState(0);
  const [diagLogs, setDiagLogs] = useState<string[]>([]);

  const addDiagLog = useCallback((msg: string) => {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setDiagLogs(prev => [`[${timestamp}] ${msg}`, ...prev.slice(0, 19)]);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const fetchOrder = async () => {
      try {
        const result = await fetchRiderDelivery(orderId);
        if (cancelled) return;
        if (!result.success || !result.data) {
          setChannelStatus('UNAVAILABLE');
          setOrder(null);
          addDiagLog(`Authoritative API did not confirm order ${orderId}: ${result.error?.message || 'not found'}`);
          return;
        }
        const data = result.data;
        if (riderId && data.rider_id && String(data.rider_id) !== riderId) {
          setOrder(null);
          addDiagLog(`Assigned rider mismatch for order ${orderId}`);
          return;
        }
        setChannelStatus('VERIFIED');
        setOrder({
          ...data,
          id: String(data.id),
          restaurant_name: String(data.restaurant_name || 'Merchant'),
        } as unknown as DeliveryOrder);
        addDiagLog(`Order confirmed by the LocalEats API: ${orderId}`);
      } catch (e) {
        if (cancelled) return;
        setChannelStatus('UNAVAILABLE');
        setOrder(null);
        addDiagLog(`Authoritative API error: ${e instanceof Error ? e.message : 'Unknown'}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchOrder();

    return () => { cancelled = true; };
  }, [orderId, riderId, addDiagLog, refresh]);

  const handleTestPing = () => { setChannelStatus('CONNECTING'); setRefresh(value => value + 1); };

  if (loading) return <OrderTrackingSkeleton isHighContrastMode={isHighContrastMode} />;
  if (!order) return <div className="h-full flex flex-col items-center justify-center p-12 text-center">
    <ShieldAlert className="w-12 h-12 text-zinc-800 mb-4" />
    <p className="text-rider-muted font-bold uppercase text-[10px]">Connection lost: Order not found.</p>
    <button onClick={onBack} className="mt-6 text-rider-action text-[10px] uppercase font-black">Return</button>
  </div>;

  return (
    <div className="h-full flex flex-col pt-4 overflow-y-auto">
      <div className="px-6 mb-4">
        <div className="flex items-center justify-between mb-6">
          <button 
            onClick={onBack} 
            className="px-4 py-2.5 bg-rider-raised hover:bg-rider-hover border border-rider-control-border/80 text-white rounded-xl flex items-center gap-2 group cursor-pointer transition-all shadow-md active:scale-95"
          >
            <ArrowRight className="w-4 h-4 rotate-180 text-rider-action group-hover:-translate-x-0.5 transition-transform" />
            <span className="text-[11px] font-black uppercase tracking-wider">Back to Active Map</span>
          </button>

          <button
            onClick={() => setShowDiagnostics(prev => !prev)}
            className={`px-3 py-1.5 rounded-xl border text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
              showDiagnostics 
                ? 'bg-rider-action text-rider-action-ink border-rider-action'
                : 'bg-rider-raised text-rider-secondary border-rider-outline hover:text-white'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Diagnostics
          </button>
        </div>

        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-2xl font-headline font-black italic uppercase tracking-tighter text-white mb-1">Order Status</h2>
            <p className="text-[10px] text-rider-muted font-black uppercase tracking-widest">Order ID: {order.id.slice(-8).toUpperCase()}</p>
          </div>
          <div className="bg-rider-action/10 px-3 py-1 rounded-full border border-rider-action/20">
            <span className="text-[9px] font-black text-rider-action uppercase">{(order.delivery_status || '').replace('_', ' ')}</span>
          </div>
        </div>
      </div>

      {/* Diagnostic Terminal Panel */}
      {showDiagnostics && (
        <div className="mx-6 mb-6 p-4 bg-rider-surface border border-amber-500/30 rounded-2xl font-mono text-xs shadow-xl">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-rider-outline">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-rider-action animate-pulse" />
              <span className="font-bold text-amber-400 uppercase text-[10px] tracking-wider">Connection details</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleTestPing}
                className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[9px] font-bold uppercase rounded-lg transition-all flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Refresh order
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-3 text-[10px]">
            <div className="bg-rider-raised/80 p-2.5 rounded-xl border border-rider-outline">
              <p className="text-rider-muted text-[8px] uppercase">Order</p>
              <p className="font-bold text-white truncate">{order.id.slice(-6)}</p>
            </div>
            <div className="bg-rider-raised/80 p-2.5 rounded-xl border border-rider-outline">
              <p className="text-rider-muted text-[8px] uppercase">Channel Status</p>
              <p className={`font-bold uppercase ${channelStatus === 'VERIFIED' ? 'text-rider-positive' : channelStatus === 'CONNECTING' ? 'text-amber-400' : 'text-red-400'}`}>
                {channelStatus}
              </p>
            </div>
            <div className="bg-rider-raised/80 p-2.5 rounded-xl border border-rider-outline">
              <p className="text-rider-muted text-[8px] uppercase">Live location sharing</p>
              <p className="font-bold text-rider-positive">Not enabled</p>
            </div>
            <div className="bg-rider-raised/80 p-2.5 rounded-xl border border-rider-outline">
              <p className="text-rider-muted text-[8px] uppercase">Order source</p>
              <p className="font-bold text-sky-400">LocalEats API</p>
            </div>
          </div>

          <p className="text-[9px] text-rider-muted font-bold uppercase mb-1">Diagnostic Sync Log:</p>
          <div className="bg-black p-2.5 rounded-xl border border-zinc-900 h-28 overflow-y-auto space-y-1 text-[9px] text-rider-secondary">
            {diagLogs.length === 0 ? (
              <p className="text-rider-muted italic">Awaiting events...</p>
            ) : (
              diagLogs.map((log, i) => (
                <div key={i} className="leading-tight truncate">
                  <span className="text-rider-action">&gt;</span> {log}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <div className="flex-1 relative min-h-[400px] mx-6 mb-8 rounded-[2rem] overflow-hidden border border-rider-outline shadow-2xl">
         {/* Floating Back to Active Map button inside map view */}
         <div className="absolute top-4 left-4 z-30">
           <button 
             onClick={onBack}
             className="px-3.5 py-2 bg-black/80 backdrop-blur-md border border-white/20 text-white rounded-full flex items-center gap-2 shadow-xl hover:bg-black active:scale-95 transition-all text-[10px] font-black uppercase tracking-wider cursor-pointer"
           >
             <ArrowRight className="w-3.5 h-3.5 rotate-180 text-rider-action" />
             <span>Back to Active Map</span>
           </button>
         </div>

         {/* Map placeholder or simple map if needed */}
         <div className="absolute inset-0 z-0 bg-rider-surface">
           <AppMapBackground 
              isOnline={true} 
              activeOrder={order} 
              isVisible={true}
              riderLocation={riderLocation}
              highContrast={isHighContrastMode}
           />
         </div>
         
         <div className="absolute bottom-6 left-6 right-6 z-10">
            <BentoCard glow className="bg-black/90 backdrop-blur-md border-rider-action/40 p-5">
              <div className="flex items-center gap-4 mb-4">
                 <div className="w-12 h-12 rounded-2xl bg-rider-action flex items-center justify-center shadow-[0_0_15px_rgba(245,158,11,0.4)]">
                    <Navigation className="w-6 h-6 text-black" />
                 </div>
                 <div>
                    <p className="text-[9px] font-black text-rider-action uppercase tracking-widest">Rider</p>
                    <p className="text-lg font-headline font-black italic uppercase text-white leading-none tracking-tighter">{order.rider_name || 'Your delivery'}</p>
                 </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-3">
                 <div className="bg-rider-raised/50 p-3 rounded-xl border border-rider-outline">
                    <p className="text-[8px] text-rider-muted font-black uppercase mb-1">Order</p>
                    <p className="text-xs font-bold text-white uppercase italic">{formatOrderItem(order.product_name || (order.items && order.items[0])) || 'Order item'}</p>
                 </div>
                 <div className="bg-rider-raised/50 p-3 rounded-xl border border-rider-outline">
                    <p className="text-[8px] text-rider-muted font-black uppercase mb-1">Destination</p>
                    <p className="text-xs font-bold text-white uppercase italic truncate">{order.address?.split(',')[0] || 'Address unavailable'}</p>
                 </div>
              </div>

              <button
                onClick={() => setIsChatOpen(true)}
                className="w-full py-3 bg-rider-action hover:bg-rider-action-hover text-black font-black text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 shadow-lg shadow-[#f59e0b]/20 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                Order chat
              </button>
            </BentoCard>
         </div>
      </div>

      <OrderChatModal
        order={order}
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        currentRiderId={riderId}
        currentRiderName={order.rider_name || 'Rider'}
        isHighContrastMode={isHighContrastMode}
      />
    </div>
  );
};

const PairingView = ({ 
  onBack, 
  onComplete, 
  connections = []
}: { 
  onBack: () => void, 
  onComplete: (code: string) => Promise<void>,
  connections?: ShopConnection[]
}) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [showScanner, setShowScanner] = useState(false);

  const activeConn = connections && connections.length > 0 ? connections[0] : null;

  const handlePair = async () => {
    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      toast.error('Enter the 6-digit code from the merchant.');
      return;
    }
    setLoading(true);

    try {
      await onComplete(cleanCode);
    } catch (err) {
      console.error("Pairing Error:", err);
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      if (/fetch|network|timeout|timed out|abort/i.test(msg)) {
        toast.error('Connect to the internet to pair with a preferred shop.');
      } else {
        toast.error(msg === 'Connection failed.' ? 'Invalid pairing code. Please check the code with the merchant.' : msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleOpenScanner = async () => {
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        await navigator.mediaDevices.getUserMedia({ video: true });
      }
      setShowScanner(true);
    } catch {
      toast.error('Camera access required for QR pairing');
    }
  };

  const handleScan = useCallback(async (scannedCode: string) => {
    const cleanCode = scannedCode.trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      toast.error('The scanned pairing code must contain exactly 6 digits.');
      return;
    }
    setShowScanner(false);
    setLoading(true);

    try {
      await onComplete(cleanCode);
    } catch (err) {
      console.error("Scan Error", err);
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      toast.error(msg === 'Connection failed.' ? 'Invalid QR code. Please check the code with the merchant.' : msg);
    } finally {
      setLoading(false);
    }
  }, [onComplete]);

  const handleCloseScanner = useCallback(() => setShowScanner(false), []);

  return (
    <>
      <div className="p-6 h-full min-h-[100dvh] pb-32 flex flex-col bg-black text-white overflow-y-auto no-scrollbar relative">
        {loading && (
          <div className="absolute inset-0 bg-black/95 backdrop-blur-md z-[100] flex flex-col items-center justify-center p-6 text-center">
            <div className="w-16 h-16 rounded-full bg-rider-action/10 border border-rider-action/30 flex items-center justify-center text-rider-action mb-6 shadow-[0_0_20px_rgba(245,158,11,0.2)]">
              <RefreshCw className="w-8 h-8 animate-spin" />
            </div>
            <h3 className="text-xl font-black italic uppercase text-white mb-2 tracking-wider">Pairing request in progress</h3>
            <p className="text-[10px] text-rider-action font-black uppercase tracking-[0.2em] mb-4">Securing Handshake Link...</p>
            <p className="text-xs text-rider-secondary max-w-xs leading-relaxed mb-4">
              Establishing a secure connection with the merchant. This ensures data segregation and prevents cross-merchant contamination. Please wait...
            </p>
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3.5 max-w-xs text-left mb-6 flex items-start gap-3 shadow-lg shadow-amber-500/5">
              <HelpCircle className="w-5 h-5 text-rider-action shrink-0 mt-0.5 animate-pulse" />
              <div className="text-xs text-amber-200/90 leading-relaxed">
                <span className="font-bold text-rider-action block uppercase text-[10px] tracking-wider mb-0.5">Rider Action Steps:</span>
                Ensure the merchant terminal is open and active. If pairing stutters, ask the merchant to verify the shop code.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLoading(false)}
              className="px-5 py-2.5 bg-rider-raised hover:bg-rider-hover text-rider-secondary text-xs font-bold rounded-xl border border-rider-control-border/80 transition-all active:scale-95"
            >
              Cancel Handshake
            </button>
          </div>
        )}
        <button onClick={onBack} disabled={loading} className="text-rider-muted flex items-center gap-2 mb-8">
          <ArrowRight className="w-4 h-4 rotate-180" />
          <span className="text-xs font-black uppercase tracking-widest">Return to Hub</span>
        </button>

        <div className="text-center mb-8">
          <h2 className="text-3xl font-black italic uppercase text-white mb-2">Private / Preferred Shop Access</h2>
          <p className="text-[10px] text-rider-muted font-black uppercase tracking-[0.2em]">Optional merchant pairing; not required for platform verification or going online</p>
        </div>

        {activeConn && (
          <div className="mb-8 bg-gradient-to-r from-zinc-900 to-black border border-rider-control-border rounded-3xl p-5 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-rider-positive shrink-0">
                  <Globe className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <span className="text-[9px] font-black uppercase tracking-[0.2em] text-rider-action block">Merchant relationship</span>
                  <h3 className="text-lg font-black italic uppercase text-white tracking-wide">
                    {activeConn.shop.name || 'Merchant Store'}
                  </h3>
                  <p className="text-xs font-mono text-rider-secondary mt-0.5">
                    Shop ID: <span className="text-zinc-200 font-bold">{activeConn.shop.id}</span> • Requested {new Date(activeConn.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 bg-black/60 p-3 rounded-2xl border border-rider-outline">
                <div className="text-right">
                  <span className="text-[8px] font-black uppercase text-rider-muted tracking-wider">Status</span>
                  <div className={cn(
                    "text-xs font-mono font-bold flex items-center gap-1.5",
                    activeConn.status === 'approved' ? "text-rider-positive" : activeConn.status === 'pending' ? "text-amber-400" : "text-red-400"
                  )}>
                    <span className="w-2 h-2 rounded-full bg-current" />
                    <span>{activeConn.status === 'approved' ? 'APPROVED / CONNECTED' : activeConn.status === 'pending' ? 'WAITING FOR MERCHANT APPROVAL' : 'REJECTED / REVOKED'}</span>
                  </div>
                  <p className="mt-1 text-[8px] text-rider-muted">Merchant controls revocation during the pilot.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-8 flex-1">
          <BentoCard className="p-8 text-center bg-[#151515] pointer-events-auto">
            <div className="mb-6 flex justify-center">
              <button 
                onClick={handleOpenScanner}
                className="p-6 bg-rider-action rounded-3xl relative active:scale-95 transition-all text-black hover:bg-rider-action-hover"
              >
                <QrCode className="w-24 h-24 text-black mx-auto" />
                <div className="absolute inset-x-0 bottom-3 text-center">
                  <span className="text-[10px] font-black uppercase tracking-widest bg-white/50 px-2 py-0.5 rounded">Tap to Scan</span>
                </div>
              </button>
            </div>
            <p className="text-[10px] font-black uppercase tracking-widest text-rider-action mb-2">Option A: Scan Merchant QR</p>
            <p className="text-xs text-rider-muted font-bold leading-tight">Use your camera to scan the pairing QR code displayed on the Merchant Dashboard.</p>
          </BentoCard>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-rider-outline"></div>
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-black tracking-widest">
              <span className="bg-rider-canvas px-4 text-rider-muted">OR</span>
            </div>
          </div>

          <div className="p-6 bg-[#151515] rounded-3xl">
            <p className="text-xs font-black uppercase tracking-widest text-rider-action mb-4">Option B: Enter Shop Code</p>
            <div className="flex gap-2">
              <input 
                type="text" 
                maxLength={6}
                value={code}
                disabled={loading}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric" aria-label="Six-digit pairing code" placeholder="001234"
                className="flex-1 min-w-0 bg-rider-raised border border-rider-outline rounded-xl px-4 py-4 text-xl sm:text-2xl font-mono font-bold tracking-widest text-center text-white outline-none focus:border-rider-action transition-all placeholder:tracking-normal placeholder:text-rider-muted placeholder:text-sm"
              />
              <button 
                onClick={handlePair}
                disabled={loading || !/^\d{6}$/.test(code)}
                className="px-6 py-4 bg-rider-action text-black rounded-xl font-black uppercase tracking-widest disabled:opacity-50 hover:bg-rider-action-hover active:scale-95 transition-all"
              >
                {loading ? '...' : 'REQUEST'}
              </button>
            </div>
            <p className="mt-4 text-[9px] text-rider-muted font-bold uppercase text-center leading-tight">Enter the 6-digit code from the merchant. The request remains pending until the merchant approves it.</p>
          </div>
        </div>
      </div>
      {showScanner && <QRScanner onScan={handleScan} onClose={handleCloseScanner} />}
    </>
  );
};

// --- App Hub ---

// Fallback UI for fatal React rendering exceptions
function FallbackComponent({ resetErrorBoundary }: { error: Error; resetErrorBoundary: () => void }) {
  return (
    <div className="fixed inset-0 bg-rider-surface flex flex-col items-center justify-center p-6 text-center z-[9999] font-mono text-rider-secondary">
      <div className="w-16 h-16 rounded-full bg-red-950/50 border border-red-500/30 flex items-center justify-center text-red-500 mb-6 shadow-[0_0_20px_rgba(239,68,68,0.2)]">
        <ShieldAlert size={32} className="animate-pulse" />
      </div>
      <h2 className="text-rider-action text-sm font-black uppercase tracking-[0.2em] mb-2">CRITICAL SYSTEM ERROR</h2>
      <p className="text-rider-muted text-[10px] uppercase max-w-xs mb-6">Something went wrong. Try reopening your session.</p>
      
      <div className="w-full max-w-xs flex flex-col gap-3">
        <button
          onClick={resetErrorBoundary}
          className="w-full px-6 py-3 bg-rider-action text-zinc-950 rounded-lg font-black text-xs uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-[#f59e0b]/20 flex items-center justify-center"
        >
          Reconnect to Sector
        </button>

      </div>
    </div>
  );
}

interface AvatarThumbnailProps {
  key?: string;
  profile: RiderProfile;
}

function AvatarThumbnail({ profile }: AvatarThumbnailProps) {
  const [error, setError] = useState(false);
  const avatar = localStorage.getItem(`localeats_avatar_${profile.id}`) || profile.photo_url || '';

  if (avatar && !error) {
    return (
      <img 
        src={avatar} 
        className="w-full h-full object-cover rounded-lg" 
        alt="Rider Profile" 
        referrerPolicy="no-referrer"
        onError={() => setError(true)}
      />
    );
  }

  return (
    <div className="text-sm font-black italic text-rider-action">
      {profile.name ? profile.name[0].toUpperCase() : 'R'}
    </div>
  );
}

// The legacy visual dispatch simulator is compiled out of production builds and
// never participates in API-backed rider authority or delivery mutations.
const allowVisualSimulator = import.meta.env.DEV;

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const firebaseUidRef = useRef<string | null>(null);
  const readGate = useRef(createRiderReadGate());
  const currentSession = useCallback((uid: string, generation: number) => firebaseUidRef.current === uid && readGate.current.generation() === generation, []);
  const [profile, setProfile] = useState<RiderProfile | null>(null);
  const [localGps,setLocalGps]=useState<LocalRiderPosition|null>(null);
  const [workingAreaSelection,setWorkingAreaSelection]=useState<{profileId:string;area:string}|null>(null);
  const workAreaProfileId=profile?.id;
  const storedWorkingArea=useMemo(()=>workAreaProfileId?localStorage.getItem(`localeats_work_area_${workAreaProfileId}`)||'':'',[workAreaProfileId]);
  const workingArea=workingAreaSelection?.profileId===profile?.id?workingAreaSelection?.area||'':storedWorkingArea;
  const [profileMissing, setProfileMissing] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState<string | null>(null);
  const [verificationRefreshing, setVerificationRefreshing] = useState(false);
  const profileRef = useRef<RiderProfile | null>(null);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  const [showOfflineWarning, setShowOfflineWarning] = useState(false);
  const [showRiderTour, setShowRiderTour] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [connections, setConnections] = useState<ShopConnection[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<AppView>(() => {
    const saved = localStorage.getItem('localeats_view');
    return getRiderPrimaryView(saved || 'dash');
  });

  // --- LocalEats Simulator State ---
  const [simulatedOrders, setSimulatedOrders] = useState<DeliveryOrder[]>([]);
  const [dispatchLog, setDispatchLog] = useState<string[]>(() => {
    if (!allowVisualSimulator) return [];
    const saved = localStorage.getItem('localeats_dispatch_log');
    return saved ? JSON.parse(saved) : ["System Backend initialized. Ready to process Kota and Braai orders..."];
  });
  const [dispatchState, setDispatchState] = useState<Record<string, {
    stage: 'idle' | 'notifying_rider1' | 'rider1_deciding' | 'rider1_declined' | 'notifying_rider2' | 'rider2_deciding' | 'accepted' | 'preparing';
    rider1Timer: number;
    rider2Timer: number;
  }>>(() => {
    if (!allowVisualSimulator) return {};
    const saved = localStorage.getItem('localeats_dispatch_state');
    return saved ? JSON.parse(saved) : {};
  });

  useEffect(() => {
    if (!allowVisualSimulator) return;
    localStorage.setItem('localeats_sim_orders', JSON.stringify(simulatedOrders));
  }, [simulatedOrders]);

  useEffect(() => {
    if (!allowVisualSimulator) return;
    localStorage.setItem('localeats_dispatch_log', JSON.stringify(dispatchLog));
  }, [dispatchLog]);

  useEffect(() => {
    if (!allowVisualSimulator) return;
    localStorage.setItem('localeats_dispatch_state', JSON.stringify(dispatchState));
  }, [dispatchState]);

  useEffect(() => {
    if (!allowVisualSimulator) return;
    const interval = setInterval(() => {
      let changed = false;
      const newLogs: string[] = [];
      
      const nextSimOrders = simulatedOrders.map(order => {
        if (order.delivery_status !== 'finding_rider') return order;
        
        // If "In-House Shop Delivery" is active, don't dispatch to public riders.
        if (order.allow_external_riders === false) {
          if (order.status !== 'preparing' && order.status !== 'accepted') {
            changed = true;
            newLogs.push(`[${new Date().toLocaleTimeString()}] Order #${order.id.slice(-4)} marked for IN-HOUSE SHOP DELIVERY. Dispatching to private in-house driver.`);
            newLogs.push(`[${new Date().toLocaleTimeString()}] Private driver accepted. Merchant chef triggers meal preparation!`);
            return {
              ...order,
              delivery_status: 'rider_assigned' as const,
              status: 'preparing' as const,
              rider_name: 'In-House Driver',
              rider_phone: '+27 11 000 0000',
              allow_external_riders: false
            };
          }
          return order;
        }

        const state = dispatchState[order.id];
        if (!state) return order;

        let r1T = state.rider1Timer;
        let r2T = state.rider2Timer;

        if (state.stage === 'notifying_rider1') {
          r1T = 10;
          changed = true;
          newLogs.push(`[${new Date().toLocaleTimeString()}] System Backend: Dispatched push notification order ping to nearest active Rider: Thabo (0.8km away).`);
          setDispatchState(prev => ({
            ...prev,
            [order.id]: {
              ...prev[order.id],
              stage: 'rider1_deciding',
              rider1Timer: 10
            }
          }));
        } else if (state.stage === 'rider1_deciding') {
          if (r1T > 1) {
            r1T -= 1;
            changed = true;
            setDispatchState(prev => ({
              ...prev,
              [order.id]: {
                ...prev[order.id],
                rider1Timer: r1T
              }
            }));
          } else {
            // Rider 1 times out!
            changed = true;
            newLogs.push(`[${new Date().toLocaleTimeString()}] Rider 1 (Thabo) timed out. Seamlessly re-routing the delivery ping to the next closest active Rider: You (the logged-in Rider, 1.2km away).`);
            
            toast("🔔 Incoming Order Ping!", {
              description: `Classic Kota or Braai order available from ${order.restaurant_name}! Open the dispatch feed to accept.`,
              duration: 8000
            });
            if ('vibrate' in navigator) navigator.vibrate([200, 100, 200]);

            setDispatchState(prev => ({
              ...prev,
              [order.id]: {
                ...prev[order.id],
                stage: 'notifying_rider2',
                rider1Timer: 0
              }
            }));
          }
        } else if (state.stage === 'notifying_rider2') {
          r2T = 12;
          changed = true;
          newLogs.push(`[${new Date().toLocaleTimeString()}] System Backend: Sent push notification alert to next closest active Rider: Sipho (2.1km away).`);
          setDispatchState(prev => ({
            ...prev,
            [order.id]: {
              ...prev[order.id],
              stage: 'rider2_deciding',
              rider2Timer: 12
            }
          }));
        } else if (state.stage === 'rider2_deciding') {
          if (r2T > 1) {
            r2T -= 1;
            changed = true;
            setDispatchState(prev => ({
              ...prev,
              [order.id]: {
                ...prev[order.id],
                rider2Timer: r2T
              }
            }));
          } else {
            // Rider 2 (Sipho) accepts!
            changed = true;
            newLogs.push(`[${new Date().toLocaleTimeString()}] Rider 2 (Sipho) triggered ACCEPT REQUEST! Setting order to preparing state.`);
            newLogs.push(`[${new Date().toLocaleTimeString()}] System Backend: Updating order state across Customer UI & Merchant Dashboard. Meal preparation triggered!`);
            
            setDispatchState(prev => ({
              ...prev,
              [order.id]: {
                ...prev[order.id],
                stage: 'accepted'
              }
            }));

            return {
              ...order,
              delivery_status: 'rider_assigned' as const,
              status: 'preparing' as const,
              rider_id: 'mock-rider-sipho',
              rider_name: 'Sipho (Scooter)',
              rider_phone: '+27 82 555 4321'
            };
          }
        }

        return order;
      });

      if (changed) {
        setSimulatedOrders(nextSimOrders);
      }
      if (newLogs.length > 0) {
        setDispatchLog(prev => [...newLogs.reverse(), ...prev].slice(0, 100));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [simulatedOrders, dispatchState]);

  // Cash/payment and recent routes are not persisted in global browser storage.
  useEffect(() => {
    for (const key of ['loc_sync_queue','localeats_active_orders','localeats_available_orders','localeats_saved_profiles','localeats_cash_on_hand','localeats_pending_route','localeats_recent_routes']) {
      try { localStorage.removeItem(key); } catch { /* browser storage may be blocked */ }
    }
  }, []);

  const [isEcoMode, setIsEcoMode] = useState(() => localStorage.getItem('localeats_eco') === 'true');
  const [isHighContrastMode, setIsHighContrastMode] = useState(() => localStorage.getItem('localeats_contrast') === 'true');
  const [notificationTitle, setNotificationTitle] = useState(() => localStorage.getItem('localeats_noti_title') || 'New Order');
  const [notificationBody, setNotificationBody] = useState(() => localStorage.getItem('localeats_noti_body') || 'A new order is available in your area.');

  const toggleEcoMode = () => {
    setIsEcoMode(prev => {
      const newVal = !prev;
      localStorage.setItem('localeats_eco', newVal.toString());
      toast.success(newVal ? 'Battery Saver Enabled (Screen Dimmed & Background Optimized)' : 'Performance Mode Restored');
      window.dispatchEvent(new Event('storage'));
      return newVal;
    });
  };

  const toggleHighContrastMode = () => {
    setIsHighContrastMode(prev => {
      const newVal = !prev;
      localStorage.setItem('localeats_contrast', newVal.toString());
      toast.success(newVal ? 'High Contrast Day Mode Active' : 'Standard Contrast Restored');
      window.dispatchEvent(new Event('storage'));
      return newVal;
    });
  };
  const [availableOrders, setAvailableOrders] = useState<DeliveryOrder[]>(() => {
    return [];
  });
  
  
  
  const [activeOrders, setActiveOrders] = useState<DeliveryOrder[]>(() => {
    return [];
  });

  const visibleAvailableOrders = useMemo(() => {
    const activeIds = new Set(activeOrders.map(a => a.id));
    return availableOrders.filter(order => !activeIds.has(order.id));
  }, [availableOrders, activeOrders]);

  const { level: batteryLevel, charging: batteryCharging } = useBatteryStatus();
  const hasAlertedBatteryRef = useRef(false);

  useEffect(() => {
    if (batteryLevel !== null && batteryLevel < 25 && !batteryCharging) {
      if (!isEcoMode) {
        setTimeout(() => {
          setIsEcoMode(true);
        }, 0);
        localStorage.setItem('localeats_eco', 'true');
        toast.info("Low battery alert! Auto-enabling Tembisa Power Guard to save your phone.");
        window.dispatchEvent(new Event('storage'));
      }
      if (batteryLevel < 20 && !hasAlertedBatteryRef.current) {
        toast.error("Low battery. Please charge soon.", {
          description: "Connect to a power source immediately to avoid system shutdown during navigation.",
          duration: 8000
        });
        hasAlertedBatteryRef.current = true;
      }
    } else if (batteryLevel !== null && (batteryLevel >= 25 || batteryCharging)) {
      hasAlertedBatteryRef.current = false;
    }
  }, [batteryLevel, batteryCharging, isEcoMode]);
  
  const prevOrdersStatusRef = useRef<Record<string, string>>({});

  // --- Pickup Ready Notification System ---
  useEffect(() => {
    if (activeOrders.length === 0) return;

    activeOrders.forEach(order => {
      const prevStatus = prevOrdersStatusRef.current[order.id];
      const currentStatus = order.status;

      // Trigger if status changes TO 'ready_for_pickup'
      if (currentStatus === 'ready_for_pickup' && prevStatus !== 'ready_for_pickup') {
        const triggerAlert = async () => {
          try {
            const isMuted = localStorage.getItem('localeats_muted') === 'true';
            
            if (!isMuted) {
              // 1. Audio Alert (Psychological sound synthesis)
              await audioSynth.playOrderAssigned();

              // 2. Voice Announcement
              if ('speechSynthesis' in window) {
                const utterance = new SpeechSynthesisUtterance(`Order is ready at ${order.restaurant_name || 'the store'}`);
                utterance.rate = 0.9;
                utterance.pitch = 1.1;
                window.speechSynthesis.speak(utterance);
              }
            }

            // 3. Haptic Feedback
            if ('vibrate' in navigator) {
              navigator.vibrate([200, 100, 200]);
            }

            toast.success(`Order is ready: ${order.restaurant_name}`, {
              description: "Proceed to pick up the order now.",
              duration: 10000,
              icon: <Zap className="w-5 h-5 text-rider-action" />
            });
          } catch (error) {
            console.error('Alert Error:', error);
          }
        };

        triggerAlert();
      }

      // Update ref
      prevOrdersStatusRef.current[order.id] = currentStatus;
    });

    // Cleanup stale orders from ref
    const orderIds = new Set(activeOrders.map(o => o.id));
    Object.keys(prevOrdersStatusRef.current).forEach(id => {
      if (!orderIds.has(id)) {
        delete prevOrdersStatusRef.current[id];
      }
    });
  }, [activeOrders]);

  const [history, setHistory] = useState<DeliveryOrder[]>([]);
  const [activeReadState,setActiveReadState]=useState<'idle'|'ready'|'unavailable'>('idle');
  const [historyReadState,setHistoryReadState]=useState<'idle'|'ready'|'unavailable'>('idle');
  const claimPending=useRef(false);
  const mutationPending=useRef(false);
  const deliveryEpoch=useRef(0);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [availabilityConfirmed, setAvailabilityConfirmed] = useState(false);
  const [offerReadState, setOfferReadState] = useState<'idle'|'loading'|'ready'|'unavailable'>('idle');
  const [availabilityUpdating, setAvailabilityUpdating] = useState(false);
  const availabilityPending = useRef<object | null>(null);
  const [selectedTrackingOrderId, setSelectedTrackingOrderId] = useState<string | null>(null);
  const prevAvailableOrderIdsRef = useRef<string[]>([]);
  const offerToastId = 'rider-new-available-order';
  useEffect(() => {
    if (isOffline || !availabilityConfirmed || availabilityUpdating || !profile?.is_online || profile.verification_status !== 'approved') {
      toast.dismiss(offerToastId);
      prevAvailableOrderIdsRef.current = [];
      return;
    }
    if (activeOrders.length > 0 || view === 'move') { toast.dismiss(offerToastId); return; }
    if (offerReadState !== 'ready') return;
    const ids = availableOrders.filter(o => o.delivery_status === 'finding_rider').map(o => o.id);
    const hasNew = ids.some(id => !prevAvailableOrderIdsRef.current.includes(id));
    prevAvailableOrderIdsRef.current = ids;
    if (!ids.length) toast.dismiss(offerToastId);
    if (hasNew) {
      if ('vibrate' in navigator) navigator.vibrate([150, 50, 150]);
      toast(notificationTitle, {
        id: offerToastId,
        description: notificationBody,
        duration: 5000,
        icon: <Zap className="w-4 h-4 text-rider-action" />,
        action: { label: 'VIEW', onClick: () => setView('feed') },
      });
    }
  }, [activeOrders.length, view, availableOrders, offerReadState, isOffline, availabilityConfirmed, availabilityUpdating, profile?.is_online, profile?.verification_status, notificationTitle, notificationBody]);


  // Network Detection
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setAvailabilityConfirmed(false);
    };
    const handleOffline = () => {
      setIsOffline(true);
      setAvailabilityConfirmed(false);
      setOfferReadState('idle');setActiveReadState('unavailable');setHistoryReadState('unavailable');
      readGate.current.reset();
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // State Persistence Protocol
  useEffect(() => {
    localStorage.setItem('localeats_view', view);
  }, [view]);
  const [showOnboarding, setShowOnboarding] = useState(() => {
    return localStorage.getItem('localeats_onboarding_seen') !== 'true';
  });
  const [onboardingMode, setOnboardingMode] = useState<'onboarding' | 'helphub'>(() => {
    return localStorage.getItem('localeats_onboarding_seen') !== 'true' ? 'onboarding' : 'helphub';
  });
  const prevActiveOrdersRef = useRef<DeliveryOrder[]>([]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const addBootLog = (_msg: string) => {
    // legacy
  };

  const fetchProfile = useCallback(async () => {
    if (!user || !navigator.onLine) return;
    const gate = readGate.current;
    const ticket = gate.begin('profile');
    if (!ticket) return;
    addBootLog('INIT PROTOCOL: PROFILE_SYNC');
    setProfileLoadError(null);
    try {
      const authoritativeProfile = await getRiderProfile();
      if (!gate.current(ticket)) return;
      const serverProfile = mapAccessProfile(authoritativeProfile);
      if (!navigator.onLine) return;
      setAvailabilityConfirmed(true);
      setProfile(current => current?.current_latitude != null && current.current_longitude != null
        ? {
            ...serverProfile,
            current_latitude: current.current_latitude,
            current_longitude: current.current_longitude,
          }
        : serverProfile);
      setProfileMissing(false);
      if (localStorage.getItem('localeats_onboarding_seen') !== 'true') setShowOnboarding(true);
    } catch (error) {
      if (!gate.current(ticket)) return;
      setAvailabilityConfirmed(false);
      if (profileRef.current && (error instanceof RiderAccessError) && (error.status === null || error.status >= 500)) {
        return; // Keep known identity, but never present stale availability as verified.
      }
      setProfile(null);
      if (error instanceof RiderAccessError && error.status === 404) {
        setProfileMissing(true);
      } else {
        setProfileMissing(false);
        setProfileLoadError(error instanceof Error ? error.message : 'Unable to load your rider profile.');
      }
    } finally {
      if (gate.current(ticket)) setLoading(false);
      gate.end(ticket);
    }
  }, [user]);

  const refreshVerification = useCallback(async () => {
    const generation = readGate.current.generation();
    setVerificationRefreshing(true);
    try {
      await fetchProfile();
    } finally {
      if (readGate.current.generation() === generation) setVerificationRefreshing(false);
    }
  }, [fetchProfile]);

  const riderIsOnline = profile?.is_online;
  const riderVerification = profile?.verification_status;
  const fetchConnectionsAndOrders = useCallback(async () => {
    if (!user || !navigator.onLine) return;
    const gate = readGate.current;
    const ticket = gate.begin('connections');
    if (!ticket) return;
    try {
      const connectionData = await getRiderConnections();
      if (!gate.current(ticket)) return;
      setConnections(connectionData as ShopConnection[]);

      if (!riderIsOnline || riderVerification !== 'approved') {
        setOfferReadState('idle');
        setAvailableOrders([]);
        return;
      }

      setOfferReadState('loading');
      const result = await fetchAvailableDeliveries();
      if (!gate.current(ticket) || !profileRef.current?.is_online || profileRef.current.verification_status !== 'approved') return;
      if (!result.success || !result.data) {
        setOfferReadState('unavailable');
        setAvailableOrders([]);
        console.warn("Authoritative rider API unavailable:", result.error?.message);
        return;
      }

      const confirmedOrders = result.data.map((order) => ({
        ...riderOrderForView(order),
        shop_id: String(order.shop_id),
      })) as unknown as DeliveryOrder[];

      setOfferReadState('ready');
      setAvailableOrders(confirmedOrders);

    } catch (error) {
      if (gate.current(ticket)) { setOfferReadState('unavailable'); setAvailableOrders([]); console.warn('Rider connection refresh failed:', getErrorMessage(error)); }
    } finally {
      gate.end(ticket);
    }
  }, [
    user,
    riderIsOnline,
    riderVerification,
    setAvailableOrders,
  ]);

  const clearCacheAndRefreshOrders = useCallback(async () => {
    console.log('[Diagnostic] Clearing local order cache due to observed discrepancies...');
    localStorage.removeItem('localeats_available_orders');
    localStorage.removeItem('localeats_sim_orders');
    localStorage.removeItem('localeats_active_orders');
    setAvailableOrders([]);
    setSimulatedOrders([]);
    toast.info('Local cache cleared. Resyncing store uplinks & marketplace orders...');
    await fetchConnectionsAndOrders();
  }, [fetchConnectionsAndOrders, setAvailableOrders, setSimulatedOrders]);

  const fetchActiveOrdersAndHistory = useCallback(async (includeHistory = true) => {
    if (!user || !navigator.onLine) return;
    const gate = readGate.current;
    const ticket = gate.begin('orders');
    if (!ticket) return;
    const epoch=deliveryEpoch.current;
    try {
      const [activeResult, historyResult] = await Promise.all([
        fetchRiderDeliveries('active'),
        includeHistory ? fetchRiderDeliveries('history') : Promise.resolve(null),
      ]);
      if (!gate.current(ticket)||epoch!==deliveryEpoch.current||claimPending.current||mutationPending.current) return;
      if(mustClearRiderReads(activeResult.error?.code)||mustClearRiderReads(historyResult?.error?.code)){
        setActiveOrders([]);setHistory([]);setActiveReadState('unavailable');setHistoryReadState('unavailable');return;
      }

      if (!activeResult.success || !activeResult.data) {
        setActiveReadState('unavailable');
        console.warn('Authoritative active deliveries unavailable:', activeResult.error?.message);
      } else {
        setActiveReadState('ready');
        setActiveOrders(activeResult.data.map((order) => ({
          ...riderOrderForView(order),
          restaurant_name: String(order.restaurant_name || 'Local Merchant'),
        })) as unknown as DeliveryOrder[]);
      }

      if (!historyResult) return;
      if (!historyResult.success || !historyResult.data) {
        setHistoryReadState('unavailable');
        console.warn('Authoritative delivery history unavailable:', historyResult.error?.message);
        return;
      }
      setHistoryReadState('ready');
      setHistory(historyResult.data.map((order) => ({
        ...ledgerOrderForView(order),
      })) as unknown as DeliveryOrder[]);
    } catch (error) {
      if (gate.current(ticket)) { setActiveReadState('unavailable'); if (includeHistory) setHistoryReadState('unavailable'); console.warn('Authoritative rider delivery refresh failed:', getErrorMessage(error)); }
    } finally { gate.end(ticket); }
  }, [user, setActiveOrders, setHistory]);

  // Granular Notifications Protocol
  useEffect(() => {
    activeOrders.forEach(order => {
      const prev = prevActiveOrdersRef.current.find(p => p.id === order.id);
      if (prev && prev.status !== order.status) {
        if (order.status === 'ready') {
          toast.success(`MISSION ALERT: Order #${order.id.slice(-4)} is READY for pickup at ${order.restaurant_name}!`, {
            duration: 5000,
            icon: <Zap className="w-4 h-4 text-rider-action" />
          });
        } else if (order.status === 'preparing') {
          toast.info(`Merchant is now preparing Order #${order.id.slice(-4)}.`);
        }
      }
    });
    prevActiveOrdersRef.current = activeOrders;
  }, [activeOrders]);

  const isMockedRef = useRef(false);
  const lastLocalPosition = useRef<LocalRiderPosition | null>(null);
  const explicitPositionPending=useRef(false);
  const checkArrivalPosition=useCallback(async():Promise<boolean>=>{
    if(!user||profileRef.current?.verification_status!=='approved'||document.hidden||!navigator.geolocation||explicitPositionPending.current)return false;
    const uid=user.id,generation=readGate.current.generation();
    explicitPositionPending.current=true;
    try{
      return await new Promise<boolean>(resolve=>{
        navigator.geolocation.getCurrentPosition(position=>{
          if(!currentSession(uid,generation)||document.hidden||profileRef.current?.verification_status!=='approved'){resolve(false);return;}
          const native=position as GeolocationPosition&{mocked?:boolean;is_mocked?:boolean};
          const fix:LocalRiderPosition={latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:position.coords.accuracy,timestamp:position.timestamp,mocked:Boolean(native.mocked||native.is_mocked),heading:position.coords.heading,speed:position.coords.speed};
          isMockedRef.current=fix.mocked;
          if(!acceptLocalPosition(fix,null,Date.now(),false)){
            lastLocalPosition.current=null;setLocalGps(null);resolve(false);return;
          }
          if(!lastLocalPosition.current||fix.timestamp>=lastLocalPosition.current.timestamp){
            lastLocalPosition.current=fix;setLocalGps(fix);
          }
          resolve(true);
        },()=>{
          if(currentSession(uid,generation)){lastLocalPosition.current=null;setLocalGps(null);}
          resolve(false);
        },{enableHighAccuracy:true,timeout:12000,maximumAge:0});
      });
    }catch{return false;}
    finally{explicitPositionPending.current=false;}
  },[user,currentSession]);
  const hasWarnedLegacyOrderQueueRef = useRef(false);
  const warnAboutLegacyOrderQueue = useCallback(() => {
    const queuedActions = safeJsonParse<unknown[]>(localStorage.getItem('order_sync_queue'), []);
    if (!Array.isArray(queuedActions) || !queuedActions.length || hasWarnedLegacyOrderQueueRef.current) return;
    hasWarnedLegacyOrderQueueRef.current = true;
    console.warn('Legacy offline order actions were not sent to the server.');
  }, []);

  // Single visible-page GPS watcher, for this rider's local navigation only.
  // Remote tracking needs a server-authorized active-delivery telemetry endpoint.
  useEffect(() => {
    if (!user || !('geolocation' in navigator)) return;
    const uid = user.id;
    const currentRider=()=>firebaseUidRef.current===uid;
    let disposed = false;
    let denied = false;
    let watchId: number | null = null;
    let watcherGeneration = 0;
    const clear = () => {
      watcherGeneration++;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      lastLocalPosition.current = null;
      if (currentRider()) {
        setLocalGps(null);
        setProfile(prev => prev ? { ...prev, current_latitude: undefined, current_longitude: undefined } : prev);
      }
    };
    const update = () => {
      if (disposed || !currentRider()) return;
      if (!shouldWatchRider(Boolean((profile?.is_online && availabilityConfirmed) || activeOrders.length > 0), profile?.verification_status, !document.hidden)) {
        clear();
        return;
      }
      if (watchId !== null || denied) return;
      const watch = ++watcherGeneration;
      watchId = navigator.geolocation.watchPosition(position => {
        if (disposed || watch !== watcherGeneration || !currentRider() || document.hidden) return;
        const native = position as GeolocationPosition & { mocked?: boolean; is_mocked?: boolean };
        const point: LocalRiderPosition = {latitude: position.coords.latitude, longitude: position.coords.longitude,
          accuracy: position.coords.accuracy, timestamp: position.timestamp, mocked: Boolean(native.mocked || native.is_mocked),heading:position.coords.heading,speed:position.coords.speed};
        isMockedRef.current = point.mocked;
        if (point.mocked) { clear(); denied = true; toast.error('Real location is required. Turn off mock location and reopen this screen.'); return; }
        if (!acceptLocalPosition(point, lastLocalPosition.current, Date.now(), isEcoMode)) return;
        lastLocalPosition.current = point;
        setLocalGps(point);
        setProfile(prev => prev ? { ...prev, current_latitude: point.latitude, current_longitude: point.longitude } : prev);
      }, error => {
        if (disposed || watch !== watcherGeneration || !currentRider()) return;
        if (error.code === 1) {
          denied = true; clear();
          toast.error('Location blocked. Enable location in browser settings, then reopen this screen.', { id: 'gps-error' });
        } else {
          toast.warning('Location unavailable. Check your signal.', { id: 'gps-warning' });
        }
      }, { enableHighAccuracy: !isEcoMode, timeout: 30_000, maximumAge: isEcoMode ? 30_000 : 5_000 });
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => { disposed = true; watcherGeneration++; if (watchId !== null) navigator.geolocation.clearWatch(watchId); lastLocalPosition.current = null; document.removeEventListener('visibilitychange', update); };
  }, [user, profile?.is_online, profile?.verification_status, isEcoMode, availabilityConfirmed, activeOrders.length > 0]);

  const loadingRef = useRef(loading);
  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  // Auth Listener
  useEffect(() => {
    setTimeout(() => addBootLog('INIT PROTOCOL: AUTH_SEQUENCE'), 0);
    const bootTimeout = setTimeout(() => {
      if (loadingRef.current) {
        addBootLog('ERR: AUTH_TIMEOUT - PROCEEDING');
        setLoading(false);
      }
    }, 3000); // Fast 3s safety timeout per integration rules

    try {
      const app = getFirebaseApp();
      if (!app) throw new Error('Firebase authentication is unavailable.');
      const unsubscribe = onAuthStateChanged(getAuth(app), (firebaseUser) => {
        const nextFirebaseUid = firebaseUser?.uid ?? null;
        const identityChanged = firebaseUidRef.current !== nextFirebaseUid;
        firebaseUidRef.current = nextFirebaseUid;

        if (identityChanged) {
          readGate.current.reset();
          availabilityPending.current = null;
          setAvailabilityUpdating(false);
          setAvailabilityConfirmed(false);
          isMockedRef.current = false;
          setSelectedTrackingOrderId(null);
          setVerificationRefreshing(false);
          setProfile(null);
          setLocalGps(null);
          setWorkingAreaSelection(null);
          setOfferReadState('idle');setActiveReadState('idle');setHistoryReadState('idle');
          setProfileMissing(false);
          setProfileLoadError(null);
          setConnections([]);
          setAvailableOrders([]);
          setActiveOrders([]);
          setHistory([]);
                setLoading(Boolean(firebaseUser));
        }

        setUser(firebaseUser ? mapFirebaseUser(firebaseUser) : null);
        if (!firebaseUser) {
          setLoading(false);
        }
        clearTimeout(bootTimeout);
      }, () => {
        firebaseUidRef.current = null;
        readGate.current.reset();
        availabilityPending.current = null;
        setAvailabilityUpdating(false);
        setAvailabilityConfirmed(false);
        isMockedRef.current = false;
        setSelectedTrackingOrderId(null);
        setUser(null);
        setProfile(null);
        setLocalGps(null);
        setWorkingAreaSelection(null);
        setOfferReadState('idle');
        setProfileMissing(false);
        setProfileLoadError(null);
        setConnections([]);
        setAvailableOrders([]);
        setActiveOrders([]);
        setHistory([]);setActiveReadState('idle');setHistoryReadState('idle');
            setLoading(false);
        clearTimeout(bootTimeout);
      });
      return () => {
        unsubscribe();
        clearTimeout(bootTimeout);
      };
    } catch {
      setTimeout(() => addBootLog('CRITICAL: AUTH_FAILURE'), 0);
      setTimeout(() => setLoading(false), 0);
      clearTimeout(bootTimeout);
    }
  }, []);

  // Timer for countdowns
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000); // Update every 1s for live countdowns
    return () => clearInterval(interval);
  }, []);

  // API-only read reconciliation. No hidden-page polling, raw table subscriptions
  // or automatic retries of mutations. Active orders remain readable on resume.
  useEffect(() => {
    if (!user || isOffline) return;
    const timer = setTimeout(() => void fetchProfile(), 0);
    return () => clearTimeout(timer);
  }, [user, isOffline, fetchProfile]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => void fetchConnectionsAndOrders(), 0);
    return () => clearTimeout(timer);
  }, [user, fetchConnectionsAndOrders]);

  useEffect(() => {
    if (!user || isOffline) return;
    const timer = setTimeout(() => { void fetchActiveOrdersAndHistory(view === 'log' || view==='dash'); warnAboutLegacyOrderQueue(); }, 0);
    return () => clearTimeout(timer);
  }, [user, isOffline, fetchActiveOrdersAndHistory, view, warnAboutLegacyOrderQueue]);

  useEffect(() => {
    if (!user) return;
    let lastRefresh = Date.now();
    const reconcile = (force = false) => {
      if (document.hidden || !navigator.onLine) return;
      const elapsed = Date.now() - lastRefresh;
      if (!force && !shouldRefreshRider(true, true, Boolean(profile?.is_online || activeOrders.length), elapsed)) return;
      // Focus, visibility and online events can arrive together.
      if (force && elapsed < 1000) return;
      lastRefresh = Date.now();
      void fetchProfile();
      void fetchConnectionsAndOrders();
      void fetchActiveOrdersAndHistory(view === 'log');
    };
    const wake = () => reconcile(true);
    const interval = setInterval(() => reconcile(), 30_000);
    window.addEventListener('focus', wake);
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', wake);
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [user, profile?.is_online, Boolean(activeOrders.length), view === 'log', fetchProfile, fetchConnectionsAndOrders, fetchActiveOrdersAndHistory]);

  // Alert assignment sensing hook
  const prevActiveOrdersLengthRef = useRef(0);
  useEffect(() => {
    if (activeOrders.length > prevActiveOrdersLengthRef.current && prevActiveOrdersLengthRef.current === 0) {
      audioSynth.playOrderAssigned();
      if (view !== 'move') toast.info('Active order', { description: 'Open Orders to continue.', duration: 2500, id: 'rider-assigned' });
    }
    prevActiveOrdersLengthRef.current = activeOrders.length;
  }, [activeOrders.length, view]);

  // Push is intentionally not registered until a rider-scoped server device contract is ready.
  // Actions
  const handleUpdateStatus = useCallback(async (
    orderId: string,
    status: DeliveryStatus,
    deliveryProof?: string,
  ): Promise<boolean> => {
    if (!profile || profile.verification_status!=='approved' || !user || activeReadState!=='ready' || mutationPending.current || claimPending.current) return false;
    const orderToUpdate = activeOrders.find(o => o.id === orderId);
    if (!orderToUpdate) return false;
    if (!navigator.onLine) {
      toast.error('Connect to the internet before changing a delivery. No change was saved.');
      return false;
    }
    if (status === 'delivered' && isMockedRef.current) {
      toast.error('Real location required. Cannot confirm arrival with mocked GPS.', { duration: 5000 });
      return false;
    }

    mutationPending.current=true;deliveryEpoch.current++;
    try {
    const mutationGeneration = readGate.current.generation();
    const toastId = toast.loading('Confirming delivery state with LocalEats…');
    let result;
    if (status === 'picked_up') {
      result = await markOrderPickedUp({ order_id: orderId });
    } else if (status === 'delivering') {
      result = await markOrderDelivering({ order_id: orderId });
    } else if (status === 'delivered') {
      if (!deliveryProof?.trim()) {
        toast.error('Enter the customer PIN or scan the delivery QR code.', { id: toastId });
        return false;
      }
      result = await completeDelivery({ order_id: orderId, delivery_pin: deliveryProof.trim() });
    } else {
      toast.error('This delivery action needs a server-side support workflow and was not changed.', { id: toastId });
      return false;
    }

    if (!currentSession(user.id, mutationGeneration)) { toast.dismiss(toastId); return false; }
    const confirmedOrder = result.data?.order ? riderOrderForView(result.data.order) as unknown as DeliveryOrder : undefined;
    if (!result.success || !confirmedOrder?.id) {
      setActiveReadState('unavailable');
      if(mustClearRiderReads(result.error?.code)){setActiveOrders([]);setHistory([]);setHistoryReadState('unavailable');}
      toast.error(result.error?.message || 'The server did not confirm this delivery change.', { id: toastId });
      return false;
    }

    if (status === 'delivered') {
      setActiveOrders(prev => prev.filter(order => order.id !== orderId));
      setHistory(prev => [ledgerOrderForView(confirmedOrder as unknown as Record<string,unknown>) as unknown as DeliveryOrder, ...prev.filter(order => order.id !== orderId)]);
      const earnings = 'earnings_awarded' in (result.data ?? {})
        ? Number((result.data as { earnings_awarded?: number }).earnings_awarded ?? 0)
        : 0;
      toast.success(
        earnings > 0 ? `Delivery completed. R${earnings.toFixed(2)} credited by the server.` : 'Delivery completed.',
        { id: toastId },
      );
    } else {
      setActiveOrders(prev => prev.map(order => order.id === orderId ? confirmedOrder : order));
      toast.success(status === 'picked_up' ? 'Pickup confirmed by the server.' : 'Delivery started and was confirmed by the server.', { id: toastId });
    }
    return true;
    } finally { deliveryEpoch.current++;mutationPending.current=false; }
  }, [activeReadState,activeOrders, profile, setActiveOrders, setHistory, user,currentSession]);

  const confirmOnlineToggle = useCallback(async () => {
    if (!profile || !user || !navigator.onLine || !availabilityConfirmed || availabilityPending.current) return;
    const generation = readGate.current.generation();
    const newStatus = !profile.is_online;
    if (!canToggleRiderAvailability(profile.verification_status, profile.is_online)) {
      toast.error(getRiderVerificationView(profile.verification_status).message);
      return;
    }
    const pending = {};
    availabilityPending.current = pending;
    setAvailabilityUpdating(true);
    try {
      const confirmed = await setRiderAvailability(newStatus);
      if (!currentSession(user.id, generation) || !navigator.onLine) return;
      setProfile(current => current ? { ...current, ...mapAccessProfile(confirmed) } : mapAccessProfile(confirmed));
      setAvailabilityConfirmed(true);
      if (newStatus) {
        toast.success('Availability confirmed. Delivery alerts are not enabled yet.', { duration: 5000 });
      } else {
        setAvailableOrders([]);
        toast.success('Offline. Not taking orders.');
      }
    } catch (error) {
      if (currentSession(user.id, generation)) {
        setAvailabilityConfirmed(false);
        toast.error(error instanceof Error ? error.message : 'Availability could not be updated.');
      }
    } finally {
      if (availabilityPending.current === pending) {
        availabilityPending.current = null;
        setAvailabilityUpdating(false);
        if (navigator.onLine && firebaseUidRef.current === user.id && !currentSession(user.id, generation)) void fetchProfile();
      }
    }
  }, [profile, user, availabilityConfirmed, currentSession, fetchProfile, setAvailableOrders]);

  const toggleOnline = useCallback(async () => {
    if (!profile || !availabilityConfirmed || !navigator.onLine || availabilityPending.current) return;
    
    if (profile.is_online && activeOrders.length > 0) {
      setShowOfflineWarning(true);
      return;
    }

    await confirmOnlineToggle();
  }, [profile, activeOrders, availabilityConfirmed, confirmOnlineToggle]);

  const updateVehicle = async (type: UserVehicle) => {
    if (!profile || !user) return;
    const generation = readGate.current.generation();
    try {
      const confirmed = await saveRiderProfile({
        full_name: profile.full_name || profile.name,
        phone: profile.phone || '',
        vehicle_type: type,
      });
      if (!currentSession(user.id, generation)) return;
      setProfile(current => current ? { ...current, ...mapAccessProfile(confirmed) } : mapAccessProfile(confirmed));
      toast.success('Vehicle type updated.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Vehicle type could not be updated.');
    }
  };

  const handleOnboardingComplete = async () => {
    if (onboardingMode === 'onboarding') {
      localStorage.setItem('localeats_onboarding_seen', 'true');
      setProfile(prev => prev ? { ...prev, onboarding_complete: true } : null);
      addBootLog('SYS_READY: OPERATOR_CERTIFIED');
      setShowRiderTour(true);
    }
    setShowOnboarding(false);
  };

  const handleOrderAccept = async (orderId: string):Promise<boolean> => {
    if(claimPending.current || mutationPending.current || offerReadState!=='ready' || !visibleAvailableOrders.some(o=>o.id===orderId))return false;
    if (!profile || !user || !availabilityConfirmed || !profile.is_online || profile.verification_status !== 'approved' || availabilityPending.current) { toast.error('Confirm your availability before accepting an order.'); return false; }

    if (activeOrders.length >= 2) {
      toast.error("Active load limit reached. Complete an active delivery first.");
      return false;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast.error("You must be online to claim a delivery.");
      return false;
    }

    claimPending.current=true;deliveryEpoch.current++;
    try {
    const generation = readGate.current.generation();
    const result = await claimDeliveryMission({ order_id: orderId });
    if (!currentSession(user.id, generation)) return false;
    if (!result.success || !result.data?.order) {
      setOfferReadState('unavailable');
      toast.error(result.error?.message || "This delivery could not be claimed.");
      return false;
    }

    const confirmedOrder = riderOrderForView(result.data.order) as unknown as DeliveryOrder;
    setAvailableOrders((current) => current.filter((order) => order.id !== orderId));
    setActiveOrders((current) => [
      ...current.filter((order) => order.id !== orderId),
      confirmedOrder,
    ]);
    if ("vibrate" in navigator) navigator.vibrate([100, 50, 100]);
    toast.success("Delivery claimed", { duration: 1800, id: "rider-claim-confirmed" });
    setActiveReadState('ready');
    setView("move");
    return true;
    } finally { deliveryEpoch.current++;claimPending.current=false; }
  };

  const handlePair = async (code: string) => {
    if (!user || !profile) return;
    const generation = readGate.current.generation();
    const cleanCode = code.trim();
    if (!/^\d{6}$/.test(cleanCode)) throw new Error('Enter the 6-digit code from the merchant.');
    addBootLog(`HANDSHAKE_INIT: CODE_${cleanCode}`);
    const requested = await requestRiderConnection(cleanCode);
    if (!currentSession(user.id, generation)) return;
    setConnections(current => [
      requested as ShopConnection,
      ...current.filter(connection => String(connection.id) !== String(requested.id)),
    ]);
    if (navigator.vibrate) navigator.vibrate([50, 100, 50]);
    toast.success('Pairing request sent.', {
      description: requested.status === 'approved'
        ? `Approved connection to ${requested.shop.name || 'the shop'}.`
        : `Waiting for ${requested.shop.name || 'the merchant'} to approve your request.`,
      style: { background: '#050505', color: '#10b981', border: '1px solid #10b981' }
    });
    setView('hub');
    try {
      const refreshed = await getRiderConnections();
      if (currentSession(user.id, generation)) setConnections(refreshed as ShopConnection[]);
    } catch {
      toast.error('Request saved, but shop connections could not be refreshed.');
    }

  };

  if (loading) {
    return <MainBootstrapSkeleton isHighContrastMode={isHighContrastMode} />;
  }

  if (!user) return <AuthView />;

  if (!profile) {
    if (profileMissing) {
      return (
        <ProfileCompletionView
          user={user}
          onSaved={(savedProfile) => {
            if (firebaseUidRef.current !== user.id || !navigator.onLine) return;
            setAvailabilityConfirmed(true);
            setProfile(mapAccessProfile(savedProfile));
            setProfileMissing(false);
            setProfileLoadError(null);
          }}
        />
      );
    }

    if (profileLoadError) {
      return (
        <div className="min-h-screen bg-black text-white flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl border border-red-500/30 bg-rider-surface p-6 text-center">
            <ShieldAlert className="mx-auto mb-4 h-10 w-10 text-red-400" />
            <h1 className="text-xl font-black uppercase italic">Rider profile unavailable</h1>
            <p className="mt-3 text-sm text-rider-secondary">{profileLoadError}</p>
            <button type="button" onClick={() => void fetchProfile()} className="mt-6 w-full rounded-xl bg-rider-action py-3 text-sm font-black uppercase text-black">Retry profile load</button>
            <button type="button" onClick={() => { const app = getFirebaseApp(); if (app) void firebaseSignOut(getAuth(app)); }} className="mt-3 w-full py-2 text-xs font-bold text-rider-secondary">Sign out</button>
          </div>
        </div>
      );
    }

    return <MainBootstrapSkeleton isHighContrastMode={isHighContrastMode} />;
  }

  const consoleState = getRiderConsoleState({networkConnected:!isOffline,profileConfirmed:availabilityConfirmed,verification:profile.verification_status,isOnline:profile.is_online,updating:availabilityUpdating});
  const primaryView = getRiderPrimaryView(view);
  const gpsView=riderGpsView(localGps,now);
  const activePresentation = getRiderActivePresentation(view, activeOrders.length);
  const statusTone = consoleState==='offline'||consoleState==='disconnected'?'red':consoleState==='online'?'green':'amber';
  const approvedConnectionCount = connections.filter(connection => connection.status === 'approved').length;

  return (
    <div className={cn(
      "min-h-[100dvh] flex flex-col bg-rider-canvas text-rider-content font-body selection:bg-rider-action selection:text-black relative transition-all duration-[600ms] ease-in-out"
    )}>
      <Toaster position="top-center" theme="dark" richColors />



      {/* Sticky Corner Banner for Pending Kota/Braai Orders */}
      {allowVisualSimulator && simulatedOrders.some(o => o.delivery_status === 'finding_rider') && (
        <div className="fixed top-24 right-4 z-[999] max-w-sm w-80 bg-rider-surface/95 backdrop-blur-md border border-amber-500/30 rounded-2xl p-4 shadow-[0_0_30px_rgba(245,158,11,0.2)] pointer-events-auto text-left">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rider-action animate-ping" />
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">Pending: Looking for a Rider</span>
            </div>
            <button 
              onClick={() => {
                const pendingOrder = simulatedOrders.find(o => o.delivery_status === 'finding_rider');
                if (pendingOrder) {
                  setSimulatedOrders(prev => prev.map(o => o.id === pendingOrder.id ? { ...o, delivery_status: 'cancelled', status: 'cancelled' } : o));
                  toast.error("Order search cancelled.");
                }
              }}
              className="text-rider-muted hover:text-rider-secondary transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          
          {(() => {
            const pendingOrder = simulatedOrders.find(o => o.delivery_status === 'finding_rider')!;
            const dState = dispatchState[pendingOrder.id];
            
            return (
              <div className="space-y-2">
                <div className="flex justify-between items-center bg-rider-raised/50 p-2 rounded-xl border border-rider-outline">
                  <div>
                    <p className="text-[11px] font-black text-white uppercase">{formatOrderItem(pendingOrder.product_name || (pendingOrder.items && pendingOrder.items[0])) || 'Special Order'}</p>
                    <p className="text-[9px] font-medium text-rider-secondary">{pendingOrder.restaurant_name}</p>
                  </div>
                  <p className="text-xs font-bold text-rider-action">R{pendingOrder.total_price.toFixed(2)}</p>
                </div>
                
                <div className="text-[10px] space-y-1 bg-rider-raised/80 p-2.5 rounded-xl border border-rider-outline">
                  <div className="flex items-center justify-between">
                    <span className="text-rider-muted">Dispatch Stage:</span>
                    <span className="text-white font-mono font-bold uppercase text-[9px] px-1.5 py-0.5 bg-rider-hover rounded">
                      {dState?.stage === 'notifying_rider1' && "Notifying Rider 1"}
                      {dState?.stage === 'rider1_deciding' && `Rider 1 Deciding (${dState.rider1Timer}s)`}
                      {dState?.stage === 'rider1_declined' && "Rider 1 Declined"}
                      {dState?.stage === 'notifying_rider2' && "Notifying Rider 2"}
                      {dState?.stage === 'rider2_deciding' && `Rider 2 Deciding (${dState.rider2Timer}s)`}
                    </span>
                  </div>
                  
                  {dState?.stage === 'rider1_deciding' && (
                    <div className="flex gap-1.5 mt-2">
                      <button
                        onClick={() => {
                          setDispatchState(prev => ({
                            ...prev,
                            [pendingOrder.id]: {
                              stage: 'notifying_rider2',
                              rider1Timer: 0,
                              rider2Timer: 10
                            }
                          }));
                          setDispatchLog(prev => [
                            `[${new Date().toLocaleTimeString()}] ❌ [Manual Sim Override] Rider 1 (Thabo) DECLINED the order request.`,
                            `[${new Date().toLocaleTimeString()}] System Backend: Seamlessly re-routing the delivery ping to the next closest active Rider: You (the logged-in Rider)...`,
                            ...prev
                          ]);
                          toast.info("Simulated Rider 1 Decline! Routing to you...");
                        }}
                        className="flex-1 py-1 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 font-bold uppercase text-[8px] rounded-lg tracking-wider cursor-pointer"
                      >
                        Force Decline (Rider 1)
                      </button>
                      <button
                        onClick={() => {
                          setSimulatedOrders(prev => prev.map(o => o.id === pendingOrder.id ? {
                            ...o,
                            delivery_status: 'rider_assigned' as const,
                            status: 'preparing' as const,
                            rider_id: 'mock-rider-thabo',
                            rider_name: 'Thabo (Rider 1)',
                            rider_phone: '+27 82 111 2222'
                          } : o));
                          setDispatchState(prev => ({
                            ...prev,
                            [pendingOrder.id]: {
                              ...prev[pendingOrder.id],
                              stage: 'accepted'
                            }
                          }));
                          setDispatchLog(prev => [
                            `[${new Date().toLocaleTimeString()}] ✅ [Manual Sim Override] Rider 1 (Thabo) ACCEPTED the order request.`,
                            `[${new Date().toLocaleTimeString()}] System Backend: Updating order state across Customer UI & Merchant Dashboard. Meal preparation triggered!`,
                            ...prev
                          ]);
                          toast.success("Simulated Rider 1 Accept!");
                        }}
                        className="flex-1 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-rider-positive font-bold uppercase text-[8px] rounded-lg tracking-wider cursor-pointer"
                      >
                        Force Accept (Rider 1)
                      </button>
                    </div>
                  )}

                  {dState?.stage === 'rider2_deciding' && (
                    <div className="flex gap-1.5 mt-2">
                      <button
                        onClick={() => {
                          setSimulatedOrders(prev => prev.map(o => o.id === pendingOrder.id ? {
                            ...o,
                            delivery_status: 'rider_assigned' as const,
                            status: 'preparing' as const,
                            rider_id: 'mock-rider-sipho',
                            rider_name: 'Sipho (Rider 2)',
                            rider_phone: '+27 82 333 4444'
                          } : o));
                          setDispatchState(prev => ({
                            ...prev,
                            [pendingOrder.id]: {
                              ...prev[pendingOrder.id],
                              stage: 'accepted'
                            }
                          }));
                          setDispatchLog(prev => [
                            `[${new Date().toLocaleTimeString()}] ✅ [Manual Sim Override] Rider 2 (Sipho) ACCEPTED the order request.`,
                            `[${new Date().toLocaleTimeString()}] System Backend: Updating order state across Customer UI & Merchant Dashboard. Meal preparation triggered!`,
                            ...prev
                          ]);
                          toast.success("Simulated Rider 2 Accept!");
                        }}
                        className="w-full py-1 bg-rider-action/10 hover:bg-rider-action/20 border border-rider-action/30 text-rider-action font-bold uppercase text-[8px] rounded-lg tracking-wider cursor-pointer"
                      >
                        Force Accept (Rider 2)
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {showOnboarding && (
        <ProfileOnboarding 
          onComplete={handleOnboardingComplete} 
          mode={onboardingMode} 
          onStartInteractiveTour={() => {
            setShowOnboarding(false);
            setShowRiderTour(true);
          }}
        />
      )}

      {showRiderTour && (
        <RiderInteractiveTour 
          onComplete={() => setShowRiderTour(false)} 
          setView={setView} 
          currentView={view} 
        />
      )}
      
      {/* Offline Warning Modal */}
      <AnimatePresence>
        {showOfflineWarning && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/90 backdrop-blur-sm flex justify-center items-center p-6 pointer-events-auto"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-rider-raised border border-red-500/30 p-8 rounded-[2.5rem] max-w-sm w-full text-center shadow-[0_0_50px_rgba(239,68,68,0.15)] relative"
            >
              <ShieldAlert className="w-16 h-16 text-red-500 mx-auto mb-4 animate-pulse" />
              <h3 className="text-xl font-black uppercase text-white mb-2">Active Orders</h3>
              <p className="text-rider-secondary text-xs mb-8 leading-relaxed">
                You have active orders. Going offline will unassign you from these orders and may impact your activity rating. Are you sure you want to stop?
              </p>
              
              <div className="flex flex-col gap-3">
                <button 
                  onClick={async () => {
                    setShowOfflineWarning(false);
                    await confirmOnlineToggle();
                  }}
                  className="w-full py-4 bg-red-600 text-white font-black uppercase italic tracking-widest rounded-xl hover:bg-red-500 active:scale-95 transition-all text-sm shadow-lg shadow-red-600/20"
                >
                  Go Offline Anyway
                </button>
                <button 
                  onClick={() => setShowOfflineWarning(false)}
                  className="w-full py-4 bg-rider-hover text-rider-secondary font-bold uppercase tracking-widest rounded-xl hover:bg-zinc-700 active:scale-95 transition-all text-xs"
                >
                  Keep Working
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


      
      {/* Background Map layer is managed within specific views to prevent redundant instances */}
      
      {!activePresentation.fullMap && (
        <header data-tone={statusTone} className={cn('rider-status-frame fixed top-0 inset-x-0 h-[64px] bg-rider-canvas/95 backdrop-blur-md border-b z-50 flex items-center justify-between px-4 sm:px-6 gap-3 pointer-events-auto transition-colors duration-300')}>
          <button type="button" onClick={()=>setView('dash')} aria-label="LocalRider home" className="min-h-11 flex items-center text-lg font-bold tracking-tight text-white">Local<span className="text-rider-action">Rider</span></button>
          <RiderStateStrip state={consoleState} compact/>
          <button type="button" aria-label="Open profile" onClick={()=>setView('hub')} className="min-w-11 min-h-11 rounded-2xl border border-rider-outline bg-rider-raised flex items-center justify-center shrink-0"><AvatarThumbnail key={profile.id} profile={profile}/></button>
        </header>
      )}

      {/* Main Container */}
      <main className={cn(
        activePresentation.fullMap
          ? "fixed inset-0 z-[70] w-full h-[100dvh] overflow-hidden pointer-events-auto"
          : "flex-1 w-full max-w-5xl mx-auto pb-32 relative z-10 pointer-events-none px-3 xs:px-4 sm:px-6 pt-[64px]",
      )}>
        {(view==='feed'||view==='log'||(view==='move'&&!activePresentation.fullMap)) && <section aria-label="Order sections" className="pointer-events-auto sticky top-[64px] z-30 bg-rider-canvas py-3">
          <h1 className="text-xl font-bold text-white mb-3 px-1">Orders</h1>
          <div role="group" aria-label="Order filters" className="grid grid-cols-3 gap-1 rounded-full bg-rider-raised border border-rider-outline p-1">
            {([{id:'feed',label:'Available'},{id:'move',label:'Active'},{id:'log',label:'History'}] as const).map(item=><button key={item.id} id={`orders-${item.id}-tab`} type="button" aria-pressed={view===item.id} onClick={()=>setView(item.id)} className={cn('min-h-11 rounded-full text-sm font-semibold transition-colors duration-300',view===item.id?'bg-rider-warning-bg text-rider-warning':'text-rider-secondary hover:bg-rider-hover')}>{item.label}{item.id==='move'&&activeOrders.length>0?<span className="ml-1 inline-flex items-center gap-1 rounded-full bg-amber-950 px-1.5 text-xs text-amber-200"><span className={cn('active-order-dot',activePresentation.tabCue&&'active-order-pulse')} aria-hidden="true"/>{activeOrders.length}<span className="sr-only"> active orders</span></span>:null}</button>)}
          </div>
        </section>}
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={activePresentation.fullMap ? false : { opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: activePresentation.fullMap ? 0 : -20 }}
            transition={{ duration: activePresentation.fullMap ? 0 : 0.2, ease: "easeOut" }}
            className={cn("pointer-events-auto",activePresentation.fullMap&&"absolute inset-0 w-full h-full")}
          >
            {view === 'dash' && (
              <Dashboard profile={profile} todayEarnings={historyReadState==='ready'&&!isOffline?(()=>{const ledger=riderFeeSummary(history.filter(o=>isTodayLocal(o.updated_at)));return ledger.missingFees?null:ledger.knownFees;})():null} totalDeliveries={profile.total_deliveries} history={history}
                onToggleOnline={toggleOnline} setView={setView} connectionCount={approvedConnectionCount} availability={consoleState} refreshing={verificationRefreshing} onRefreshAvailability={()=>void refreshVerification()} activeCount={activeOrders.length} availableCount={visibleAvailableOrders.length} offerReadState={offerReadState}
                workingArea={workingArea} map={gpsView.usable && canShowRiderHomeMap(consoleState,localGps?.latitude,localGps?.longitude) ? <AppMapBackground isOnline={true} isVisible={true} riderProfileLat={localGps?.latitude} riderProfileLng={localGps?.longitude} riderFix={localGps} gpsNow={now} highContrast={isHighContrastMode}/> : null}/>
            )}
            {view === 'feed' && (
              <div className="space-y-6">
                <RiderOffers orders={consoleState==='online' && offerReadState==='ready' ? visibleAvailableOrders : []} connections={connections} now={now} setView={setView} onAccept={handleOrderAccept} isOnline={consoleState==='online'} offerReadState={offerReadState} onRefresh={fetchConnectionsAndOrders} activeCount={activeOrders.length}/>
              </div>
            )}
            {view === 'move' && (
              activeOrders.length > 0 ? (
                <div className="absolute inset-0 z-20 pointer-events-none flex flex-col">
                  <div className="absolute top-4 left-4 z-[90] pointer-events-auto max-w-[51%]"><RiderStateStrip state={consoleState} compact/></div>
                  {/* Back to orders */}
                  <div className="absolute top-4 right-4 pointer-events-auto z-[90]">
                    <button 
                      onClick={() => setView('feed')}
                      className="px-4 py-2.5 bg-rider-raised/90 hover:bg-rider-hover backdrop-blur-xl border border-rider-control-border/80 text-white font-bold rounded-full shadow-2xl pointer-events-auto flex items-center gap-2.5 active:scale-95 transition-all cursor-pointer group"
                    >
                      <ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" className="text-rider-secondary" />
                      <span className="text-[11px] font-semibold">Back to Orders</span>
                    </button>
                  </div>
                  <ActiveMissionView 
                    orders={activeOrders.map(order=>({...order,restaurant_name:merchantNameForOrder(order,connections)}))}
                    readState={isOffline?'unavailable':activeReadState} onRefresh={()=>fetchActiveOrdersAndHistory(false)} onCheckPosition={checkArrivalPosition}
                    onUpdateStatus={handleUpdateStatus} 
                    onShowTracking={(id) => {
                      setSelectedTrackingOrderId(id);
                      setView('tracking');
                    }}
                    profile={profile || undefined}
                    riderFix={localGps} gpsNow={now}
                    isHighContrastMode={isHighContrastMode}
                  />
                </div>
              ) : (
                <div className="min-h-[70vh] flex flex-col items-center justify-center p-6 text-center">
                  <div className="w-24 h-24 rounded-full bg-rider-raised border border-rider-outline flex items-center justify-center mb-6 relative">
                    <div className="absolute inset-0 rounded-full border border-rider-control-border animate-[ping_3s_ease-in-out_infinite]" />
                    <Navigation className="w-8 h-8 text-rider-muted" />
                  </div>
                  <h3 className="text-xl font-headline font-black italic uppercase text-white mb-2 tracking-tight">No active deliveries</h3>
                  <p className="text-xs font-bold uppercase tracking-widest text-rider-muted mb-8 max-w-[250px] leading-relaxed">Accepted deliveries will appear here.</p>
                  <button 
                    onClick={() => setView('feed')} 
                    className="px-6 py-3 bg-rider-action/10 text-rider-action border border-rider-action/30 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.15)]"
                  >
                    <List size={14} />
                    View available orders
                  </button>
                </div>
              )
            )}
            {view === 'log' && <RiderHistory history={history} connections={connections} readState={isOffline?'unavailable':historyReadState} onRefresh={()=>fetchActiveOrdersAndHistory(true)} now={now}/>}
            {view === 'tracking' && selectedTrackingOrderId && (
              <OrderTrackingScreen key={`${user.id}:${selectedTrackingOrderId}`} riderLocation={gpsView.usable&&localGps?[localGps.latitude,localGps.longitude]:null}
                orderId={selectedTrackingOrderId} 
                onBack={() => setView('move')} 
                isHighContrastMode={isHighContrastMode}
                riderId={user?.id}
              />
            )}
            {view === 'hub' && (
              <>
                <ProfileView key={profile.id}
                  profile={profile} 
                  connections={connections}
                  workingArea={workingArea} onSaveWorkingArea={area=>{localStorage.setItem(`localeats_work_area_${profile.id}`,area);setWorkingAreaSelection({profileId:profile.id,area});}}
                  onUpdateVehicle={updateVehicle} 
                  onLogout={async () => {
                    try {
                      const app = getFirebaseApp();
                      if (!app) throw new Error('Firebase authentication is unavailable.');
                      await firebaseSignOut(getAuth(app));
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : 'Sign out failed.');
                    }
                  }} 
                  onPair={() => {
                    setView('pair');
                  }}
                  onBack={() => setView('dash')}
                  isEcoMode={isEcoMode}
                  onToggleEcoMode={toggleEcoMode}
                  isHighContrastMode={isHighContrastMode}
                  onToggleHighContrastMode={toggleHighContrastMode}
                  notificationTitle={notificationTitle}
                  onUpdateNotificationTitle={(title) => {
                    setNotificationTitle(title);
                    localStorage.setItem('localeats_noti_title', title);
                  }}
                  notificationBody={notificationBody}
                  onUpdateNotificationBody={(body) => {
                    setNotificationBody(body);
                    localStorage.setItem('localeats_noti_body', body);
                  }}
                  onShowOnboarding={() => {
                    setOnboardingMode('helphub');
                    setShowOnboarding(true);
                  }}
                  onShowLegal={() => setShowLegalModal(true)}
                  onClearCache={clearCacheAndRefreshOrders}
                />
              </>
            )}
            {view === 'pair' && (
              <PairingView 
                connections={connections}
                onBack={() => setView('hub')} 
                onComplete={handlePair} 
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {activePresentation.cornerCue && (
        <button id="active-delivery-return" type="button" onClick={()=>setView('move')}
          className="fixed right-3 sm:right-6 bottom-[max(6rem,calc(env(safe-area-inset-bottom)+5.5rem))] z-[65] min-h-12 rounded-full bg-rider-surface border border-amber-500/60 shadow-lg text-amber-200 px-3 flex items-center gap-2 font-semibold text-xs pointer-events-auto">
          <span className="active-order-pulse shrink-0" aria-hidden="true"/>
          {activeOrders.length===1?'Active order':`${activeOrders.length} active orders`}
          <ChevronRight size={16} aria-hidden="true"/>
        </button>
      )}

      {/* HUD Navigation */}
      <AnimatePresence>
        {!activePresentation.fullMap && (
          <motion.nav 
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed bottom-0 left-0 w-full p-2 sm:p-4 md:p-6 pb-safe z-[60] pointer-events-auto bg-gradient-to-t from-black/80 to-transparent"
          >
            <div data-tone={statusTone} className={cn("rider-status-frame max-w-sm mx-auto bg-rider-raised/95 backdrop-blur-md border rounded-full p-1.5 flex items-center justify-between shadow-xl")}>
              {[
                { icon: House, label: 'Home', view: 'dash' },
                { icon: ClipboardList, label: 'Orders', view: 'feed', alert: activeOrders.length > 0 },
                { icon: UserRound, label: 'Profile', view: 'hub' },
              ].map((item) => {
                const isActive = primaryView === item.view;
                return (
                  <button
                    key={item.view}
                    id={`nav-${item.view}`}
                    aria-current={isActive?'page':undefined}
                    onClick={() => setView(item.view as AppView)}
                    className={cn(
                      "relative flex-1 flex flex-col items-center justify-center min-h-[44px] min-w-[44px] py-1.5 sm:py-3.5 rounded-full transition-smooth min-w-0 px-1 touch-target",
                      isActive 
                        ? "bg-rider-warning-bg text-rider-warning font-bold"
                        : "text-rider-secondary hover:text-rider-content hover:bg-rider-hover"
                    )}
                  >
                    {item.alert && <span className="absolute top-1.5 right-1.5 active-order-dot" aria-hidden="true" />}{item.alert&&<span className="sr-only">Active order available</span>}
                    <item.icon size={22} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
                    <span className="text-xs font-semibold mt-1 truncate max-w-full px-0.5 leading-none">{item.label}</span>

                  </button>
                );
              })}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showLegalModal && (
          <GlobalLegalModal onClose={() => setShowLegalModal(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}

import { ErrorNotificationOverlay } from './components/ErrorNotification';

export default function AppWithBoundary() {
  const handleReset = () => {
    console.warn("Initiating manual self-healing protocol from UI...");
    localStorage.clear();
    sessionStorage.clear();
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister();
        }
      });
    }
    setTimeout(() => {
      window.location.reload();
    }, 500);
  };

  return (
    <ErrorBoundary FallbackComponent={FallbackComponent} onReset={handleReset}>
      <App />
      <ErrorNotificationOverlay />
    </ErrorBoundary>
  );
}
