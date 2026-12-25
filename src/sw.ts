/* eslint-disable @typescript-eslint/no-explicit-any */
import { precacheAndRoute } from 'workbox-precaching';
import {isCartoRasterTile,tileCacheExpiry,RIDER_TILE_CACHE_NAME,RIDER_TILE_META_NAME,RIDER_TILE_CACHE_MAX_ENTRIES,RIDER_TILE_CACHE_MAX_AGE_MS} from './utils/riderMapPolicy';

declare const self: any;

// Precache resources handled by Vite PWA
precacheAndRoute(self.__WB_MANIFEST);

// Cache only on-demand raster responses, never provider bulk prefetch.
// An exact host/path plus original query key preserves provider access controls.
let cacheSweepAt=0;
async function sweepExpired(tiles:Cache,meta:Cache){
 const now=Date.now();
 if(now-cacheSweepAt<24*3600000)return;
 cacheSweepAt=now;
 const keys=await tiles.keys();
 await Promise.all(keys.map(async key=>{
   const record=await meta.match(key);
   const expiry=record?Number(await record.text()):0;
   if(!Number.isFinite(expiry)||expiry<=now||expiry>now+RIDER_TILE_CACHE_MAX_AGE_MS)await Promise.all([tiles.delete(key),meta.delete(key)]);
 }));
}
self.addEventListener('activate',(event:any)=>{
 event.waitUntil(Promise.all([caches.delete('localeats-map-tiles-v1'),Promise.all([caches.open(RIDER_TILE_CACHE_NAME),caches.open(RIDER_TILE_META_NAME)]).then(([tiles,meta])=>sweepExpired(tiles,meta)).catch(()=>{})]));
});
async function cachedTile(request:Request):Promise<Response>{
 const url=new URL(request.url),cachedOnly=url.searchParams.get('force_offline')==='true';
 url.searchParams.delete('force_offline');
 const key=new Request(url.toString(),request);
 let tiles:Cache|undefined,meta:Cache|undefined;
 try {
   tiles=await caches.open(RIDER_TILE_CACHE_NAME);meta=await caches.open(RIDER_TILE_META_NAME);await sweepExpired(tiles,meta);
   const [existing,record]=await Promise.all([tiles.match(key),meta.match(key)]);
   const expires=record?Number(await record.text()):0;
   if(existing&&Number.isFinite(expires)&&expires>Date.now()&&expires<=Date.now()+RIDER_TILE_CACHE_MAX_AGE_MS)return existing;
   if(existing||record)await Promise.all([tiles.delete(key),meta.delete(key)]);
 } catch { /* unavailable storage must not break normal map requests */ }
 if(cachedOnly)return new Response(null,{status:404,statusText:'Tile not cached'});
 try {
   const response=await fetch(key);
   const expires=tileCacheExpiry(Date.now(),response.headers.get('cache-control'));
   if(response.status===200&&expires&&tiles&&meta){
     try {
       await Promise.all([tiles.put(key,response.clone()),meta.put(key,new Response(String(expires)))]);
       const keys=await tiles.keys();
       await Promise.all(keys.slice(0,Math.max(0,keys.length-RIDER_TILE_CACHE_MAX_ENTRIES)).map(k=>Promise.all([tiles!.delete(k),meta!.delete(k)])));
     } catch { /* quota failure: return the fetched tile, never claim it was cached */ }
   }
   return response;
 } catch {return new Response(null,{status:404,statusText:'Tile unavailable'});}
}
self.addEventListener('fetch',(event:any)=>{
 if(event.request.method==='GET'&&isCartoRasterTile(event.request.url))event.respondWith(cachedTile(event.request));
});

// Handle push events
self.addEventListener('push', (event: any) => {
  let data: Record<string, string> = {};
  try {
    data = event.data?.json() ?? {};
  } catch (e) {
    console.warn("Error parsing push payload", e);
  }

  const title = data.title || 'LocalEats Request';
  const options = {
    body: data.body || 'You have a new mission available.',
    icon: '/app-icon.svg',
    badge: '/app-icon.svg',
    data: data.url || '/',
    vibrate: [200, 100, 200, 100, 400],
    requireInteraction: true
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Handle notification click 
self.addEventListener('notificationclick', (event: any) => {
  event.notification.close();
  if (event.notification.data) {
     event.waitUntil(self.clients.openWindow(event.notification.data));
  }
});
