import maplibregl from 'maplibre-gl';
import React from 'react';
import MapboxMap, { Marker } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { CARTO_DARK_RASTER, CARTO_LIGHT_RASTER } from '../lib/mapStyles';

export const RouteMiniMap = ({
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
    <div className="w-full h-44 rounded-2xl bg-zinc-950 overflow-hidden border border-zinc-900 relative">
      <MapboxMap
        mapLib={maplibregl}
        initialViewState={{
          longitude: centerLng,
          latitude: centerLat,
          zoom: 12
        }}
        mapStyle={isHighContrastMode
          ? CARTO_LIGHT_RASTER
          : CARTO_DARK_RASTER}
        attributionControl={false}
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
              <span className="text-[7px] bg-cyan-950/90 text-cyan-400 font-bold px-1 py-0.5 rounded border border-cyan-500/30 uppercase tracking-widest mb-1 scale-90 whitespace-nowrap">YOU</span>
              <div className="w-3.5 h-3.5 rounded-full bg-cyan-500 border border-white flex items-center justify-center shadow-[0_0_8px_#22d3ee]">
                <div className="w-1.5 h-1.5 bg-black rounded-full" />
              </div>
            </div>
          </Marker>
        )}
        {shopLat && shopLng && (
          <Marker longitude={shopLng} latitude={shopLat}>
            <div className="flex flex-col items-center">
              <span className="text-[7px] bg-amber-950/90 text-[#f59e0b] font-bold px-1 py-0.5 rounded border border-amber-500/30 uppercase tracking-widest mb-1 scale-90 whitespace-nowrap">STORE</span>
              <div className="w-3.5 h-3.5 rounded-full bg-[#f59e0b] border border-white flex items-center justify-center shadow-[0_0_8px_#f59e0b]">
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


export const SimpleMap = ({ lat, lng, isHighContrastMode }: { lat?: number, lng?: number, isHighContrastMode?: boolean }) => {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return (
      <div className="w-full h-full bg-zinc-950 flex items-center justify-center text-[10px] font-black uppercase tracking-widest text-zinc-500">
        Order coordinates unavailable
      </div>
    );
  }
  const center: [number, number] = [lat as number, lng as number];
  return (
    <div className="w-full h-full bg-zinc-950 flex items-center justify-center overflow-hidden">
       <MapboxMap
        mapLib={maplibregl}
        initialViewState={{
          longitude: center[1],
          latitude: center[0],
          zoom: 16
        }}
        mapStyle={isHighContrastMode
          ? CARTO_LIGHT_RASTER
          : CARTO_DARK_RASTER}
        attributionControl={false}
        className={isHighContrastMode ? "brightness-[1.2] contrast-[1.1] saturate-[1.0]" : "brightness-[1.05] contrast-[0.95] saturate-[0.8]"}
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
        <Marker longitude={center[1]} latitude={center[0]}>
          <div className="bg-[#f59e0b] w-3 h-3 rounded-full border border-white"></div>
        </Marker>
      </MapboxMap>
    </div>
  );
};
