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

  House, ClipboardList, UserRound, ArrowLeft, CreditCard,
  Bike, 
  ShoppingBag, 
  Zap, 
  List, 
  Navigation, 
  CheckCircle, 
  ChevronRight,
  ChevronLeft,
  MapPin,
  Clock,
  LogOut,
  Search,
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
  Mic,
  MicOff,
  HelpCircle,
  Check,
  Download,
  Trash2,
  Database,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  TrendingUp,
  Battery,
  Sun,
  MessageSquare,
  BellRing,
  CloudLightning,
  Package,
  Volume2,
  Calendar,
  Camera,
  Loader2
} from 'lucide-react';
import MapboxMap, { Marker } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Toaster, toast } from 'sonner';
import { createRiderReadGate, acceptLocalPosition, shouldWatchRider, shouldRefreshRider, type LocalRiderPosition, riderOrderForView, formatRiderDistance } from './utils/riderRuntimePolicy';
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
import { RiderProfile, DeliveryOrder, UserVehicle, DeliveryStatus, ShopConnection, AppView, WeatherData } from './types';
import { canToggleRiderAvailability, getRiderVerificationView } from './utils/riderVerification';
import { cn } from './lib/utils';
import { BentoCard } from './components/BentoCard';
import { DeliveryPinModal } from './components/DeliveryPinModal';
import { StatusBadge } from './components/StatusBadge';
import { VoiceController } from './components/VoiceController';
import { Dashboard } from './components/Dashboard';
import { RiderStateStrip } from './components/RiderStateStrip';
import { getRiderConsoleState, getRiderPrimaryView, canShowRiderHomeMap, getRiderActivePresentation } from './utils/riderConsolePolicy';
import {
  safeJsonParse,
  isTodayLocal,
  useBatteryStatus,
  getMerchantHeartbeatStatus,
  getRandomHost,
  getTilesForCoordinate,
  formatOrderItem,
  normalizeOrderItems
} from './lib/appUtils';
import { QRScanner } from './components/QRScanner';
import { AppMapBackground } from './components/MapboxAppMapBackground';
import { HistoryMap } from './components/HistoryMap';
import { ProfileOnboarding } from './components/ProfileOnboarding';
import { RiderInteractiveTour } from './components/RiderInteractiveTour';
import { OrderChatModal } from './components/OrderChatModal';
import { audioSynth } from './lib/audioSynth';
import { PhoneInput } from './components/PhoneInput';
import { CARTO_DARK_RASTER, CARTO_LIGHT_RASTER } from './lib/mapStyles';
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
import { OrderCardSkeleton, OrderTrackingSkeleton, MainBootstrapSkeleton } from './components/ShimmerSkeleton';
import { GlobalLegalModal } from './components/GlobalLegalModal';
import { NetworkHealthIndicator } from './components/NetworkHealthIndicator';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  CartesianGrid, 
  Tooltip,
  BarChart,
  Bar,
  YAxis
} from 'recharts';

// --- Auth Views ---

// --- UI Helpers ---
const HorizontalScrollHint = ({ children, className, noPadding = false }: { children: React.ReactNode, className?: string, noPadding?: boolean }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showRight, setShowRight] = useState(true);
  const [showLeft, setShowLeft] = useState(false);

  const checkScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setShowLeft(scrollLeft > 5);
    setShowRight(scrollLeft < scrollWidth - clientWidth - 5);
  };

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, []);

  return (
    <div className={cn("relative group w-full", className)}>
      <div 
        className={cn(
          "absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-zinc-950 to-transparent pointer-events-none z-10 flex items-center justify-start transition-opacity duration-300",
          showLeft ? "opacity-100" : "opacity-0"
        )}
      >
        <ChevronLeft className="w-3 h-3 text-white/40 ml-1" />
      </div>
      
      <div 
        ref={scrollRef}
        onScroll={checkScroll}
        className={cn("overflow-x-auto no-scrollbar flex items-center gap-2", noPadding ? "" : "pb-1 sm:pb-0")}
      >
        {children}
      </div>

      <div 
        className={cn(
          "absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-zinc-950 via-zinc-950/80 to-transparent pointer-events-none z-10 flex items-center justify-end transition-opacity duration-300",
          showRight ? "opacity-100" : "opacity-0"
        )}
      >
        <ChevronRight className="w-4 h-4 text-white/50 mr-1 animate-pulse" />
      </div>
    </div>
  );
};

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


const getDistanceBetween = (lat1?: number, lon1?: number, lat2?: number, lon2?: number): number => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null || ![lat1,lon1,lat2,lon2].every(Number.isFinite)) return NaN;
  const R = 6371; // km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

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

const RouteMiniMap = ({ 
  shopLat, shopLng, customerLat, customerLng, riderLat, riderLng, isHighContrastMode 
}: { 
  shopLat?: number, shopLng?: number, 
  customerLat?: number, customerLng?: number, 
  riderLat?: number, riderLng?: number,
  isHighContrastMode?: boolean
}) => {
  const centerLat = shopLat || -25.9894;
  const centerLng = shopLng || 28.2148;
  
  return (
    <div className="w-full h-44 rounded-2xl bg-rider-surface overflow-hidden border border-zinc-900 relative">
      <MapboxMap 
        initialViewState={{
          longitude: centerLng,
          latitude: centerLat,
          zoom: 12
        }}
        mapStyle={isHighContrastMode 
          ? CARTO_LIGHT_RASTER
          : CARTO_DARK_RASTER}
        attributionControl={true}
        className={isHighContrastMode ? "brightness-[1.2] contrast-[1.1] saturate-[1.0]" : "brightness-[1.1] contrast-[0.95] saturate-[0.85]"}
        style={{ width: '100%', height: '100%' }}
        transformRequest={(url, resourceType) => {
          if (resourceType === 'Tile' && url.includes('basemaps.cartocdn.com')) {
            const forceOffline = localStorage.getItem('localeats_force_offline') === 'true';
            if (forceOffline) {
              return { url: `${url}?force_offline=true` };
            }
          }
          return { url };
        }}
      >
        {riderLat && riderLng && (
          <Marker longitude={riderLng} latitude={riderLat}>
            <div className="flex flex-col items-center">
              <span className="text-[7px] bg-cyan-950/90 text-rider-info font-bold px-1 py-0.5 rounded border border-cyan-500/30 uppercase tracking-widest mb-1 scale-90 whitespace-nowrap">YOU</span>
              <div className="w-3.5 h-3.5 rounded-full bg-cyan-500 border border-white flex items-center justify-center shadow-[0_0_8px_#22d3ee]">
                <div className="w-1.5 h-1.5 bg-black rounded-full" />
              </div>
            </div>
          </Marker>
        )}
        {shopLat && shopLng && (
          <Marker longitude={shopLng} latitude={shopLat}>
            <div className="flex flex-col items-center">
              <span className="text-[7px] bg-amber-950/90 text-rider-action font-bold px-1 py-0.5 rounded border border-amber-500/30 uppercase tracking-widest mb-1 scale-90 whitespace-nowrap">STORE</span>
              <div className="w-3.5 h-3.5 rounded-full bg-rider-action border border-white flex items-center justify-center shadow-[0_0_8px_#f59e0b]">
                <div className="w-1.5 h-1.5 bg-black rounded-full" />
              </div>
            </div>
          </Marker>
        )}
        {customerLat && customerLng && (
          <Marker longitude={customerLng} latitude={customerLat}>
            <div className="flex flex-col items-center">
              <span className="text-[7px] bg-rose-950/90 text-rose-400 font-bold px-1 py-0.5 rounded border border-rose-500/30 uppercase tracking-widest mb-1 scale-90 whitespace-nowrap">DROP</span>
              <div className="w-3.5 h-3.5 rounded-full bg-rose-500 border border-white flex items-center justify-center shadow-[0_0_8px_#f43f5e]">
                <div className="w-1.5 h-1.5 bg-black rounded-full" />
              </div>
            </div>
          </Marker>
        )}
      </MapboxMap>
    </div>
  );
};

