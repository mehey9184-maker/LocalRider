import type { LocalRiderPosition } from './riderRuntimePolicy';

export const RIDER_MAP_CAMERA = {defaultZoom:14.5, followZoom:15.5, maxOverviewZoom:15.5, pitch:0} as const;
export type RiderGpsView = {kind:'fresh'|'approximate'|'stale'|'unavailable';usable:boolean;label:string};
export function riderGpsView(point:LocalRiderPosition|null, now:number):RiderGpsView {
  if (!point || point.mocked || ![point.latitude,point.longitude,point.accuracy,point.timestamp,now].every(Number.isFinite)
      || Math.abs(point.latitude)>90 || Math.abs(point.longitude)>180 || point.accuracy<0 || point.accuracy>100
      || point.timestamp>now+5000) return {kind:'unavailable',usable:false,label:'GPS unavailable'};
  if (now-point.timestamp>60000) return {kind:'stale',usable:false,label:'Last known location'};
  const accuracy=Math.ceil(point.accuracy);
  return point.accuracy>30
    ? {kind:'approximate',usable:true,label:`Approx. GPS ±${accuracy} m`}
    : {kind:'fresh',usable:true,label:`GPS ±${accuracy} m`};
}
export function reliableRiderBearing(previous:LocalRiderPosition|null, current:LocalRiderPosition|null, now:number):number|null {
  if (!current || !riderGpsView(current,now).usable) return null;
  if (Number.isFinite(current.heading) && Number.isFinite(current.speed) && current.speed!>=1.4 && current.speed!<=45
      && current.heading!>=0 && current.heading!<360) return current.heading!;
  if (!previous || !riderGpsView(previous,now).usable) return null;
  const elapsed=(current.timestamp-previous.timestamp)/1000;
  if (elapsed<=0) return null;
  const rad=Math.PI/180, a=previous.latitude*rad,b=current.latitude*rad,d=(current.longitude-previous.longitude)*rad;
  const h=Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin(d/2)**2;
  const distance=6371000*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
  if (distance<Math.max(12,previous.accuracy,current.accuracy)||distance/elapsed>45) return null;
  const y=Math.sin(d)*Math.cos(b),x=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d);
  return ((Math.atan2(y,x)/rad)+360)%360;
}
export const RIDER_TILE_CACHE_NAME='localeats-map-tiles-v2';
export const RIDER_TILE_META_NAME='localeats-map-tile-metadata-v2';
export const RIDER_TILE_CACHE_MAX_AGE_MS=29*24*3600000;
export const RIDER_TILE_CACHE_MAX_ENTRIES=200;
export function isCartoRasterTile(input:string):boolean {
  try {
    const u=new URL(input);
    return u.protocol==='https:' && /^(?:[a-d]\.)?basemaps\.cartocdn\.com$/.test(u.hostname)
      && /^\/(?:dark_all|light_all)\/\d+\/\d+\/\d+(?:@2x)?\.png$/.test(u.pathname);
  } catch {return false;}
}
export function tileCacheExpiry(now:number,cacheControl:string|null):number|null {
  if (!Number.isFinite(now)||/\b(?:no-store|no-cache|private)\b/i.test(cacheControl??'')) return null;
  const match=cacheControl?.match(/(?:^|,)\s*max-age\s*=\s*(\d+)/i);
  const maxAge=match?Number(match[1])*1000:RIDER_TILE_CACHE_MAX_AGE_MS;
  return maxAge>0?now+Math.min(maxAge,RIDER_TILE_CACHE_MAX_AGE_MS):null;
}
