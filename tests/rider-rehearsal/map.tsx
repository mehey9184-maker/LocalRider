import React from 'react';
import {LocateFixed,MapPin} from 'lucide-react';
import {riderGpsView,RIDER_MAP_CAMERA} from '../../src/utils/riderMapPolicy';
import type {LocalRiderPosition} from '../../src/utils/riderRuntimePolicy';
function SchematicMap({onMapClick,active=false,highContrast=false,riderFix,gpsNow}:{onMapClick?:()=>void;active?:boolean;highContrast?:boolean;riderFix?:LocalRiderPosition|null;gpsNow?:number}={}){return <div className="absolute inset-0 overflow-hidden bg-[#22272d] pointer-events-auto" data-demo-zoom={RIDER_MAP_CAMERA.defaultZoom} aria-label="Illustrative demo map" onClick={onMapClick}>
<svg className="w-full h-full" aria-hidden="true">
<defs><pattern id="rider-streets" width="200" height="160" patternUnits="userSpaceOnUse">
<rect width="200" height="160" fill={highContrast?"#e5e8eb":"#232a30"}/>
<path d="M20 19H73V52H20ZM125 100H181V144H125Z" fill={highContrast?"#d2dfd4":"#263c35"}/>
<g fill="none" stroke={highContrast?"#c4c9cd":"#343e44"} strokeWidth="15"><path d="M0 60H200M0 160H200M90 0V160M200 0V160"/></g>
<g fill="none" stroke={highContrast?"#8b949b":"#727b7d"} strokeWidth="1.5"><path d="M0 60H200M0 160H200M90 0V160M200 0V160"/></g>
</pattern></defs>
<rect width="100%" height="100%" fill="url(#rider-streets)"/>
<g fill={highContrast?"#3a454e":"#bac4c8"} fontSize="11" fontWeight="600"><text x="12%" y="22%">Example road</text><text x="64%" y="45%">Sample street</text><text x="18%" y="77%">Illustrative area</text></g>
</svg>
{active&&<svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="50" y1="50" x2="65" y2="35" stroke={highContrast?"#205d98":"#a5d1ff"} strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke"/></svg>}
<div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rider-map-user-marker" role="img" aria-label="Illustrative rider position"><LocateFixed size={20} strokeWidth={2} aria-hidden="true"/></div>
{active&&<div className="absolute left-[65%] top-[35%] -translate-x-1/2 -translate-y-1/2 rider-map-destination-marker" role="img" aria-label="Illustrative delivery destination"><MapPin size={20} strokeWidth={2} aria-hidden="true"/></div>}
{riderFix&&<span className={`absolute ${active?'top-16':'top-3'} left-3 rounded-md bg-rider-surface px-2 py-1 font-semibold text-xs text-rider-info`} data-demo-gps>{riderGpsView(riderFix,gpsNow??Date.now()).label}</span>}
<span className="absolute bottom-2 left-2 bg-black/80 rounded-md px-2 py-1 text-[10px] font-semibold text-zinc-200">Illustrative demo map · no real GPS</span>
</div>}
export default function Map({children}:{children?:React.ReactNode}){return <div className="h-full min-h-20 relative"><SchematicMap/>{children}</div>}
export const Marker=()=>null;
export const Source=()=>null;
export const Layer=()=>null;
export const NavigationControl=()=>null;
export function AppMapBackground({onMapClick,activeOrder,highContrast,riderFix,gpsNow}:{onMapClick?:()=>void;activeOrder?:unknown;highContrast?:boolean;riderFix?:LocalRiderPosition|null;gpsNow?:number}={}){return <SchematicMap onMapClick={onMapClick} active={Boolean(activeOrder)} highContrast={highContrast} riderFix={riderFix} gpsNow={gpsNow}/>}
export const HistoryMap=()=> <p className="p-3 text-xs text-zinc-400">Route not recorded in this demo.</p>;
export const DashboardWeather=()=> <p className="p-3 text-xs text-zinc-400">Weather unavailable in offline demo.</p>;
