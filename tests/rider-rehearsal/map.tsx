import React from 'react';
function SchematicMap({onMapClick}:{onMapClick?:()=>void}={}){return <div className="absolute inset-0 overflow-hidden bg-[#22272d] pointer-events-auto" aria-label="Illustrative demo map" onClick={onMapClick}>
<svg viewBox="0 0 400 270" preserveAspectRatio="xMidYMid slice" className="w-full h-full" aria-hidden="true">
<rect width="400" height="270" fill="#232a30"/>
<path d="M10 16H100V75H10ZM235 156H310V236H235Z" fill="#263c35"/>
<g fill="none" stroke="#343e44" strokeWidth="20" strokeLinecap="round"><path d="M-30 42H430M-30 123H430M-30 226H430M75 -20V280M156 -20V305M320 -20V300M-20 275L430 -10"/></g>
<g fill="none" stroke="#727b7d" strokeWidth="2.2" strokeLinecap="round"><path d="M-30 42H430M-30 123H430M-30 226H430M75 -20V280M156 -20V305M320 -20V300M-20 275L430 -10"/></g>
<path d="M156 226V123H320" fill="none" stroke="#bca26d" strokeWidth="4" strokeDasharray="5 7"/>
<circle cx="200" cy="135" r="22" fill="#f59e0b" opacity=".13"/><circle cx="200" cy="135" r="9" fill="#f59e0b" stroke="white" strokeWidth="3"/>
<g fill="#bac4c8" fontSize="10" fontWeight="600"><text x="84" y="36">Example road</text><text x="235" y="115">Sample street</text><text x="89" y="219">Illustrative area</text></g></svg>
<span className="absolute bottom-2 left-2 bg-black/80 rounded-md px-2 py-1 text-[10px] font-semibold text-zinc-200">Illustrative demo map · no real GPS</span>
</div>}
export default function Map({children}:{children?:React.ReactNode}){return <div className="h-full min-h-20 relative"><SchematicMap/>{children}</div>}
export const Marker=()=>null;
export const Source=()=>null;
export const Layer=()=>null;
export const NavigationControl=()=>null;
export function AppMapBackground({onMapClick}:{onMapClick?:()=>void}){return <SchematicMap onMapClick={onMapClick}/>}
export const HistoryMap=()=> <p className="p-3 text-xs text-zinc-400">Route not recorded in this demo.</p>;
export const DashboardWeather=()=> <p className="p-3 text-xs text-zinc-400">Weather unavailable in offline demo.</p>;
