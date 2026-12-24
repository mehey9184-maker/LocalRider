import React from 'react';
export default function Map({children}:{children?:React.ReactNode}){return <div className="h-full min-h-20 rounded-xl bg-zinc-900 text-zinc-400 flex flex-col items-center justify-center text-xs">Illustrative map unavailable in offline rehearsal{children}</div>}
export const Marker=()=>null;
export const Source=()=>null;
export const Layer=()=>null;
export const NavigationControl=()=>null;
export function AppMapBackground(){return <div className="absolute inset-0 bg-zinc-950 flex items-center justify-center text-sm text-zinc-400">Offline demo map · no GPS or route requests</div>}
export const HistoryMap=()=> <p className="p-3 text-xs text-zinc-400">Route not recorded in this demo.</p>;
export const DashboardWeather=()=> <p className="p-3 text-xs text-zinc-400">Weather unavailable in offline demo.</p>;
