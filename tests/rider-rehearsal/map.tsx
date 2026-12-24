import React from 'react';
import {Navigation,MapPin} from 'lucide-react';
function SchematicMap({onMapClick,active=false,highContrast=false}:{onMapClick?:()=>void;active?:boolean;highContrast?:boolean}={}){return <div className="absolute inset-0 overflow-hidden bg-[#22272d] pointer-events-auto" aria-label="Illustrative demo map" onClick={onMapClick}>
<svg viewBox="0 0 400 270" preserveAspectRatio="xMidYMid slice" className="w-full h-full" aria-hidden="true">
<rect width="400" height="270" fill={highContrast?"#e5e8eb":"#232a30"}/>
<path d="M10 16H100V75H10ZM235 156H310V236H235Z" fill={highContrast?"#d2dfd4":"#263c35"}/>
<g fill="none" stroke={highContrast?"#c4c9cd":"#343e44"} strokeWidth="20" strokeLinecap="round"><path d="M-30 42H430M-30 123H430M-30 226H430M75 -20V280M156 -20V305M320 -20V300M-20 275L430 -10"/></g>
<g fill="none" stroke={highContrast?"#8b949b":"#727b7d"} strokeWidth="2.2" strokeLinecap="round"><path d="M-30 42H430M-30 123H430M-30 226H430M75 -20V280M156 -20V305M320 -20V300M-20 275L430 -10"/></g>
{active&&<path d="M200 135L260 95" fill="none" stroke={highContrast?"#205d98":"#a5d1ff"} strokeWidth="1.1" strokeDasharray="2 2"/>}

<g fill={highContrast?"#3a454e":"#bac4c8"} fontSize="6" fontWeight="600"><text x="84" y="36">Example road</text><text x="235" y="115">Sample street</text><text x="89" y="219">Illustrative area</text></g></svg>
<div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rider-map-user-marker" role="img" aria-label="Illustrative rider position"><Navigation size={20} strokeWidth={2} aria-hidden="true"/></div>
{active&&<div className="absolute left-[65%] top-[35%] -translate-x-1/2 -translate-y-1/2 rider-map-destination-marker" role="img" aria-label="Illustrative delivery destination"><MapPin size={20} strokeWidth={2} aria-hidden="true"/></div>}
<span className="absolute bottom-2 left-2 bg-black/80 rounded-md px-2 py-1 text-[10px] font-semibold text-zinc-200">Illustrative demo map · no real GPS</span>
</div>}
export default function Map({children}:{children?:React.ReactNode}){return <div className="h-full min-h-20 relative"><SchematicMap/>{children}</div>}
export const Marker=()=>null;
export const Source=()=>null;
export const Layer=()=>null;
export const NavigationControl=()=>null;
export function AppMapBackground({onMapClick,activeOrder,highContrast}:{onMapClick?:()=>void;activeOrder?:unknown;highContrast?:boolean}={}){return <SchematicMap onMapClick={onMapClick} active={Boolean(activeOrder)} highContrast={highContrast}/>}
export const HistoryMap=()=> <p className="p-3 text-xs text-zinc-400">Route not recorded in this demo.</p>;
export const DashboardWeather=()=> <p className="p-3 text-xs text-zinc-400">Weather unavailable in offline demo.</p>;