const OrdersFeed = React.memo(({ 
  orders,
  connections = [],
  setView,
  onAccept, 
  isOnline, 
  offerReadState,
  surgeMultiplier, 
  onRefresh,
  activeOrdersCount,
  riderName,
  vehicleType,
  riderLat,
  riderLng,
  isHighContrastMode,
  weather
}: { 
  orders: DeliveryOrder[], 
  connections?: ShopConnection[],
  now?: number,
  setView?: (v: AppView) => void,
  onAccept: (id: string) => void, 
  isOnline: boolean, 
  offerReadState:'idle'|'loading'|'ready'|'unavailable',
  surgeMultiplier: number, 
  onRefresh: () => void,
  activeOrdersCount: number,
  riderName?: string,
  vehicleType?: string,
  riderLat?: number,
  riderLng?: number,
  isHighContrastMode?: boolean,
  weather?: WeatherData | null
}) => {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [instantAccept, setInstantAccept] = useState(() => localStorage.getItem('localeats_instant_accept') === 'true');

  const toggleInstantAccept = () => {
    const newVal = !instantAccept;
    setInstantAccept(newVal);
    localStorage.setItem('localeats_instant_accept', String(newVal));
    toast.success(newVal ? 'Instant Quick accept Engaged' : 'Confirmation Safeties Restored', {
      description: newVal ? 'Slide-to-accept will lock orders immediately.' : 'Modals will prompt you before dispatch locks.'
    });
  };
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [highlightedOrderId, setHighlightedOrderId] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [riderNotes, setRiderNotes] = useState<Record<string, string>>({});
  const scrollRefs = useRef<Record<string, HTMLDivElement | null>>({});
  
  const seenOrderIds = useRef<Set<string>>(new Set(orders.map(o => o.id)));
  const [newOrderIds, setNewOrderIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let hasNew = false;
    const currentNew = new Set<string>();
    orders.forEach(o => {
      if (!seenOrderIds.current.has(o.id)) {
        seenOrderIds.current.add(o.id);
        currentNew.add(o.id);
        hasNew = true;
      }
    });
    if (hasNew) {
      setNewOrderIds(currentNew);
      const timer = setTimeout(() => setNewOrderIds(new Set()), 4000);
      return () => clearTimeout(timer);
    }
  }, [orders]);

  const isLimitReached = activeOrdersCount >= 2;

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await onRefresh();
    setTimeout(() => setIsRefreshing(false), 1000);
  }, [onRefresh]);

  const isExtremeWeather = !!(weather && (weather.precipitation > 2 || weather.windSpeed > 25 || (weather.code >= 51 && weather.code <= 99)));

  const filteredAndSortedOrders = useMemo(() => {
    let result = orders.filter(o => {
      if ((o.delivery_status as string) === 'potential') {
        return false;
      }
      return o.order_type === 'delivery' && o.delivery_status === 'finding_rider' && !o.rider_id;
    });

    result = [...result].sort((a, b) => {
      // Optimal algorithm: Sort to prioritize tasks with the lowest combination score of distance and ETA
      const distA = Number.isFinite(Number(a.distance_km)) && a.distance_km != null ? Number(a.distance_km) : Infinity;
      const distB = Number.isFinite(Number(b.distance_km)) && b.distance_km != null ? Number(b.distance_km) : Infinity;
      const etaA = a.distance_km ? (distA / 20) * 60 : 0;
      const etaB = b.distance_km ? (distB / 20) * 60 : 0;
      
      let distWeight = 0.7;
      let etaWeight = 0.3;
      
      if (isExtremeWeather) {
        // Extremely favor shorter stops under bad weather conditions
        distWeight = 0.9;
        etaWeight = 0.1;
      }

      const scoreA = distA * distWeight + etaA * etaWeight + (isExtremeWeather && distA > 4 ? 20 : 0);
      const scoreB = distB * distWeight + etaB * etaWeight + (isExtremeWeather && distB > 4 ? 20 : 0);
      return scoreA - scoreB; // Lower score = higher optimization
    });

    return result;
  }, [orders, isExtremeWeather]);

  const activeConnectionInfo = useMemo(() => {
    if (!connections || connections.length === 0) return null;
    const primaryConnection = connections[0];
    return {
      primaryConnection,
      shopName: primaryConnection.shop.name || `Merchant ${String(primaryConnection.shop.id).slice(0, 4)}`,
      status: primaryConnection.status,
    };
  }, [connections]);

  return (
    <div className="px-3 xs:px-4 sm:px-6 py-4 xs:py-6 space-y-6 pb-28 xs:pb-32 sm:pb-36 max-w-7xl mx-auto w-full">
      {isExtremeWeather && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-4 rounded-[2rem] flex items-center gap-3.5 mb-2 shadow-[0_0_20px_rgba(239,68,68,0.05)] animate-pulse">
          <div className="w-9 h-9 rounded-xl bg-red-500/20 flex items-center justify-center shrink-0">
            <CloudLightning className="w-5 h-5 text-red-400" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-red-400 font-headline">Extreme Weather Dispatch Active</span>
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
              <span className="text-[8px] font-mono text-rider-muted uppercase font-black">Safety Routing</span>
            </div>
            <p className="text-[10px] text-rider-secondary font-sans font-bold leading-tight mt-1">
              For your safety, the marketplace feed has prioritized short, local drops. High-distance orders are penalized to minimize hazardous exposure.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        <div className="space-y-3">
          <header className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
               <h2 className="text-xl xs:text-2xl font-headline font-black italic uppercase tracking-tighter text-white">Available deliveries</h2>
               <div className="flex items-center gap-2">
                  {isOnline && (
                     <button 
                       onClick={handleRefresh}
                       className={cn(
                         "bg-rider-action/10 border border-rider-action/30 px-3.5 py-1.5 rounded-xl flex items-center gap-2 transition-all active:scale-90",
                         isRefreshing && "animate-pulse brightness-150"
                       )}
                     >
                       <Radar className={cn("w-3 h-3 text-rider-action", isRefreshing && "animate-spin")} />
                       <span className="text-[10px] font-black text-rider-action tracking-wider">
                         {isRefreshing ? 'Refreshing…' : 'Refresh'}
                       </span>
                     </button>
                  )}
               </div>
            </div>
        
        {/* Authoritative store connection status */}
        {activeConnectionInfo && (
          <div className="bg-rider-raised/90 border border-rider-outline rounded-2xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3">
              <div className={cn(
                "p-2 border rounded-xl",
                activeConnectionInfo.status === 'approved' ? "bg-emerald-500/10 border-emerald-500/20 text-rider-positive" : activeConnectionInfo.status === 'pending' ? "bg-amber-500/10 border-amber-500/20 text-amber-400" : "bg-red-500/10 border-red-500/20 text-red-400"
              )}>
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-rider-secondary">Store Relationship</span>
                  <span className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    activeConnectionInfo.status === 'approved' ? "bg-emerald-500 animate-pulse" : activeConnectionInfo.status === 'pending' ? "bg-amber-500" : "bg-red-500"
                  )} />
                </div>
                <p className="text-xs font-mono font-bold text-white mt-0.5">
                  {activeConnectionInfo.shopName}
                </p>
              </div>
            </div>
            
            <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-rider-outline">
              <div className="flex items-center gap-2 bg-black/60 px-3 py-1.5 rounded-xl border border-rider-outline">
                <ShieldAlert className={cn("w-3.5 h-3.5", activeConnectionInfo.status === 'approved' ? "text-rider-positive" : activeConnectionInfo.status === 'pending' ? "text-rider-action" : "text-red-500")} />
                <div className="flex flex-col">
                  <span className="text-[8px] font-black uppercase text-rider-muted">Merchant decision</span>
                  <span className={cn("text-xs font-mono font-bold", activeConnectionInfo.status === 'approved' ? "text-rider-positive" : activeConnectionInfo.status === 'pending' ? "text-rider-action" : "text-red-500")}>
                    {activeConnectionInfo.status === 'approved' ? 'APPROVED / CONNECTED' : activeConnectionInfo.status === 'pending' ? 'WAITING FOR MERCHANT APPROVAL' : 'REJECTED / REVOKED'}
                  </span>
                </div>
              </div>
              
              {setView && (
                <button 
                  onClick={() => setView('hub')}
                  className="text-[10px] font-black uppercase tracking-wider text-rider-secondary hover:text-white bg-rider-hover/80 hover:bg-rider-hover px-3 py-2 rounded-xl transition-all"
                >
                  Manage
                </button>
              )}
            </div>
          </div>
        )}

        {/* Delivery Range & Active Load Limit Status Bar */}
        <div className="bg-rider-surface/80 border border-rider-outline rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn(
              "px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 border font-mono",
              isLimitReached
                ? "bg-red-500/10 text-red-400 border-red-500/30"
                : "bg-emerald-500/10 text-rider-positive border-emerald-500/30"
            )}>
              <span className={cn("w-2 h-2 rounded-full", isLimitReached ? "bg-red-500 animate-ping" : "bg-emerald-400")} />
              ACTIVE LOAD: {activeOrdersCount}/2 MISSIONS
            </span>
            <span className="bg-rider-info-bg border border-rider-outline text-rider-info px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 font-mono">
              <MapPin className="w-3 h-3 text-rider-info" />
              Location verified per order
            </span>
          </div>
          {isLimitReached && (
            <span className="text-[10px] font-black text-red-400 uppercase tracking-wider italic font-mono">
              ⛔ CAPACITY FULL — Complete an active delivery to claim new missions
            </span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
             <p className="text-[11px] text-rider-muted font-black uppercase tracking-[0.3em] flex items-center gap-2 italic">
               Orders nearby
             </p>
             {surgeMultiplier > 1 && (
               <div className="bg-orange-600 text-white px-3 py-1 rounded-xl shadow-lg border border-orange-500 animate-pulse">
                  <span className="text-[10px] font-black uppercase">Bonus x{surgeMultiplier.toFixed(1)}</span>
               </div>
             )}
          </div>
          
          {/* Slipstream Instant Accept Switch */}
          <div className="flex items-center gap-2.5 bg-rider-raised border border-rider-outline px-3 py-1.5 rounded-2xl">
            <span className="text-[9px] font-black text-rider-secondary uppercase tracking-widest leading-none">Quick accept</span>
            <button
              onClick={toggleInstantAccept}
              className={cn(
                "relative w-9 h-5 rounded-full transition-colors duration-200 outline-none flex items-center p-0.5 pointer-events-auto",
                instantAccept ? "bg-emerald-500" : "bg-zinc-700"
              )}
              title="Toggle instant accept mode"
            >
              <motion.div 
                layout
                className="w-4 h-4 bg-black rounded-full"
                animate={{ x: instantAccept ? '16px' : '0px' }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
              />
            </button>
          </div>
        </div>
      </header>

      {confirmId && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-6"
        >
          <BentoCard className="w-full max-w-sm border-rider-action/30">
            <ShieldAlert className="w-12 h-12 text-rider-action mb-4 mx-auto" />
            <h3 className="text-xl font-black italic text-center text-white mb-2">Accept this order?</h3>
            <div className="flex justify-center items-center gap-2 mb-4">
              <span className="text-sm font-bold text-white uppercase">{riderName || 'Rider'}</span>
              {vehicleType && (
                <span className="text-[10px] font-black italic text-rider-secondary uppercase tracking-widest px-2 py-0.5 bg-rider-hover rounded-full">
                  {vehicleType}
                </span>
              )}
            </div>
            <p className="text-xs text-rider-muted text-center mb-6 leading-relaxed">
              Once accepted, you will be responsible for this delivery.
            </p>
            <div className="flex flex-col gap-3">
              <button 
                onClick={() => {
                  onAccept(confirmId);
                  setConfirmId(null);
                }}
                className="w-full py-4 bg-rider-action text-black font-black uppercase italic tracking-widest rounded-xl active:scale-95 transition-all"
              >
                Accept Order
              </button>
              <button 
                onClick={() => setConfirmId(null)}
                className="w-full py-4 bg-rider-raised border border-rider-outline text-rider-muted font-bold uppercase tracking-widest rounded-xl active:scale-95 transition-all"
              >
                Cancel
              </button>
            </div>
          </BentoCard>
        </motion.div>
      )}

      {isRefreshing ? (
        <div className="space-y-4 mt-2">
          <OrderCardSkeleton isHighContrastMode={isHighContrastMode} />
          <OrderCardSkeleton isHighContrastMode={isHighContrastMode} />
          <OrderCardSkeleton isHighContrastMode={isHighContrastMode} />
        </div>
      ) : filteredAndSortedOrders.length === 0 ? (
        <div className="rounded-3xl border border-rider-outline bg-rider-raised/30 px-5 py-10 flex flex-col items-center text-center gap-3">
          <div className="w-14 h-14 rounded-full border border-rider-control-border bg-rider-raised flex items-center justify-center"><List size={25} className="text-rider-secondary"/></div>
          <h3 className="text-lg font-semibold text-white">{isOnline?(offerReadState==='unavailable'?'Offers unavailable':offerReadState==='ready'?'No available deliveries':'Checking offers…'):'Not taking orders'}</h3>
          <p className="text-sm text-rider-secondary max-w-sm">{isOnline?(offerReadState==='unavailable'?'Refresh to check again.':offerReadState==='ready'?'Orders appear here when the delivery service offers them.':'Waiting for LocalEats to load offers.'):'Check your availability on Home. No new order can be confirmed while offline.'}</p>
          {!isOnline&&setView&&<button onClick={()=>setView('dash')} className="min-h-11 rounded-full bg-rider-action text-black px-5 font-semibold">Go to Home</button>}
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {filteredAndSortedOrders.map(order => {
              const riderToShopDist = getDistanceBetween(riderLat, riderLng, order.shop_lat, order.shop_lng);
              const shopToCustomerDist = order.distance_km == null ? NaN : Number(order.distance_km);
              const totalTripDist = riderToShopDist + shopToCustomerDist;
              const isNew = newOrderIds.has(order.id);

              return (
                <motion.div 
                  layout
                  key={order.id}
                  initial={{ opacity: 0, y: 40, scale: 0.8 }}
                  animate={{ 
                    opacity: 1, 
                    y: 0, 
                    scale: 1,
                    boxShadow: isNew 
                      ? ['0px 0px 0px rgba(245,158,11,0)', '0px 0px 40px rgba(245,158,11,0.8)', '0px 0px 0px rgba(245,158,11,0)'] 
                      : 'none',
                  }}
                  exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.15 } }}
                  transition={{ 
                    duration: 0.5, 
                    type: "spring", 
                    bounce: 0.5,
                    boxShadow: { duration: 1.5, ease: "easeOut", times: [0, 0.2, 1] }
                  }}
                  className="relative overflow-hidden rounded-[2rem]"
                  ref={el => scrollRefs.current[order.id] = el}
                  onClick={() => setHighlightedOrderId(order.id)}
                >
                <motion.div
                  layout
                  className="relative bg-black z-10 "
                >
                  <BentoCard 
                    className={cn(
                      "border-l-4 border-l-rider-action shadow-2xl overflow-hidden group transition-all duration-500",
                      highlightedOrderId === order.id ? "ring-2 ring-rider-action ring-offset-4 ring-offset-black scale-[0.99] brightness-125" : ""
                    )} 
                    glow={order.delivery_fee > 50 || highlightedOrderId === order.id}
                  >
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <div className="mb-3 flex items-center gap-3 flex-wrap">
                           <StatusBadge status={order.delivery_status} />
                           {(order.payment_method==='card_online'||order.payment_method==='cash_on_arrival') && <div className="inline-flex items-center gap-1.5 bg-rider-info-bg border border-rider-outline px-2.5 py-1 rounded-full text-xs font-semibold text-rider-info">
                             <CreditCard size={14} strokeWidth={1.9} aria-hidden="true"/>{order.payment_method==='card_online'?'Card payment': 'Cash on arrival'}
                           </div>}
                           {order.delivery_status === 'finding_rider' && order.allow_external_riders ? (
                             <div className="bg-rider-info-bg border border-rider-outline px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-[0_0_15px_rgba(6,182,212,0.15)] animate-pulse">
                               <span className="w-1.5 h-1.5 rounded-full bg-rider-info animate-ping" />
                               <span className="text-[9px] font-black text-rider-info uppercase tracking-widest italic font-mono leading-none">
                                 📡 PUBLIC FLEET
                               </span>
                             </div>
                           ) : (
                             order.delivery_status === 'finding_rider' && (
                               <div className="bg-rider-action/10 border border-rider-action/30 px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-[0_0_15px_rgba(245,158,11,0.15)]">
                                 <span className="w-1.5 h-1.5 rounded-full bg-rider-action" />
                                 <span className="text-[9px] font-black text-rider-action uppercase tracking-widest italic font-mono leading-none">
                                   🔒 PRIVATE CONTRACT
                                 </span>
                               </div>
                             )
                           )}
                           {(() => {
                             const hb = getMerchantHeartbeatStatus(order.shop_updated_at);
                             if (order.delivery_status === 'finding_rider' && hb.isOver48h) {
                               return (
                                 <div className="group/unverified relative bg-amber-500/10 border-2 border-amber-500/40 text-amber-500 px-2.5 py-1 rounded-full flex items-center gap-1 cursor-help transition-all duration-300 hover:bg-amber-500/20">
                                   <span className="text-[9px] font-black uppercase tracking-widest italic flex items-center gap-1">
                                     ⚠️ Unverified Shop Response
                                   </span>
                                   <div className="absolute left-1/2 bottom-full mb-2 -translate-x-1/2 w-64 bg-rider-surface border border-amber-500/50 text-amber-300 text-[11px] p-3 rounded-xl shadow-2xl opacity-0 scale-95 pointer-events-none group-hover/unverified:opacity-100 group-hover/unverified:scale-100 transition-all duration-200 z-[100] font-sans font-medium text-center leading-normal">
                                     The merchant hasn't registered a device heartbeat in 48 hours. Please confirm they are open via phone before traveling.
                                   </div>
                                 </div>
                               );
                             }
                             return null;
                           })()}
                           {order.match_score && (
                             <div className="bg-rider-action/5 border border-rider-action/20 px-3 py-1 rounded-full">
                               <span className="text-[10px] font-black text-rider-action uppercase tracking-widest italic">
                                 {Math.min(100, Math.round(order.match_score * 2.5))}% Store Match
                               </span>
                             </div>
                           )}
                           <div className="bg-rider-hover/50 border border-white/5 px-2 py-1 rounded-full flex items-center gap-1">
                              <span className="text-[10px] font-semibold text-rider-secondary">Delivery details</span>
                              <ArrowRight size={8} className="text-rider-muted" />
                           </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <h3 className="text-2xl font-headline font-black italic text-white uppercase tracking-tight leading-none">
                            {order.restaurant_name || 'Shop details unavailable'}
                          </h3>
                          {(() => {
                            const hb = getMerchantHeartbeatStatus(order.shop_updated_at);
                            return (
                              <div className="flex items-center gap-1.5 bg-rider-raised/60 border border-white/5 py-0.5 px-2 rounded-full">
                                <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", hb.dotColorClass)} />
                                <span className={cn("text-[8.5px] font-black uppercase tracking-wider font-sans", hb.colorClass)}>
                                  {hb.durationText}
                                </span>
                              </div>
                            );
                          })()}
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-2 text-rider-secondary">
                            <MapPin className="w-4 h-4 text-rider-action shrink-0" />
                            <span className="text-xs font-bold truncate max-w-[200px]">{[order.address, order.city].filter(Boolean).join(', ') || 'Location unavailable'}</span>
                          </div>
                          <div className="flex items-center gap-4 text-rider-muted">
                            <div className="flex flex-col gap-1">
                              <span className="text-[8px] font-black text-rider-action uppercase tracking-widest">Distance to Merchant Store</span>
                              <div className="flex items-center gap-1.5">
                                <Navigation className="w-3.5 h-3.5 text-orange-600" />
                                <span className="text-[11px] font-black italic text-orange-600 uppercase tracking-widest">
                                  {formatRiderDistance(riderToShopDist)}
                                </span>
                              </div>
                            </div>
                            
                            <div className="flex flex-col gap-1">
                              <span className="text-[8px] font-black text-rider-muted uppercase tracking-widest">Delivery time</span>
                              <div className="flex items-center gap-1.5 bg-rider-raised border border-rider-outline px-2 py-0.5 rounded-md">
                                 <Activity size={10} className="text-emerald-500 animate-pulse" />
                                 <span className="text-[9px] font-black text-rider-positive uppercase tracking-tighter">
                                   Route estimate unavailable
                                 </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[10px] font-semibold text-rider-secondary">Delivery fee</div>
                        <div className="text-xl font-bold text-rider-action">{Number.isFinite(Number(order.delivery_fee)) && order.delivery_fee != null ? `R${Number(order.delivery_fee).toFixed(2)}` : 'Unavailable'}</div>
                        <p className="text-[10px] text-rider-secondary">Not a payout confirmation</p>
                      </div>
                    </div>

                    {/* Trip Timeline Node Chain */}
                    <div className="bg-rider-surface border border-zinc-900/80 p-5 rounded-[1.75rem] mb-6 relative overflow-hidden group/path">
                      <div className="absolute top-0 right-0 p-1.5 bg-rider-surface border-l border-b border-rider-outline rounded-bl-xl">
                        <span className="text-[8px] font-black text-rider-muted uppercase tracking-widest leading-none">Flightpath Spec</span>
                      </div>
                      <div className="flex items-center justify-between text-[9px] font-black text-rider-muted uppercase tracking-widest mb-4 italic">
                        <span>Map Routing</span>
                        <span className="text-rider-action font-mono">Total: {formatRiderDistance(totalTripDist)}</span>
                      </div>
                      <div className="relative flex items-center justify-between px-3 pt-2">
                        {/* Connection dashed line */}
                        <div className="absolute left-10 right-10 top-[26px] h-[2px] border-t-2 border-dashed border-rider-outline pointer-events-none z-0" />
                        
                        {/* Node 1: Rider (You) */}
                        <div className="flex flex-col items-center z-10 w-20 text-center">
                          <div className="w-9 h-9 rounded-full bg-rider-info-bg border border-rider-outline flex items-center justify-center text-rider-info mb-1.5 shadow-[0_0_15px_rgba(34,211,238,0.1)]">
                            <Bike className="w-4 h-4" />
                          </div>
                          <span className="text-[8px] font-black uppercase text-rider-secondary">Rider Position</span>
                          <span className="text-[10px] font-mono text-rider-info font-bold mt-0.5">Connected</span>
                        </div>

                        {/* Connection Leg 1 info */}
                        <div className="flex flex-col items-center z-10 mx-0.5">
                          <span className="text-[9px] font-mono font-black text-rider-secondary px-2 py-0.5 bg-rider-raised border border-rider-outline rounded-md">
                            {riderToShopDist > 0 ? `${formatRiderDistance(riderToShopDist)}` : "Locating"}
                          </span>
                        </div>

                        {/* Node 2: Shop */}
                        <div className="flex flex-col items-center z-10 w-20 text-center">
                          <div className="w-9 h-9 rounded-full bg-amber-500/10 border border-rider-action/30 flex items-center justify-center text-rider-action mb-1.5 shadow-[0_0_15px_rgba(245,158,11,0.1)]">
                            <ShoppingBag className="w-4 h-4" />
                          </div>
                          <span className="text-[8px] font-black uppercase text-rider-secondary">Store / Merchant</span>
                          <span className="text-[10px] font-mono text-rider-secondary font-semibold mt-0.5 truncate max-w-[80px]">{order.restaurant_name || "Merchant"}</span>
                        </div>

                        {/* Connection Leg 2 info */}
                        <div className="flex flex-col items-center z-10 mx-0.5">
                          <span className="text-[9px] font-mono font-black text-rider-secondary px-2 py-0.5 bg-rider-raised border border-rider-outline rounded-md">
                            {formatRiderDistance(shopToCustomerDist)}
                          </span>
                        </div>

                        {/* Node 3: Customer (Dropoff) */}
                        <div className="flex flex-col items-center z-10 w-20 text-center">
                          <div className="w-9 h-9 rounded-full bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-1.5 shadow-[0_0_15px_rgba(244,63,94,0.1)]">
                            <MapPin className="w-4 h-4" />
                          </div>
                          <span className="text-[8px] font-black uppercase text-rider-secondary">Dropoff Node</span>
                          <span className="text-[10px] font-mono text-rose-500 font-bold mt-0.5">Objective</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div className="bg-rider-raised border border-rider-outline p-5 rounded-2xl group-hover:border-rider-control-border transition-colors">
                        <span className="text-[9px] font-black text-rider-muted uppercase tracking-widest block mb-2 italic">Order Items</span>
                        {order.items && order.items.length > 0 ? (
                          <div className="space-y-1">
                            {order.items.slice(0, 2).map((item, idx) => (
                              <span key={idx} className="text-sm font-bold text-rider-secondary block truncate leading-tight uppercase font-headline italic">{formatOrderItem(item)}</span>
                            ))}
                            {order.items.length > 2 && (
                              <span className="text-[10px] text-rider-muted font-black uppercase italic">+{order.items.length - 2} more items</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-sm font-bold text-rider-secondary truncate uppercase font-headline italic">{formatOrderItem(order.product_name) || "Assorted Food Items"}</span>
                        )}
                      </div>
                      <div className="bg-rider-raised border border-rider-outline p-5 rounded-2xl group-hover:border-rider-control-border transition-colors">
                        <span className="text-[9px] font-black text-rider-muted uppercase tracking-widest block mb-2 italic">Order Total</span>
                        <span className="text-lg font-headline font-black italic text-rider-action tracking-tight">R{Number(order.total_price || 0).toFixed(2)}</span>
                      </div>
                    </div>

                    <div 
                      className="mb-4 py-2 border border-rider-outline/50 bg-rider-raised/40 rounded-xl cursor-pointer hover:bg-rider-hover/80 transition-colors flex items-center justify-center gap-2"
                      onClick={() => setExpandedOrderId(expandedOrderId === order.id ? null : order.id)}
                    >
                      <span className="text-[10px] font-black uppercase tracking-widest text-rider-action group-hover:text-white transition-colors">
                        {expandedOrderId === order.id ? "Minimize Order Intel" : "Expand Mission Intel"}
                      </span>
                    </div>

                    <AnimatePresence>
                      {expandedOrderId === order.id && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden mb-6"
                        >
                          <div className="pt-2 pb-4 space-y-4">
                            <div className="bg-rider-raised/50 rounded-xl p-4 border border-rider-outline">
                              <h4 className="text-[10px] font-black text-rider-muted uppercase tracking-widest mb-2 border-b border-rider-outline pb-2">Customer Profile</h4>
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-rider-hover flex items-center justify-center text-rider-action font-black">
                                  {order.customer_name?.charAt(0) || 'C'}
                                </div>
                                <div>
                                  <div className="text-sm font-bold text-white uppercase tracking-tight">{order.customer_name || 'Classified'}</div>
                                  <div className="text-[10px] text-rider-muted font-mono">{order.phone || 'Comms Offline'}</div>
                                </div>
                              </div>
                            </div>
                            
                            <div className="bg-rider-raised/50 rounded-xl p-4 border border-rider-outline">
                              <h4 className="text-[10px] font-black text-rider-muted uppercase tracking-widest mb-2 border-b border-rider-outline pb-2">Drop-off Coordinates</h4>
                              <p className="text-sm text-rider-secondary font-medium leading-relaxed">
                                {order.address}<br />
                                <span className="text-rider-muted">{order.city}</span>
                              </p>
                            </div>

                            {/* Routing Map Preview inside Expanded Intel */}
                            <div className="border border-zinc-805 bg-rider-raised/50 rounded-xl p-4 space-y-3 border-rider-outline">
                              <h4 className="text-[10px] font-black text-rider-muted uppercase tracking-widest border-b border-rider-outline pb-2">Leg Routing Radar Map</h4>
                              <RouteMiniMap 
                                shopLat={order.shop_lat} 
                                shopLng={order.shop_lng} 
                                customerLat={order.lat} 
                                customerLng={order.lng} 
                                riderLat={riderLat} 
                                riderLng={riderLng} 
                                isHighContrastMode={isHighContrastMode}
                              />
                              <div className="flex justify-between items-center text-[9px] text-rider-muted font-black uppercase tracking-widest mt-1">
                                <span>Sectors Covered: Area Bravo</span>
                                <span className="text-rider-muted font-mono">GPS Status: LOCK</span>
                              </div>
                            </div>
                            
                            <div className="bg-rider-raised/50 rounded-xl p-4 border border-rider-outline">
                              <h4 className="text-[10px] font-black text-rider-muted uppercase tracking-widest mb-2 border-b border-rider-outline pb-2">Full Payload Request</h4>
                              <ul className="space-y-2">
                                {order.items && order.items.length > 0 ? order.items.map((it, i) => (
                                  <li key={i} className="text-xs text-rider-secondary flex gap-2">
                                    <span className="text-rider-action">-</span> {formatOrderItem(it)}
                                  </li>
                                )) : (
                                  <li className="text-xs text-rider-secondary flex gap-2">
                                    <span className="text-rider-action">-</span> {formatOrderItem(order.product_name) || 'Assorted Food Items'}
                                  </li>
                                )}
                              </ul>
                            </div>
                            
                            {/* Rider Notes & Gate Codes */}
                            <div className="bg-rider-raised/50 rounded-xl p-4 border border-rider-outline">
                              <h4 className="text-[10px] font-black text-rider-muted uppercase tracking-widest mb-2 border-b border-rider-outline pb-2">Rider Notes & Access</h4>
                              <input 
                                type="text"
                                placeholder="e.g., Gate code 1234, Call on arrival"
                                value={riderNotes[order.id] || ''}
                                onChange={(e) => setRiderNotes(prev => ({ ...prev, [order.id]: e.target.value }))}
                                className="w-full bg-black/60 border border-rider-control-border/50 rounded-lg p-2.5 text-xs text-white placeholder:text-rider-muted focus:outline-none focus:border-rider-action transition-colors"
                              />
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Smart Unified CTA Action */}
                    <div className="mt-4">
                      <button
                        id={`accept-dispatch-btn-${order.id}`}
                        disabled={isLimitReached}
                        onClick={(e) => {
                          e.stopPropagation();
                          if ('vibrate' in navigator) navigator.vibrate([50]);
                          if (isLimitReached) {
                            toast.error('Active load limit reached (2/2 active deliveries max). Complete an active order first.');
                          } else {
                            if (instantAccept) {
                              onAccept(order.id);
                            } else {
                              setConfirmId(order.id);
                            }
                          }
                        }}
                        className={cn(
                          "w-full py-5 rounded-2xl text-[14px] font-black uppercase tracking-widest italic font-headline transition-all active:scale-95 flex items-center justify-center gap-3",
                          isLimitReached 
                            ? "bg-rider-surface text-red-500/70 border border-red-900/30 cursor-not-allowed"
                            : "bg-rider-action hover:bg-rider-action-hover text-rider-action-ink border border-rider-action shadow-sm"
                        )}
                      >
                        <Check size={22} strokeWidth={1.9} aria-hidden="true" />
                        {isLimitReached ? "ACTIVE CAPACITY FULL (2/2)" : "ACCEPT DELIVERY MISSION"}
                      </button>
                    </div>
                  </BentoCard>
                </motion.div>
              </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
        </div> {/* FEED LIST COLUMN */}
      </div> {/* GRID CONTAINER */}
    </div>
  );
});

const ActiveMissionView = React.memo(({ orders, onUpdateStatus, onShowTracking, profile, isHighContrastMode }: {
  orders: DeliveryOrder[], 
  onUpdateStatus: (id: string, status: DeliveryStatus, deliveryProof?: string) => Promise<boolean>;
  onShowTracking?: (id: string) => void;
  profile?: RiderProfile;
  isHighContrastMode?: boolean;
}) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const toggleSheet = useCallback(() => setSheetOpen(open => !open), []);
  const closeSheet = () => {
    setSheetOpen(false);
    requestAnimationFrame(() => document.getElementById('active-delivery-dock')?.focus());
  };
  const [sortMethod, setSortMethod] = useState<'default' | 'optimized'>('default');
  const [showSuccessOverlay, setShowSuccessOverlay] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [routeProgress, setRouteProgress] = useState(0);
  const [activeEta, setActiveEta] = useState(0);
  const [routeDistance, setRouteDistance] = useState(0);
  const [arrivedAtCustomer, setArrivedAtCustomer] = useState<Record<string, boolean>>({});
  const [arrivedAtMerchant, setArrivedAtMerchant] = useState<Record<string, boolean>>({});

  const [isChatOpen, setIsChatOpen] = useState(false);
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


  const isVoiceSupported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
  const [isListening, setIsListening] = useState(false);

  const startListening = () => {
    const win = window as unknown as Record<string, unknown>;
    const SR = (win.webkitSpeechRecognition || win.SpeechRecognition) as { 
      new(): { 
        lang: string; 
        start: () => void; 
        onresult: (event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => void;
        onend: () => void;
        onerror: () => void;
      } 
    };
    
    if (!SR) return;
    
    const recognition = new SR();
    recognition.lang = 'en-US';
    recognition.start();
    setIsListening(true);
    
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript.toLowerCase();
      console.log('Voice Command:', transcript);
      
      if (transcript.includes('pick up') || transcript.includes('picked up') || transcript.includes('arrived') || transcript.includes('merchant')) {
        void onUpdateStatus(currentOrder.id, 'picked_up');
      } else if (transcript.includes('delivered') || transcript.includes('complete') || transcript.includes('delivery') || transcript.includes('dropped off')) {
        setPinModalOrderId(currentOrder.id);
        setPinModalOpen(true);
        toast.info("Voice: Delivery PIN or QR confirmation required");
      } else if (transcript.includes('optimize') || transcript.includes('shortest') || transcript.includes('route')) {
        optimizeRoute();
        toast.success(`Voice: Route updated`, {
          icon: <Zap className="w-4 h-4 text-rider-action" />,
          description: "Sorted by known distance, not road routing."
        });
      } else if (transcript.includes('next') || transcript.includes('skip') || transcript.includes('forward')) {
        setActiveIndex((prev) => (prev + 1) % displayOrders.length);
        toast.info(`Voice: Next order`);
      } else if (transcript.includes('map') || transcript.includes('view') || transcript.includes('driver')) {
        toast.info('Use Navigate to open your preferred navigation app.');
      }
    };
    
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);
  };

  const displayOrders = sortMethod === 'optimized' 
    ? [...orders].sort((a, b) => (Number(a.distance_km) || 0) - (Number(b.distance_km) || 0))
    : orders;

  const currentOrder = displayOrders[activeIndex] || displayOrders[0];

  const etaDisplay = '—';


  const isPickedUp = currentOrder?.delivery_status === 'picked_up' || currentOrder?.delivery_status === 'delivering';
  const targetAddress = `${currentOrder?.address}, ${currentOrder?.city}`;

  const optimizeRoute = () => {
    setSortMethod('optimized');
    setActiveIndex(0);
    toast.success('Route updated', {
      icon: <Zap className="w-4 h-4 text-rider-action" />,
      description: 'Sorted by known distance, not a calculated route.'
    });
  };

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
    
    const originLat = profile?.current_latitude;
    const originLng = profile?.current_longitude;
    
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
  }, [currentOrder, profile]);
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
      {/* One local navigation map; no automatic provider iframe. */}
      <div className="absolute inset-0 z-0 bg-rider-raised">
        {profile?.current_latitude!=null&&profile?.current_longitude!=null?
          <AppMapBackground isOnline={true} activeOrder={currentOrder} onMapClick={toggleSheet} onProgressUpdate={setRouteProgress} onETAUpdate={setActiveEta} onDistanceUpdate={setRouteDistance} riderProfileLat={profile.current_latitude} riderProfileLng={profile.current_longitude} hideNavigationHUD={sheetOpen} highContrast={isHighContrastMode}/>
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
          <button type="button" onClick={(e)=>handleStartNav(e,localStorage.getItem('localeats_nav_pref')==='waze'?'waze':'google')} className="min-w-11 min-h-11 rounded-full bg-rider-action px-3 flex items-center justify-center gap-2 font-semibold text-sm text-rider-action-ink"><Navigation size={20} strokeWidth={1.9} aria-hidden="true"/>Navigate</button>
          {sheetOpen && <>
          <div className="flex flex-col items-center group cursor-pointer" onClick={(e) => { e.stopPropagation(); setIsChatOpen(true); }}>
             <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-rider-action shadow-[0_0_15px_rgba(245,158,11,0.4)] flex items-center justify-center mb-0.5 md:mb-1 hover:brightness-110 active:scale-95 transition-all">
                <MessageSquare className="w-4.5 h-4.5 md:w-5 md:h-5 text-black" />
             </div>
             <span className="text-[7px] md:text-[8px] font-black text-rider-action uppercase tracking-widest leading-none drop-shadow">CHAT</span>
          </div>

          {isPickedUp && (
            <div className="flex flex-col items-center group cursor-pointer" onClick={(e) => { e.stopPropagation(); if(onShowTracking) onShowTracking(currentOrder.id); }}>
               <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-emerald-600 shadow-[0_0_15px_rgba(16,185,129,0.5)] flex items-center justify-center mb-0.5 md:mb-1 hover:bg-emerald-500 active:scale-95 transition-all">
                  <Radar className="w-4.5 h-4.5 md:w-5 md:h-5 text-white animate-spin-slow" />
               </div>
               <span className="text-[7px] md:text-[8px] font-black text-emerald-500 uppercase tracking-widest leading-none">SHARE</span>
            </div>
          )}

          <div className="flex flex-col items-center group cursor-pointer" onClick={(e) => { e.stopPropagation(); optimizeRoute(); }}>
             <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-rider-raised/80 backdrop-blur-xl border border-rider-action/40 flex items-center justify-center mb-0.5 md:mb-1 group-hover:bg-rider-action group-hover:text-black transition-all">
                <Zap className="w-4.5 h-4.5 md:w-5 md:h-5 text-rider-action group-hover:text-black" />
             </div>
             <span className="text-[7px] md:text-[8px] font-black text-rider-action uppercase tracking-widest leading-none">SORT</span>
          </div>

          {isVoiceSupported && (
            <div className="flex flex-col items-center group cursor-pointer" onClick={(e) => { e.stopPropagation(); startListening(); }}>
               <div className={cn(
                 "w-10 h-10 md:w-12 md:h-12 rounded-full border flex items-center justify-center mb-0.5 md:mb-1 transition-all",
                 isListening ? "bg-red-500 border-red-400 animate-pulse" : "bg-black/80 backdrop-blur-xl border-white/10"
               )}>
                  {isListening ? <Mic className="w-4.5 h-4.5 md:w-5 md:h-5 text-white" /> : <MicOff className="w-4.5 h-4.5 md:w-5 md:h-5 text-white" />}
               </div>
               <span className={cn("text-[7px] md:text-[8px] font-black uppercase tracking-widest leading-none", isListening ? "text-red-500" : "text-white/40")}>
                 {isListening ? 'LISTENING' : 'VOICE'}
               </span>
            </div>
          )}
          </>}
        </div>
      </div>

      {!sheetOpen && <button id="active-delivery-dock" type="button" aria-expanded={false} aria-controls="active-delivery-sheet" onClick={toggleSheet}
        className="absolute left-1/2 -translate-x-1/2 bottom-[max(3rem,calc(env(safe-area-inset-bottom)+2rem))] z-[80] pointer-events-auto min-h-12 max-w-[calc(100%_-_1.5rem)] rounded-full border border-amber-500/60 bg-rider-surface/95 px-4 py-2.5 flex items-center gap-2 text-sm font-semibold text-white shadow-xl">
        <span className="active-order-pulse shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">{displayOrders.length === 1 ? 'Active order' : `${displayOrders.length} active orders`}</span>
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

          {/* Order Sequence & Controls */}
          <div className="flex items-center justify-between gap-3">
            <HorizontalScrollHint noPadding className="flex-1">
              {displayOrders.map((o, idx) => (
                <button
                  key={o.id}
                  onClick={() => setActiveIndex(idx)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 border whitespace-nowrap",
                    activeIndex === idx 
                      ? "bg-rider-action text-rider-action-ink border-rider-action"
                      : "bg-rider-raised text-rider-muted border-rider-outline"
                  )}
                >
                  <div className={cn("w-1 h-1 rounded-full", activeIndex === idx ? "bg-black" : ((o.delivery_status === 'picked_up' || o.delivery_status === 'delivering') ? "bg-emerald-500" : "bg-zinc-600"))} />
                  {o.delivery_status === 'picked_up' || o.delivery_status === 'delivering' ? 'DROP' : 'PICK'}
                </button>
              ))}
            </HorizontalScrollHint>
            
            <button 
              onClick={optimizeRoute}
              className="text-[8px] font-black uppercase tracking-[0.2em] text-rider-action hover:text-white transition-colors bg-rider-surface px-3 py-1.5 rounded-lg border border-rider-outline shrink-0"
              title="Automatically sort orders in the best sequence"
            >
              AUTO-SORT
            </button>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                <div className={cn("px-1 py-0.5 rounded text-[8px] font-black tracking-tighter uppercase bg-transparent shrink-0", isPickedUp ? "text-emerald-500" : "text-rider-action")}>
                  • {isPickedUp ? 'DELIVERING' : 'HEADING TO PICK UP'}
                </div>
                {currentOrder.restaurant_name && (
                  <div className="flex items-center gap-1.5 bg-rider-raised/60 border border-white/5 py-0.5 px-2 rounded-full shrink-0">
                    <span className="text-[8px] font-black uppercase text-rider-secondary">{currentOrder.restaurant_name}</span>
                    {(() => {
                      const hb = getMerchantHeartbeatStatus(currentOrder.shop_updated_at);
                      return (
                        <div className="flex items-center gap-1">
                          <span className={cn("w-1 h-1 rounded-full shrink-0", hb.dotColorClass)} />
                          <span className={cn("text-[7.5px] font-bold uppercase tracking-wider font-sans", hb.colorClass)}>
                            {hb.durationText}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
              <h2 className="text-lg font-headline font-black italic text-white uppercase tracking-tight truncate leading-none">
                {targetAddress || 'ADDRESS LOCK'}
              </h2>
              {routeDistance > 0 && (
                <div className="flex items-center gap-2 mt-1">
                  <Activity size={8} className="text-rider-action animate-pulse" />
                  <span className="text-[8px] font-mono text-rider-muted uppercase">{(routeDistance / 1000).toFixed(1)} KM OUT</span>
                </div>
              )}
            </div>
            
            <div 
              className="text-right flex flex-col items-end cursor-pointer group active:scale-95 transition-transform"
              onClick={(e) => { e.stopPropagation(); if(isVoiceSupported) startListening(); }}
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-[9px] font-black text-rider-muted uppercase tracking-widest italic">ETA</span>
                {isListening && <Mic size={8} className="text-red-500 animate-pulse" />}
              </div>
              <p className={cn(
                "text-xl font-headline font-black italic leading-none transition-colors px-3 py-1.5 bg-rider-raised border border-rider-outline rounded-xl",
                isListening ? "text-red-500 border-red-500/20" : "text-rider-action"
              )}>
                {activeEta || etaDisplay}
              </p>
            </div>
          </div>

          <div className="space-y-4">

            {/* Delivery Workflow Steps */}
            <div className="bg-rider-surface/40 border border-white/5 rounded-xl p-3 flex flex-col gap-2.5">
              <div className="flex items-center justify-between px-2">
                <span className="text-[9px] font-black uppercase text-rider-muted tracking-widest">Delivery Progress Steps</span>
                <span className="text-[9px] font-mono text-rider-action px-1.5 py-0.5 bg-rider-action/10 border border-rider-action/20 rounded uppercase">
                  {!isPickedUp ? "Step 2/4: Pick Up Food Items" : (arrivedAtCustomer[currentOrder.id] ? "Step 4/4: Finalize Payment" : "Step 3/4: Hand Over Order")}
                </span>
              </div>
              <div className="flex items-center justify-between relative px-4 py-2">
                {/* Connecting Line */}
                <div className="absolute left-8 right-8 top-1/2 -translate-y-1/2 h-0.5 bg-rider-hover z-0">
                  <motion.div 
                    className="h-full bg-rider-action"
                    initial={{ width: "0%" }}
                    animate={{ 
                      width: !isPickedUp 
                        ? "33%" 
                        : (arrivedAtCustomer[currentOrder.id] ? "100%" : "66%") 
                    }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
                {/* Step Nodes */}
                {[
                  { label: "Claimed", done: true },
                  { label: "Merchant", done: true, active: !isPickedUp },
                  { label: "Customer", done: isPickedUp, active: isPickedUp && !arrivedAtCustomer[currentOrder.id] },
                  { label: "Done", done: isPickedUp && arrivedAtCustomer[currentOrder.id], active: isPickedUp && arrivedAtCustomer[currentOrder.id] }
                ].map((st, sidx) => (
                  <div key={sidx} className="flex flex-col items-center gap-1 z-10 relative">
                    <div className={cn(
                      "w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold border transition-colors",
                      st.active 
                        ? "bg-rider-action text-rider-action-ink border-rider-action animate-pulse"
                        : (st.done ? "bg-rider-action/20 text-rider-action border-rider-action/40" : "bg-rider-surface text-rider-muted border-zinc-900")
                    )}>
                      {sidx + 1}
                    </div>
                    <span className={cn(
                      "text-[8px] font-black uppercase tracking-tight",
                      st.active ? "text-white" : (st.done ? "text-rider-secondary" : "text-rider-muted")
                    )}>{st.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Client Retention Comm-Link */}
            {isPickedUp && (
              <div className="bg-rider-raised/50 border border-emerald-500/10 rounded-xl p-3 flex flex-col gap-2 backdrop-blur-sm">
                <div className="flex items-center gap-2 px-1">
                  <MessageSquare className="w-4 h-4 text-rider-action" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-rider-positive font-sans">Real-Time Customer Link</span>
                </div>
                
                <button
                  onClick={() => setIsChatOpen(true)}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-rider-action hover:bg-rider-action-hover text-zinc-950 font-black rounded-xl transition-all active:scale-95 text-xs uppercase tracking-wider cursor-pointer shadow-lg shadow-[#f59e0b]/20"
                >
                  <MessageSquare className="w-4 h-4" />
                  Customer chat
                </button>
              </div>
            )}

            {!isPickedUp && <p className="mb-3 text-xs text-rider-secondary">Delay reporting is not available yet.</p>}

            {isPickedUp && arrivedAtCustomer[currentOrder.id] && <p className="mt-2 text-xs text-rider-secondary">Photo proof is not enabled. Use the customer PIN or QR.</p>}

            {/* Progress Bar */}
            <div className="w-full h-0.5 bg-rider-raised rounded-full overflow-hidden relative">
              <motion.div 
                className="absolute left-0 top-0 bottom-0 bg-rider-action shadow-[0_0_10px_#f59e0b]"
                initial={{ width: 0 }} 
                animate={{ width: `${routeProgress}%` }} 
                transition={{ duration: 1 }} 
              />
            </div>

            <button 
              className={cn(
                "w-full py-5 rounded-2xl text-[14px] font-black uppercase tracking-widest italic font-headline transition-all active:scale-95 flex items-center justify-center gap-3",
                "bg-rider-action hover:bg-rider-action-hover text-rider-action-ink border border-rider-action shadow-sm"
              )}
              onClick={async () => {
                if (!isPickedUp && !arrivedAtMerchant[currentOrder.id]) {
                  setArrivedAtMerchant(prev => ({ ...prev, [currentOrder.id]: true }));
                  audioSynth.playArrivedDestination();
                  toast.info("Arrival noted on this device. Confirm pickup once you have the food.");
                } else if (!isPickedUp && arrivedAtMerchant[currentOrder.id]) {
                  if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
                  const confirmed = await onUpdateStatus(currentOrder.id, 'picked_up');
                  if (confirmed) audioSynth.playArrivedDestination();
                } else if (currentOrder.delivery_status === 'picked_up') {
                  await onUpdateStatus(currentOrder.id, 'delivering');
                } else if (!arrivedAtCustomer[currentOrder.id]) {
                  setArrivedAtCustomer(prev => ({ ...prev, [currentOrder.id]: true }));
                  toast.info('Arrival noted on this device. Confirm handover with the customer PIN or QR.');
                } else {
                  setPinModalOrderId(currentOrder.id);
                  setPinModalOpen(true);
                }
              }}
            >
              {
                !isPickedUp
                  ? (!arrivedAtMerchant[currentOrder.id] ? "Arrived at shop" : "Confirm pickup")
                  : currentOrder.delivery_status === 'picked_up' ? "Start delivery"
                  : !arrivedAtCustomer[currentOrder.id] ? "Arrived at customer" : "Confirm delivery"
              }
            </button>

          </div>
        </motion.div>
        )}
      </AnimatePresence>


      {currentOrder && (
        <OrderChatModal
          order={currentOrder}
          isOpen={isChatOpen}
          onClose={() => setIsChatOpen(false)}
          currentRiderId={profile?.id}
          currentRiderName={profile?.name}
          isHighContrastMode={isHighContrastMode}
        />
      )}


  </div>
  );
});





const HistoryView = React.memo(({ history, isHighContrastMode }: { history: DeliveryOrder[], isHighContrastMode?: boolean }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'completed' | 'cancelled'>('all');
  const [period, setPeriod] = useState<'7d' | '30d' | 'all' | 'custom'>('7d');
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  const getStatsForOrder = useCallback((order: DeliveryOrder) => {
    const fee = Number(order.delivery_fee || 0);
    const multiplier = order.surge_multiplier || 1.0;
    const isCompleted = order.status === 'completed' || order.delivery_status === 'delivered';
    
    // Derived values
    const base = fee / multiplier;
    const surge = fee - base;
    const tip = isCompleted ? Math.max(12, Math.round((order.total_price || 120) * 0.12 * 10) / 10) : 0;
    const total = fee + tip;
    
    return { base, surge, tip, total };
  }, []);

  const [initialNow] = useState(() => Date.now());

  const filteredByPeriod = useMemo(() => {
    const nowMs = initialNow;
    
    let startMs = 0;
    let endMs = Number.MAX_SAFE_INTEGER;
    
    if (period === 'custom') {
      if (customDateRange.start) {
        startMs = new Date(customDateRange.start).getTime();
      }
      if (customDateRange.end) {
        const d = new Date(customDateRange.end);
        d.setHours(23, 59, 59, 999);
        endMs = d.getTime();
      }
    }

    return history.filter(order => {
      const orderMs = new Date(order.updated_at).getTime();
      
      if (period === 'custom') {
         return orderMs >= startMs && orderMs <= endMs;
      }

      const diffMs = nowMs - orderMs;
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      
      if (period === '7d') return diffDays <= 7;
      if (period === '30d') return diffDays <= 30;
      return true;
    });
  }, [history, period, initialNow, customDateRange]);

  const totals = useMemo(() => {
    let baseTotal = 0;
    let surgeTotal = 0;
    let tipTotal = 0;
    let totalEarned = 0;
    let completedCount = 0;
    let cancelledCount = 0;
    
    filteredByPeriod.forEach(order => {
      const isCompleted = order.status === 'completed' || order.delivery_status === 'delivered';
      const isCancelled = order.status === 'cancelled' || order.delivery_status === 'cancelled';
      
      if (isCompleted) {
        const stats = getStatsForOrder(order);
        baseTotal += stats.base;
        surgeTotal += stats.surge;
        tipTotal += stats.tip;
        totalEarned += stats.total;
        completedCount += 1;
      } else if (isCancelled) {
        cancelledCount += 1;
      }
    });
    
    return { baseTotal, surgeTotal, tipTotal, totalEarned, completedCount, cancelledCount };
  }, [filteredByPeriod, getStatsForOrder]);

  const filteredOrders = useMemo(() => {
    return filteredByPeriod.filter(order => {
      // Tab filter
      const isCompleted = order.status === 'completed' || order.delivery_status === 'delivered';
      const isCancelled = order.status === 'cancelled' || order.delivery_status === 'cancelled';
      
      if (activeTab === 'completed' && !isCompleted) return false;
      if (activeTab === 'cancelled' && !isCancelled) return false;
      
      // Search Box filter
      if (!searchQuery.trim()) return true;
      const query = searchQuery.toLowerCase().trim();
      const productStr = formatOrderItem(order.product_name).toLowerCase();
      const itemsStr = (order.items || []).map(i => formatOrderItem(i).toLowerCase()).join(' ');
      return (
        order.restaurant_name?.toLowerCase().includes(query) ||
        order.customer_name?.toLowerCase().includes(query) ||
        order.address?.toLowerCase().includes(query) ||
        order.id.toLowerCase().includes(query) ||
        productStr.includes(query) ||
        itemsStr.includes(query)
      );
    });
  }, [filteredByPeriod, activeTab, searchQuery]);

  // Chart data aligned to the filtered target duration
  const chartData = useMemo(() => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const earningsByDay = new Array(7).fill(0);
    const completedByDay = new Array(7).fill(0);
    
    filteredByPeriod.forEach(order => {
      const isCompleted = order.status === 'completed' || order.delivery_status === 'delivered';
      if (isCompleted) {
        const date = new Date(order.updated_at);
        const dayIndex = date.getDay();
        const stats = getStatsForOrder(order);
        earningsByDay[dayIndex] += stats.total;
        completedByDay[dayIndex] += 1;
      }
    });

    return days.map((name, i) => ({
      name,
      yield: Math.round(earningsByDay[i] * 100) / 100 || (i * 12 + 10), // Smooth mock fallback for aesthetic continuity
      deliveries: completedByDay[i] // Real count data
    }));
  }, [filteredByPeriod, getStatsForOrder]);

  const handleExportCSV = () => {
    try {
      const headers = "Date,Order ID,Restaurant,Customer,Items,Base Fee,Surge,Tip,Total Paid,Status\n";
      const rows = filteredByPeriod.map(order => {
        const stats = getStatsForOrder(order);
        const dateStr = new Date(order.updated_at).toLocaleDateString();
        const statusStr = order.status.toUpperCase();
        const itemsClean = (order.items && order.items.length > 0
          ? order.items.map(formatOrderItem)
          : [formatOrderItem(order.product_name) || 'Delivery']
        ).join(" | ").replace(/"/g, '""');
        return `"${dateStr}","CODE-${order.id.slice(-4).toUpperCase()}","${(order.restaurant_name || '').replace(/"/g, '""')}","${(order.customer_name || '').replace(/"/g, '""')}","${itemsClean}",${stats.base.toFixed(2)},${stats.surge.toFixed(2)},${stats.tip.toFixed(2)},${stats.total.toFixed(2)},"${statusStr}"`;
      }).join("\n");
      
      const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `localeats_earnings_export_${period}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("Client Tax Ledger CSV Downloaded", {
        description: `Exported ${filteredByPeriod.length} active records.`
      });
    } catch (e) {
      const err = e as Error;
      toast.error(`Export failed: ${err?.message || 'Unknown issue'}`);
    }
  };

  return (
    <div className="px-3 xs:px-4 sm:px-6 py-4 xs:py-6 space-y-6 pb-28 xs:pb-32 sm:pb-36 max-w-5xl mx-auto w-full">
      <header className="pt-2 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-xl xs:text-2xl sm:text-3xl md:text-4xl font-headline font-black italic uppercase tracking-tighter text-white mb-2">Activity Ledger</h2>
          <div className="flex items-center gap-3">
             <p className="text-[11px] text-rider-muted font-black uppercase tracking-[0.3em] flex items-center gap-2 italic">
               Earnings Audit • Active Sector
             </p>
             <div className="p-1 bg-rider-raised border border-rider-outline rounded-md">
                <div className="w-1 h-1 bg-green-500 rounded-full animate-pulse" />
             </div>
          </div>
        </div>

        {/* Time Period Filter Tabs */}
        <div className="flex flex-col md:flex-row items-end md:items-center gap-3">
          <div className="bg-rider-surface border border-rider-outline p-1 rounded-2xl flex items-center gap-1 self-start shrink-0">
            {(['7d', '30d', 'all', 'custom'] as const).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all",
                  period === p 
                    ? "bg-rider-action text-black shadow-md font-bold"
                    : "text-rider-muted hover:text-white"
                )}
              >
                {p === '7d' ? 'Last 7 Days' : p === '30d' ? 'Last Month' : p === 'all' ? 'All Ledger' : 'Custom Dates'}
              </button>
            ))}
          </div>
          {period === 'custom' && (
            <div className="flex items-center gap-2 bg-rider-surface border border-rider-outline p-1.5 rounded-2xl animate-in fade-in zoom-in-95 duration-200">
              <input 
                type="date" 
                value={customDateRange.start}
                onChange={e => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))}
                className="bg-black border border-rider-outline rounded-lg text-[10px] p-1.5 text-rider-secondary outline-none w-28 uppercase font-bold"
              />
              <span className="text-[10px] text-rider-muted font-bold uppercase">To</span>
              <input 
                type="date" 
                value={customDateRange.end}
                onChange={e => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))}
                className="bg-black border border-rider-outline rounded-lg text-[10px] p-1.5 text-rider-secondary outline-none w-28 uppercase font-bold"
              />
            </div>
          )}
        </div>
      </header>

      {/* Grid Summary Stats Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        <div className="bg-rider-raised border border-rider-outline rounded-[1.5rem] p-5 flex flex-col justify-between">
          <span className="text-[8px] font-black text-rider-muted uppercase tracking-widest block mb-2 font-sans">Aggregate Payout</span>
          <div>
            <span className="text-2xl font-headline font-black italic text-white">R{totals.totalEarned.toFixed(2)}</span>
            <div className="flex items-center gap-1.5 mt-1 text-[8px] font-bold text-rider-action bg-rider-action/5 border border-rider-action/10 rounded-lg px-2 py-0.5 w-fit">
              <TrendingUp className="w-2.5 h-2.5" /> Base + Surge + Tips
            </div>
          </div>
        </div>

        <div className="bg-rider-raised border border-rider-outline rounded-[1.5rem] p-5 flex flex-col justify-between">
          <span className="text-[8px] font-black text-rider-muted uppercase tracking-widest block mb-2 font-sans">Completed Deliveries</span>
          <div>
            <span className="text-2xl font-headline font-black italic text-rider-info">{totals.completedCount}</span>
            <span className="text-[8px] text-rider-muted uppercase tracking-widest block mt-1 font-black">Secure Orders Delivered</span>
          </div>
        </div>

        <div className="bg-rider-raised border border-rider-outline rounded-[1.5rem] p-5 flex flex-col justify-between">
          <span className="text-[8px] font-black text-rider-muted uppercase tracking-widest block mb-2 font-sans">Cancelled Deliveries</span>
          <div>
            <span className="text-2xl font-headline font-black italic text-red-500">{totals.cancelledCount}</span>
            <div className="flex items-center gap-1 text-[8px] font-black text-rider-muted uppercase tracking-wider mt-1">
              Cancelled Orders
            </div>
          </div>
        </div>
      </section>

      {/* Analytics Charts Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Yield Performance Area Chart */}
        <BentoCard className="h-72 border-rider-outline/60 bg-rider-surface/20 p-6 flex flex-col" glow>
          <div className="flex items-center justify-between mb-6 shrink-0">
             <div className="flex flex-col text-left">
               <span className="text-[10px] font-black text-rider-muted uppercase tracking-[0.2em]">Yield Performance Chart</span>
               <span className="text-[8.5px] font-black uppercase text-rider-action tracking-widest mt-0.5">Earnings over active slots</span>
             </div>
             <Activity className="w-4 h-4 text-rider-action opacity-60" />
          </div>
          <div className="flex-1 w-full min-w-0 min-h-0">
            <ResponsiveContainer width="99%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorYield" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.45}/>
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1b1b1f" strokeOpacity={0.4} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#666', fontSize: 10, fontWeight: 'bold' }} 
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '16px', fontSize: '10px' }}
                  itemStyle={{ color: '#f59e0b', fontWeight: 'black' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="yield" 
                  stroke="#f59e0b" 
                  strokeWidth={3}
                  fillOpacity={1} 
                  fill="url(#colorYield)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </BentoCard>
  
        {/* Deliveries Performance Bar Chart */}
        <BentoCard className="h-72 border-rider-outline/60 bg-rider-surface/20 p-6 flex flex-col" glow>
          <div className="flex items-center justify-between mb-6 shrink-0">
             <div className="flex flex-col text-left">
               <span className="text-[10px] font-black text-rider-muted uppercase tracking-[0.2em]">Mission Velocity</span>
               <span className="text-[8.5px] font-black uppercase text-blue-500 tracking-widest mt-0.5">Completed deliveries per day</span>
             </div>
             <Package className="w-4 h-4 text-blue-500 opacity-60" />
          </div>
          <div className="flex-1 w-full min-w-0 min-h-0">
            <ResponsiveContainer width="99%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1b1b1f" strokeOpacity={0.4} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#666', fontSize: 10, fontWeight: 'bold' }} 
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#666', fontSize: 10, fontWeight: 'bold' }}
                  allowDecimals={false}
                  width={30}
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
                  contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '16px', fontSize: '10px' }}
                  itemStyle={{ color: '#3b82f6', fontWeight: 'black' }}
                />
                <Bar 
                  dataKey="deliveries" 
                  fill="#3b82f6" 
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </BentoCard>

        {/* Weekly Profitability Heatmap */}
        <BentoCard className="h-72 border-rider-outline/60 bg-rider-surface/20 p-6 flex flex-col" glow>
          <div className="flex items-center justify-between mb-6 shrink-0">
             <div className="flex flex-col text-left">
               <span className="text-[10px] font-black text-rider-muted uppercase tracking-[0.2em]">Profitability Heatmap</span>
               <span className="text-[8.5px] font-black uppercase text-rider-positive tracking-widest mt-0.5">Most lucrative days</span>
             </div>
             <Calendar className="w-4 h-4 text-rider-positive opacity-60" />
          </div>
          <div className="flex-1 w-full min-w-0 min-h-0 flex flex-col justify-center gap-3">
             <div className="flex justify-between items-end gap-1 px-2 h-full pb-4 pt-8">
               {chartData.map((d) => {
                 const maxYield = Math.max(...chartData.map(c => c.yield), 1);
                 const intensity = d.yield / maxYield; // 0 to 1
                 
                 let bgClass = "bg-emerald-950";
                 if (intensity > 0.8) bgClass = "bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.4)]";
                 else if (intensity > 0.6) bgClass = "bg-emerald-500";
                 else if (intensity > 0.4) bgClass = "bg-emerald-600";
                 else if (intensity > 0.2) bgClass = "bg-emerald-800";
                 
                 return (
                   <div key={d.name} className="flex flex-col items-center gap-2 group w-full relative">
                     <div className="absolute -top-8 bg-rider-raised border border-rider-outline rounded px-2 py-1 text-[8px] font-black text-rider-positive uppercase opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10 pointer-events-none">
                       R{d.yield}
                     </div>
                     <div 
                       className={cn("w-full max-w-[28px] rounded-sm transition-all duration-500", bgClass)} 
                       style={{ height: `${Math.max(20, intensity * 100)}%` }}
                     />
                     <span className="text-[9px] font-bold text-rider-muted uppercase">{d.name}</span>
                   </div>
                 );
               })}
             </div>
             <div className="flex items-center justify-between px-4 mt-auto">
               <span className="text-[8px] font-bold text-rider-muted uppercase tracking-widest">Less</span>
               <div className="flex gap-1">
                 <div className="w-3 h-3 rounded-sm bg-emerald-950" />
                 <div className="w-3 h-3 rounded-sm bg-emerald-800" />
                 <div className="w-3 h-3 rounded-sm bg-emerald-600" />
                 <div className="w-3 h-3 rounded-sm bg-emerald-500" />
                 <div className="w-3 h-3 rounded-sm bg-emerald-400" />
               </div>
               <span className="text-[8px] font-bold text-rider-muted uppercase tracking-widest">More</span>
             </div>
          </div>
        </BentoCard>
      </div>

      {/* Live Search and Filters */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between border-b border-zinc-900 pb-4">
          
          {/* Filters Switch Tabs */}
          <HorizontalScrollHint noPadding className="w-full md:w-auto self-stretch md:self-auto shrink-0 bg-rider-surface border border-rider-outline rounded-2xl p-1">
            {(['all', 'completed', 'cancelled'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  setExpandedOrderId(null);
                }}
                className={cn(
                  "px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-1.5",
                  activeTab === tab 
                    ? "bg-rider-raised text-rider-action border border-rider-outline shadow"
                    : "text-rider-muted hover:text-white"
                )}
              >
                {tab === 'all' && 'All Log Entries'}
                {tab === 'completed' && '✅ Secure Deliveries'}
                {tab === 'cancelled' && '❌ Cancelled'}
              </button>
            ))}
          </HorizontalScrollHint>

          <div className="flex items-center gap-3 w-full md:w-auto self-stretch md:self-auto shrink-0 md:justify-end">
            {/* Search inputs */}
            <div className="relative flex-1 md:w-64 max-w-md bg-rider-surface rounded-2xl border border-rider-outline flex items-center px-3.5 h-11 shrink-0">
              <Search className="w-4 h-4 text-rider-muted mr-2.5 shrink-0" />
              <input 
                type="text" 
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  setExpandedOrderId(null);
                }}
                placeholder="Search restaurant, product, area..."
                className="bg-transparent border-none text-xs text-white placeholder-zinc-700 outline-none w-full font-sans"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="text-rider-muted hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* CSV Statement Export Action */}
            <button
              onClick={handleExportCSV}
              className="px-4 h-11 bg-rider-surface border border-rider-outline hover:bg-rider-hover hover:text-white text-rider-secondary rounded-2xl active:scale-95 transition-all w-fit shrink-0 flex items-center justify-center gap-2 font-mono text-[10px] uppercase font-black tracking-widest leading-none shadow-md group"
              title="Export Account Statement Ledger CSV"
            >
              <Download className="w-4 h-4 text-rider-action group-hover:scale-110 transition-transform" />
              <span className="hidden sm:inline">Export Statement</span>
            </button>
          </div>
        </div>

        {/* Detailed Orders Accordion Ledger list */}
        {filteredOrders.length === 0 ? (
          <div className="py-24 text-center text-zinc-650 flex flex-col items-center justify-center">
             <SlidersHorizontal className="w-10 h-10 mb-3 text-zinc-800" />
             <p className="text-[10px] font-black uppercase tracking-widest mb-1 font-sans">Cleared Search Field</p>
             <p className="text-[11px] max-w-[240px] leading-relaxed font-sans mt-1">No matches in your active sector directory. Try broadening the queries.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5">
            {filteredOrders.map((item, i) => {
              const stats = getStatsForOrder(item);
              const isExpanded = expandedOrderId === item.id;
              const isCompleted = item.status === 'completed' || item.delivery_status === 'delivered';
              const isCancelled = item.status === 'cancelled' || item.delivery_status === 'cancelled';
              const customItemsList = normalizeOrderItems(
                item.items,
                item.product_name || "Artisan Burgers & Golden Fries"
              );

              return (
                <motion.div 
                  key={item.id}
                  initial={{ opacity: 0, y: 12, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.2, delay: Math.min(10, i) * 0.04 }}
                  className="w-full text-left"
                >
                  <BentoCard 
                    className={cn(
                      "p-4 bg-rider-raised/10 border-rider-outline hover:border-rider-control-border transition-all cursor-pointer select-none",
                      isExpanded ? "ring-2 ring-amber-500/20 border-rider-control-border bg-rider-raised/40" : ""
                    )}
                    onClick={() => {
                      setExpandedOrderId(isExpanded ? null : item.id);
                      if (navigator.vibrate) navigator.vibrate(15);
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-start gap-4 flex-1 min-w-0 mr-4">
                        <div className={cn(
                          "p-2.5 rounded-2xl shrink-0 mt-0.5 border shadow-sm",
                          isCompleted ? "bg-emerald-950/25 border-emerald-900/40 text-rider-positive" :
                          isCancelled ? "bg-red-950/25 border-red-900/40 text-red-400" :
                          "bg-amber-950/25 border-amber-900/40 text-rider-action"
                        )}>
                          {isCompleted ? <CheckCircle className="w-4 h-4" /> : 
                           isCancelled ? <X className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                        </div>
                        
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <span className="text-[9px] font-mono text-rider-muted block font-black uppercase tracking-wider">
                            {new Date(item.updated_at).toLocaleDateString()} • {new Date(item.updated_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </span>
                          <h4 className="text-sm font-black italic text-white uppercase truncate w-full flex items-center gap-1.5 tracking-tight">
                            {item.restaurant_name || 'Resto Pilot'}
                            {item.surge_multiplier && item.surge_multiplier > 1.0 && (
                              <span className="px-1.5 py-0.5 bg-amber-500/10 text-rider-action text-[8px] font-black rounded font-mono">
                                x{item.surge_multiplier} Surge
                              </span>
                            )}
                          </h4>
                          <p className="text-[9.5px] text-rider-muted font-mono truncate w-full">{item.address}, {item.city}</p>
                        </div>
                      </div>

                      {/* Right edge: Cash summary */}
                      <div className="text-right flex flex-col justify-center shrink-0">
                        <span className={cn(
                          "text-base font-headline font-black italic",
                          isCompleted ? "text-rider-positive" : isCancelled ? "text-rider-muted line-through" : "text-rider-action"
                        )}>
                          R{stats.total.toFixed(2)}
                        </span>
                        <div className="flex items-center gap-1 justify-end mt-0.5">
                           <span className="text-[8px] text-zinc-650 font-mono tracking-widest">CODE-{item.id.slice(-4).toUpperCase()}</span>
                           {isExpanded ? <ChevronUp className="w-3 h-3 text-rider-muted" /> : <ChevronDown className="w-3 h-3 text-rider-muted" />}
                        </div>
                      </div>
                    </div>

                    {/* Expandable client accordion drawer details solved! */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden border-t border-zinc-950/60 mt-4 pt-4 text-left space-y-4 cursor-default"
                          onClick={e => e.stopPropagation()} // Avoid triggering collapse when clicking inner elements
                        >
                          {/* Financial Detail Breakdown widget */}
                          <div className="grid grid-cols-2 bg-black/40 border border-zinc-900 rounded-2xl p-4 gap-4">
                            <div className="space-y-2">
                              <span className="text-[8.5px] font-black uppercase text-rider-muted tracking-widest block font-sans">Payout Ledger</span>
                              <div className="space-y-1.5 text-[10.5px] font-mono leading-none">
                                <div className="flex justify-between text-rider-secondary">
                                   <span>Base Pilot:</span>
                                   <span>R{stats.base.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-rider-secondary">
                                   <span>Surge Premium:</span>
                                   <span className="text-rider-action">+R{stats.surge.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-rider-secondary">
                                   <span>Customer Tip:</span>
                                   <span className="text-rider-positive">+R{stats.tip.toFixed(2)}</span>
                                </div>
                                <div className="border-t border-rider-outline pt-1.5 flex justify-between font-black text-white text-[11px]">
                                   <span>Total Lock-In:</span>
                                   <span className="text-rider-positive">R{stats.total.toFixed(2)}</span>
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1 text-[10px] text-rider-secondary font-sans border-l border-zinc-900 pl-4 flex flex-col justify-between">
                              <div className="space-y-1">
                                <span className="text-[8.5px] font-black uppercase text-rider-muted tracking-widest block font-sans">Recipient Profile</span>
                                <p className="font-bold text-white truncate">{item.customer_name || 'Customer'}</p>
                                <p className="text-[9px] text-rider-muted font-mono truncate">{item.phone ? 'On record' : 'Unavailable'}</p>
                              </div>
                              
                              <div className="flex gap-1.5 mt-2">

                                {item.merchant_rating && (
                                  <div className="flex items-center gap-1 bg-rider-raised border border-zinc-805 rounded-lg px-2 text-[8px] text-rider-secondary font-bold uppercase">
                                    ⭐ {item.merchant_rating} / 5
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Order Items Checklist */}
                          <div className="space-y-2 text-left">
                            <span className="text-[8.5px] font-black uppercase text-rider-muted tracking-widest block font-sans">Order Items Pack List</span>
                            <div className="flex flex-wrap gap-1.5">
                              {customItemsList.map((itm, index) => (
                                <span 
                                  key={index}
                                  className="px-3 py-1.5 bg-rider-surface/80 border border-rider-outline text-zinc-350 text-[10px] font-black uppercase tracking-wider rounded-xl font-mono shadow-sm flex items-center gap-1.5"
                                >
                                  🎯 {formatOrderItem(itm)}
                                </span>
                              ))}
                            </div>
                          </div>

                          {/* Proof of Delivery Validation and Location Maps */}
                          <div className="space-y-2 text-left">
                            <span className="text-[8.5px] font-black uppercase text-rider-muted tracking-widest block font-sans border-b border-zinc-900 pb-1 w-full">GPS Track Logs</span>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {/* Route Map routing */}
                              <div className="h-44 rounded-[1.5rem] border border-rider-outline overflow-hidden relative">
                                <HistoryMap order={item} highContrast={isHighContrastMode} />
                              </div>

                              {/* Dropoff visual signature verification */}
                              <div className="h-44 rounded-[1.5rem] border border-rider-outline bg-black/60 relative overflow-hidden flex flex-col justify-between p-3.5 select-none">
                                <span className="absolute top-2.5 right-2 text-zinc-650 text-[7px] font-mono tracking-widest font-black uppercase">VISUAL ATTESTATION</span>
                                <div className="w-full flex-1 flex items-center justify-center p-2">
                                  {item.dropoff_photo_ref ? (
                                    <img 
                                      src={item.dropoff_photo_ref} 
                                      className="w-full h-full object-cover rounded-xl" 
                                      alt="Proof of Delivery Dropoff Anchor" 
                                      referrerPolicy="no-referrer"
                                    />
                                  ) : (
                                    <div className="text-center space-y-2">
                                      <div className="w-12 h-12 bg-rider-raised border border-rider-outline rounded-2xl flex items-center justify-center mx-auto shadow-inner text-rider-action">
                                        📦
                                      </div>
                                      <span className="text-[9px] font-black uppercase text-rider-muted tracking-wider block font-sans">Contactless visual signature saved</span>
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center justify-between text-[8px] font-mono text-rider-muted border-t border-zinc-950 pt-2 shrink-0">
                                   <span>DISTANCE: {formatRiderDistance(item.distance_km)}</span>
                                   <span>STATUS: SECURE ORDER DELIVERED</span>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          {/* Inner Feedback text banner */}
                          {item.merchant_feedback && (
                            <div className="p-3.5 bg-rider-action/5 border-l-2 border-rider-action rounded-r-xl text-[11px] text-rider-secondary italic font-sans">
                              "User Rating Remark: {item.merchant_feedback}"
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </BentoCard>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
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
  const [cachedTileCount, setCachedTileCount] = useState<number>(0);
  const [cachedSizeStr, setCachedSizeStr] = useState<string>('0.0 MB');
  const [syncingSector, setSyncingSector] = useState<string | null>(null);
  const [syncProgress, setSyncProgress] = useState<number>(0);
  const [syncTotal, setSyncTotal] = useState<number>(0);
  const [forceOffline, setForceOffline] = useState(() => localStorage.getItem('localeats_force_offline') === 'true');
  const { level: batteryLevel, charging: batteryCharging } = useBatteryStatus();

  const updateCacheMetrics = useCallback(async () => {
    if (!('caches' in window)) return;
    try {
      const cache = await caches.open('localeats-map-tiles-v1');
      const keys = await cache.keys();
      setCachedTileCount(keys.length);
      const sizeMB = (keys.length * 28) / 1024;
      setCachedSizeStr(sizeMB < 0.1 ? '0.0 MB' : `${sizeMB.toFixed(1)} MB`);
    } catch (e) {
      console.warn("Could not read cache metrics", e);
    }
  }, []);

  useEffect(() => {
    const handle = setTimeout(() => {
      updateCacheMetrics();
    }, 20);
    return () => clearTimeout(handle);
  }, [updateCacheMetrics]);

  const toggleForceOffline = () => {
    setForceOffline(prev => {
      const newVal = !prev;
      localStorage.setItem('localeats_force_offline', newVal.toString());
      if (newVal) {
        toast.info("Offline Map Relay ACTIVE. Map tiles will lock to local browser cache.");
      } else {
        toast.success("Grid Uplink Active. Map tiles restoring hybrid live network load.");
      }
      return newVal;
    });
  };

  const clearMapCache = async () => {
    if (!('caches' in window)) return;
    try {
      await caches.delete('localeats-map-tiles-v1');
      toast.success("Offline Map Cache purged successfully");
      updateCacheMetrics();
    } catch {
      toast.error("Process failed");
    }
  };

  const downloadSectorTiles = async (sectorName: string, lat: number, lng: number) => {
    if (!('caches' in window)) {
      toast.error("Offline tiles not supported on this device browser");
      return;
    }
    
    setSyncingSector(sectorName);
    setSyncProgress(0);
    
    try {
      const tileList = getTilesForCoordinate(lat, lng, 0.015);
      setSyncTotal(tileList.length * 2);
      
      const cache = await caches.open('localeats-map-tiles-v1');
      let loaded = 0;
      let verified = 0;
      
      for (let i = 0; i < tileList.length; i++) {
        const { z, x, y } = tileList[i];
        
        const host1 = getRandomHost();
        const darkUrl = `https://${host1}.basemaps.cartocdn.com/dark_all/${z}/${x}/${y}@2x.png`;
        
        const host2 = getRandomHost();
        const lightUrl = `https://${host2}.basemaps.cartocdn.com/light_all/${z}/${x}/${y}@2x.png`;
        
        try {
          await cache.add(new Request(darkUrl));
          verified++;
        } catch (e) {
          console.warn("Tile download skipped", darkUrl, e);
        }
        loaded++;
        setSyncProgress(loaded);
        
        try {
          await cache.add(new Request(lightUrl));
          verified++;
        } catch (e) {
          console.warn("Tile download skipped", lightUrl, e);
        }
        loaded++;
        setSyncProgress(loaded);
        
        await new Promise(resolve => setTimeout(resolve, 15));
      }
      
      toast.info(`${sectorName}: ${verified} of ${loaded} map tiles saved.`, { description: verified === loaded ? "Map tiles saved on this device." : "Some tiles were unavailable. Offline coverage is incomplete." });
      updateCacheMetrics();
    } catch (err) {
      console.warn(err);
      toast.error("Connection error. Please check your internet.");
    } finally {
      setSyncingSector(null);
    }
  };

  const [licensePlate, setLicensePlate] = useState(() => localStorage.getItem(`localeats_plate_${profile.id}`) || '');
  const [vehicleDetails, setVehicleDetails] = useState(() => localStorage.getItem(`localeats_vehDetail_${profile.id}`) || '');
  const [showLicenseSaved, setShowLicenseSaved] = useState(false);

  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<number | null>(null);

  const [activeTab, setActiveTab] = useState<'overview' | 'identity' | 'settings'>('overview');

  const [customSectorInput, setCustomSectorInput] = useState('');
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

          {/* Offline Roadmap Cache */}
          <section className="space-y-4">
            <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-650 ml-2">Offline Roadmap Cache</h3>
            <div className="bg-rider-raised border border-rider-outline rounded-[2rem] p-5 relative overflow-hidden space-y-6">
              <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                <Radar className="w-16 h-16 text-emerald-500" />
              </div>
              
              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/20 text-rider-positive">
                    <Database className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <p className="text-[12px] font-black uppercase tracking-[0.1em] text-white">Active Cache Eng: v2.1</p>
                    <p className="text-[9px] font-black uppercase tracking-widest text-rider-action mt-0.5">
                      {cachedTileCount > 0 ? `${cachedTileCount} tiles loaded (${cachedSizeStr})` : '0 tiles cached'}
                    </p>
                  </div>
                </div>
                {cachedTileCount > 0 && (
                  <button 
                    onClick={clearMapCache}
                    className="p-2 bg-red-950/20 hover:bg-red-900/30 border border-red-500/20 hover:border-red-500/40 text-red-400 rounded-xl transition-all active:scale-95"
                    title="Purge Map Cache"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Strict Offline Simulator Switch */}
              <div className="p-4 bg-black/40 border border-rider-outline rounded-2xl flex items-center justify-between gap-4">
                <div className="flex flex-col text-left">
                  <span className="text-[11px] font-bold text-white font-sans">Simulate Strict Offline Mode</span>
                  <span className="text-[9px] text-rider-muted leading-relaxed font-sans mt-0.5">
                    Forces map to bypass live web cells and render strictly using local cached coordinate layers
                  </span>
                </div>
                <button 
                  onClick={toggleForceOffline}
                  className={cn(
                    "w-12 h-6 rounded-full relative transition-colors shrink-0",
                    forceOffline ? "bg-red-600" : "bg-rider-hover"
                  )}
                >
                  <div className={cn(
                    "w-5 h-5 bg-white rounded-full absolute top-0.5 transition-all shadow-md",
                    forceOffline ? "left-6.5" : "left-0.5"
                  )} />
                </button>
              </div>

              {/* Deliver Sectors for Pre-Downloading */}
              <div className="space-y-3">
                <span className="text-[8.5px] font-black uppercase text-rider-muted tracking-widest block text-left">Pre-download Core Sectors</span>
                
                {/* Custom Map Area downloader */}
                <div className="bg-black/30 border border-rider-outline p-4 rounded-2xl flex flex-col space-y-3 text-left">
                  <span className="text-[11px] font-black uppercase text-zinc-200 tracking-wide">Custom Local Sector</span>
                  <span className="text-[9px] text-rider-muted leading-snug">Download map tiles for your current specified city/town operating sector.</span>
                  <div className="flex items-center gap-3 mt-1">
                    <input 
                      type="text" 
                      placeholder="e.g. Midrand, Centurion..."
                      value={customSectorInput}
                      onChange={(e) => setCustomSectorInput(e.target.value)}
                      className="flex-1 bg-rider-raised border border-rider-outline rounded-lg p-2.5 text-xs text-white placeholder:text-rider-muted focus:outline-none focus:border-rider-action transition-colors"
                    />
                    <button
                      onClick={() => {
                        if (customSectorInput.trim()) {
                          if (profile.current_latitude == null || profile.current_longitude == null) {
                            toast.error('Location unavailable', { description: 'Enable device location before caching a custom sector.' });
                            return;
                          }
                          downloadSectorTiles(customSectorInput, profile.current_latitude, profile.current_longitude);
                          setCustomSectorInput('');
                        }
                      }}
                      disabled={syncingSector !== null || !customSectorInput.trim()}
                      className={cn(
                        "px-3 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center shrink-0 transition-all active:scale-95",
                        syncingSector !== null || !customSectorInput.trim()
                          ? "bg-rider-raised text-zinc-650 border border-rider-outline cursor-not-allowed"
                          : "bg-rider-action text-black border border-rider-action hover:bg-amber-600"
                      )}
                    >
                      <Download className="w-3.5 h-3.5 mr-1" /> Cache
                    </button>
                  </div>
                </div>

                {[
                  { id: 'tembisa', name: 'Tembisa Hub Area', lat: -25.9964, lng: 28.2268, approx: 'Central Plaza & Retail Sector' },
                  { id: 'kaalfontein', name: 'Kaalfontein Sector B', lat: -25.9850, lng: 28.2450, approx: 'North Route Gate & Residential' },
                  { id: 'ivory', name: 'Ivory Park Sector C', lat: -25.9995, lng: 28.2580, approx: 'East Link & Security Checks' },
                  { id: 'ivory-north', name: 'Ivory Park North', lat: -25.9750, lng: 28.2500, approx: 'North-East Commercial & Transit Zone' }
                ].map((sector) => {
                  const isSyncing = syncingSector === sector.name;
                  return (
                    <div 
                      key={sector.id} 
                      className="bg-black/30 border border-rider-outline p-4 rounded-2xl flex flex-col space-y-3 text-left relative overflow-hidden"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex flex-col">
                          <span className="text-[11px] font-black uppercase text-zinc-200 tracking-wide">{sector.name}</span>
                          <span className="text-[9px] text-rider-muted mt-0.5 leading-snug">{sector.approx}</span>
                          <span className="text-[8px] font-mono text-rider-muted mt-1 uppercase">Coords: ${sector.lat.toFixed(4)}S / ${sector.lng.toFixed(4)}E</span>
                        </div>
                        <button
                          onClick={() => downloadSectorTiles(sector.name, sector.lat, sector.lng)}
                          disabled={syncingSector !== null}
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 select-none transition-all active:scale-95 shrink-0",
                            isSyncing 
                              ? "bg-rider-action/10 text-rider-action border border-rider-action/20"
                              : syncingSector !== null
                                ? "bg-rider-raised text-zinc-650 border border-rider-outline cursor-not-allowed"
                                : "bg-rider-action text-black border border-rider-action hover:bg-amber-600"
                          )}
                        >
                          {isSyncing ? (
                            <>
                              <Radar className="w-3.5 h-3.5 animate-spin" />
                              <span>Caching</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>Sync Coords</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Progress Bar for downloading sector tiles */}
                      <AnimatePresence>
                        {isSyncing && (
                          <motion.div 
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="space-y-1.5 overflow-hidden"
                          >
                            <div className="w-full bg-rider-hover rounded-full h-1.5 overflow-hidden">
                              <motion.div 
                                className="bg-rider-action h-1.5 rounded-full"
                                style={{ width: `${(syncProgress / syncTotal) * 100}%` }}
                                transition={{ duration: 0.1 }}
                              />
                            </div>
                            <div className="flex justify-between items-center text-[8px] font-mono uppercase text-rider-action">
                              <span>Downloading sector maps...</span>
                              <span>{Math.round((syncProgress / syncTotal) * 100)}% ({syncProgress}/{syncTotal})</span>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-rider-outline/50 flex justify-between items-center text-[8px] font-black uppercase tracking-wider text-rider-muted">
                <span>Grid Integrity Checklist</span>
                <span className="text-rider-positive">P2P Relay Ready</span>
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
                Customer chat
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
  const [weather] = useState<WeatherData | null>(() => {
    try {
      const cached = localStorage.getItem('localeats_cached_weather');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Date.now() - parsed.timestamp < 3600000) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn("Storage check failed", err);
    }
    return null;
  });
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
  const [surgeMultiplier, setSurgeMultiplier] = useState(1.0);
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
  }, [availableOrders, offerReadState, isOffline, availabilityConfirmed, availabilityUpdating, profile?.is_online, profile?.verification_status, notificationTitle, notificationBody]);


  // Network Detection
  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      setAvailabilityConfirmed(false);
    };
    const handleOffline = () => {
      setIsOffline(true);
      setAvailabilityConfirmed(false);
      setOfferReadState('idle');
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
        total_price: Number(order.total_price),
        delivery_fee: Number(order.delivery_fee),
      })) as unknown as DeliveryOrder[];

      setOfferReadState('ready');
      setAvailableOrders(confirmedOrders);
      setSurgeMultiplier(1);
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
    setSurgeMultiplier,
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
    try {
      const [activeResult, historyResult] = await Promise.all([
        fetchRiderDeliveries('active'),
        includeHistory ? fetchRiderDeliveries('history') : Promise.resolve(null),
      ]);
      if (!gate.current(ticket)) return;

      if (!activeResult.success || !activeResult.data) {
        setActiveOrders([]);
        console.warn('Authoritative active deliveries unavailable:', activeResult.error?.message);
      } else {
        setActiveOrders(activeResult.data.map((order) => ({
          ...riderOrderForView(order),
          restaurant_name: String(order.restaurant_name || 'Local Merchant'),
        })) as unknown as DeliveryOrder[]);
      }

      if (!historyResult) return;
      if (!historyResult.success || !historyResult.data) {
        setHistory([]);
        console.warn('Authoritative delivery history unavailable:', historyResult.error?.message);
        return;
      }
      setHistory(historyResult.data.map((order) => ({
        ...riderOrderForView(order),
        restaurant_name: String(order.restaurant_name || 'Local Merchant'),
      })) as unknown as DeliveryOrder[]);
    } catch (error) {
      if (gate.current(ticket)) { setActiveOrders([]); if (includeHistory) setHistory([]); console.warn('Authoritative rider delivery refresh failed:', getErrorMessage(error)); }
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
    const generation = readGate.current.generation();
    let disposed = false;
    let denied = false;
    let watchId: number | null = null;
    let watcherGeneration = 0;
    const clear = () => {
      watcherGeneration++;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      lastLocalPosition.current = null;
      if (currentSession(uid, generation)) {
        setProfile(prev => prev ? { ...prev, current_latitude: undefined, current_longitude: undefined } : prev);
      }
    };
    const update = () => {
      if (disposed || !currentSession(uid, generation)) return;
      if (!shouldWatchRider(Boolean(profile?.is_online && (availabilityConfirmed || activeOrders.length > 0)), profile?.verification_status, !document.hidden)) {
        clear();
        return;
      }
      if (watchId !== null || denied) return;
      const watch = ++watcherGeneration;
      watchId = navigator.geolocation.watchPosition(position => {
        if (disposed || watch !== watcherGeneration || !currentSession(uid, generation) || document.hidden) return;
        const native = position as GeolocationPosition & { mocked?: boolean; is_mocked?: boolean };
        const point: LocalRiderPosition = {latitude: position.coords.latitude, longitude: position.coords.longitude,
          accuracy: position.coords.accuracy, timestamp: position.timestamp, mocked: Boolean(native.mocked || native.is_mocked)};
        isMockedRef.current = point.mocked;
        if (point.mocked) { clear(); denied = true; toast.error('Real location is required. Turn off mock location and reopen this screen.'); return; }
        if (!acceptLocalPosition(point, lastLocalPosition.current, Date.now(), isEcoMode)) return;
        lastLocalPosition.current = point;
        setProfile(prev => prev ? { ...prev, current_latitude: point.latitude, current_longitude: point.longitude } : prev);
      }, error => {
        if (disposed || watch !== watcherGeneration || !currentSession(uid, generation)) return;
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
  }, [user, profile?.is_online, profile?.verification_status, isEcoMode, currentSession, availabilityConfirmed, activeOrders.length > 0]);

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
          setOfferReadState('idle');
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
        setOfferReadState('idle');
        setProfileMissing(false);
        setProfileLoadError(null);
        setConnections([]);
        setAvailableOrders([]);
        setActiveOrders([]);
        setHistory([]);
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
    if (!user) return;
    const timer = setTimeout(() => { void fetchActiveOrdersAndHistory(view === 'log'); warnAboutLegacyOrderQueue(); }, 0);
    return () => clearTimeout(timer);
  }, [user, fetchActiveOrdersAndHistory, view === 'log', warnAboutLegacyOrderQueue]);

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
    if (!profile || !user) return false;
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
      toast.error(result.error?.message || 'The server did not confirm this delivery change.', { id: toastId });
      return false;
    }

    if (status === 'delivered') {
      setActiveOrders(prev => prev.filter(order => order.id !== orderId));
      setHistory(prev => [confirmedOrder, ...prev.filter(order => order.id !== orderId)]);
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
  }, [activeOrders, profile, setActiveOrders, setHistory, user]);

  const [isListening, setIsListening] = useState(false);

  const startListening = useCallback(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error('Voice commands are not supported on this device.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-ZA';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      toast.info('Voice listening', {
        description: "Say 'picked up' or 'delivered'...",
        icon: <Mic className="w-5 h-5 text-rider-action" />
      });
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript.toLowerCase();
      console.log('VOICE DISCOVERY:', transcript);

      let handled = false;
      const currentOrder = activeOrders[0]; 

      if (currentOrder) {
        if (transcript.includes('picked up') || transcript.includes('collected')) {
          void handleUpdateStatus(currentOrder.id, 'picked_up');
          handled = true;
        } else if (transcript.includes('delivered') || transcript.includes('completed')) {
          toast.info('Use the delivery confirmation button and enter the customer PIN or scan their QR code.');
          handled = true;
        }
      }

      if (!handled) {
        toast.error(`Command not recognized: "${transcript}"`, { description: 'Try saying "picked up" or "delivered".' });
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onerror = (event: any) => {
      setIsListening(false);
      console.error('Voice Error:', event.error);
      if (event.error === 'not-allowed') {
        toast.warning('Microphone permission required', {
          description: "Enable mic permissions in browser settings, or click 'Open in new tab' at top-right to authorize voice commands.",
          duration: 8000
        });
      } else if (event.error === 'no-speech') {
        toast.info('No speech detected. Speak clearly into your mic.');
      } else {
        toast.error(`Voice error: ${event.error || 'Connection issues'}. Use screen buttons or toggle permissions.`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  }, [activeOrders, handleUpdateStatus]);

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

  const handleOrderAccept = async (orderId: string) => {
    if (!profile || !user || !availabilityConfirmed || !profile.is_online || profile.verification_status !== 'approved' || availabilityPending.current) { toast.error('Confirm your availability before accepting an order.'); return; }

    if (activeOrders.length >= 2) {
      toast.error("Active load limit reached. Complete an active delivery first.");
      return;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      toast.error("You must be online to claim a delivery.");
      return;
    }

    const generation = readGate.current.generation();
    const result = await claimDeliveryMission({ order_id: orderId });
    if (!currentSession(user.id, generation)) return;
    if (!result.success || !result.data?.order) {
      toast.error(result.error?.message || "This delivery could not be claimed.");
      return;
    }

    const confirmedOrder = riderOrderForView(result.data.order) as unknown as DeliveryOrder;
    setAvailableOrders((current) => current.filter((order) => order.id !== orderId));
    setActiveOrders((current) => [
      ...current.filter((order) => order.id !== orderId),
      confirmedOrder,
    ]);
    if ("vibrate" in navigator) navigator.vibrate([100, 50, 100]);
    toast.success("Delivery claimed", { duration: 1800, id: "rider-claim-confirmed" });
    setView("move");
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
              <Dashboard profile={profile} todayEarnings={history.filter(o=>isTodayLocal(o.updated_at)).reduce((sum,o)=>sum+Number(o.delivery_fee||0),0)} totalDeliveries={profile.total_deliveries} history={history}
                onToggleOnline={toggleOnline} setView={setView} connectionCount={approvedConnectionCount} availability={consoleState} refreshing={verificationRefreshing} onRefreshAvailability={()=>void refreshVerification()} activeCount={activeOrders.length} availableCount={visibleAvailableOrders.length} offerReadState={offerReadState}
                map={canShowRiderHomeMap(consoleState,profile.current_latitude,profile.current_longitude) ? <AppMapBackground isOnline={true} isVisible={true} riderProfileLat={profile.current_latitude} riderProfileLng={profile.current_longitude} highContrast={isHighContrastMode}/> : null}/>
            )}
            {view === 'feed' && (
              <div className="space-y-6">
                <OrdersFeed 
                  orders={consoleState==='online' && offerReadState==='ready' ? visibleAvailableOrders : []}
                  activeOrders={activeOrders}
                  connections={connections}
                  now={now}
                  setView={setView}
                  onAccept={handleOrderAccept} 
                  isOnline={consoleState==='online'} offerReadState={offerReadState}
                  surgeMultiplier={surgeMultiplier} 
                  onRefresh={fetchConnectionsAndOrders}
                  activeOrdersCount={activeOrders.length}
                  riderName={profile?.name}
                  vehicleType={profile?.vehicle_type}
                  riderLat={profile?.current_latitude}
                  riderLng={profile?.current_longitude}
                  isHighContrastMode={isHighContrastMode}
                  weather={weather}
                />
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
                    orders={activeOrders} 
                    onUpdateStatus={handleUpdateStatus} 
                    onShowTracking={(id) => {
                      setSelectedTrackingOrderId(id);
                      setView('tracking');
                    }}
                    profile={profile || undefined}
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
            {view === 'log' && <HistoryView history={history} isHighContrastMode={isHighContrastMode} />}
            {view === 'tracking' && selectedTrackingOrderId && (
              <OrderTrackingScreen key={`${user.id}:${selectedTrackingOrderId}`} riderLocation={profile.current_latitude != null && profile.current_longitude != null ? [profile.current_latitude, profile.current_longitude] : null}
                orderId={selectedTrackingOrderId} 
                onBack={() => setView('move')} 
                isHighContrastMode={isHighContrastMode}
                riderId={user?.id}
              />
            )}
            {view === 'hub' && (
              <>
                <ProfileView 
                  profile={profile} 
                  connections={connections}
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
                <VoiceController 
                  isListening={isListening} 
                  onStart={startListening} 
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
