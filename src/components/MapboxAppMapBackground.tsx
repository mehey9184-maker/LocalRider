import React, { useState, useMemo, useEffect, useRef } from 'react';
import Map, { Marker, Source, Layer, MapRef, NavigationControl } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapPin, Navigation, Compass, Map as MapIcon, LocateFixed, Clock } from 'lucide-react';
import useSupercluster from 'use-supercluster';
import { DeliveryOrder } from '../types';
import { CARTO_DARK_RASTER, CARTO_LIGHT_RASTER } from '../lib/mapStyles';
import { RIDER_MAP_CAMERA, riderGpsView, reliableRiderBearing, isCartoRasterTile } from '../utils/riderMapPolicy';
import type { LocalRiderPosition } from '../utils/riderRuntimePolicy';

const EMPTY_ORDERS_ARRAY: DeliveryOrder[] = [];

export const AppMapBackground = React.memo(function AppMapBackground({
  activeOrder,
  allOrders = EMPTY_ORDERS_ARRAY,
  onOrderMarkerClick,
  isVisible = true,
  onMapClick,
  onProgressUpdate,
  onETAUpdate,
  onDistanceUpdate,
  riderProfileLat,
  riderProfileLng,
  riderLocation,
  highlightedOrderId,
  highContrast,
  hideNavigationHUD,
  riderFix,
  gpsNow,
}: {
  isOnline?: boolean;
  activeOrder?: DeliveryOrder | null;
  allOrders?: DeliveryOrder[];
  onOrderMarkerClick?: (id: string) => void;
  isVisible?: boolean;
  onMapClick?: () => void;
  onProgressUpdate?: (progress: number) => void;
  onETAUpdate?: (etaMinutes: number) => void;
  onDistanceUpdate?: (distanceMeters: number) => void;
  riderProfileLat?: number;
  riderProfileLng?: number;
  riderLocation?: [number, number] | null;
  highlightedOrderId?: string | null;
  hideNavigationHUD?: boolean;
  highContrast?: boolean;
  riderFix?: LocalRiderPosition | null;
  gpsNow?: number;
}) {
  const mapRef = useRef<MapRef | null>(null);

  const [forceOffline, setForceOffline] = useState(() => localStorage.getItem('localeats_force_offline') === 'true');

  // Demand-only map tiles: the existing service worker caches tiles that the map actually requests.
  useEffect(() => {
    const checkOffline = () => setForceOffline(localStorage.getItem('localeats_force_offline') === 'true');
    window.addEventListener('storage', checkOffline);
    return () => window.removeEventListener('storage', checkOffline);
  }, []);

  const [riderPos, setRiderPos] = useState<[number, number] | null>(
    riderLocation || (riderProfileLat != null && riderProfileLng != null ? [riderProfileLat, riderProfileLng] : null)
  );

  const [routeCoordinates, setRouteCoordinates] = useState<number[][]>([]);
  const gpsView = riderGpsView(riderFix??null,gpsNow??Date.now());
  
  // Keep the map synchronized only with an actual device/profile position.
  useEffect(() => {
    const validRiderLocation = riderLocation && riderLocation.every(Number.isFinite)
      ? riderLocation
      : null;
    const validProfileLocation = Number.isFinite(riderProfileLat) && Number.isFinite(riderProfileLng)
      ? [riderProfileLat as number, riderProfileLng as number] as [number, number]
      : null;
    const nextPosition = validRiderLocation ?? validProfileLocation;
    const timer = setTimeout(() => {
      setRiderPos(nextPosition);
    }, 0);
    return () => clearTimeout(timer);
  }, [riderLocation, riderProfileLat, riderProfileLng]);

  const orderStatus=activeOrder?.delivery_status;
  const shopLat=activeOrder?.shop_lat, shopLng=activeOrder?.shop_lng;
  const customerLat=activeOrder?.lat, customerLng=activeOrder?.lng;
  const hasActiveOrder=Boolean(activeOrder);
  const targetPos: [number, number] | null = useMemo(()=>{
    const point=orderStatus==='rider_assigned'?[shopLat,shopLng]:
      orderStatus==='picked_up'||orderStatus==='delivering'?[customerLat,customerLng]:null;
    return point&&Number.isFinite(point[0])&&Number.isFinite(point[1])&&Math.abs(point[0]!)<=90&&Math.abs(point[1]!)<=180
      ?[point[0]!,point[1]!]:null;
  },[orderStatus,shopLat,shopLng,customerLat,customerLng]);

  // A straight-line guide is not road routing. No automatic disclosure of
  // precise rider/customer endpoints to a public routing service.
  useEffect(() => {
    setRouteCoordinates(riderPos && targetPos && (riderFix===undefined || gpsView.usable) ? [[riderPos[1], riderPos[0]], [targetPos[1], targetPos[0]]] : []);
    onETAUpdate?.(0);
    onDistanceUpdate?.(0);
    onProgressUpdate?.(0);
  }, [riderPos, targetPos, riderFix, gpsView.usable, onDistanceUpdate, onETAUpdate, onProgressUpdate]);

  const [viewState, setViewState] = useState({
    longitude: riderPos?.[1] ?? 0,
    latitude: riderPos?.[0] ?? 0,
    zoom: RIDER_MAP_CAMERA.defaultZoom, pitch: RIDER_MAP_CAMERA.pitch, bearing: 0
  });
  const [isFollowing, setIsFollowing] = useState(true);
  const [riderBearing, setRiderBearing] = useState<number|null>(null);
  const [cameraMode, setCameraMode] = useState<'follow' | 'overview'>('overview');
  const lastFix = useRef<LocalRiderPosition|null>(null);
  useEffect(()=>{
    if (!riderFix) {setRiderBearing(null);lastFix.current=null;return;}
    setRiderBearing(reliableRiderBearing(lastFix.current,riderFix,Date.now()));
    lastFix.current=riderFix;
  },[riderFix]);
  const mapReady=useRef(false);
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    const m=mapRef.current;
    if(!ready||!mapReady.current||!m||!riderPos||!isFollowing)return;
    if(hasActiveOrder&&targetPos&&cameraMode==='overview'){
      const height=m.getContainer().clientHeight;
      const padding={top:76,bottom:hideNavigationHUD?Math.min(200,Math.floor(height*.24)):76,left:36,right:36};
      m.fitBounds([[Math.min(riderPos[1],targetPos[1]),Math.min(riderPos[0],targetPos[0])],[Math.max(riderPos[1],targetPos[1]),Math.max(riderPos[0],targetPos[0])]],{padding,duration:550,maxZoom:RIDER_MAP_CAMERA.maxOverviewZoom,pitch:0,bearing:0});
    } else {
      m.easeTo({center:[riderPos[1],riderPos[0]],zoom:cameraMode==='follow'?RIDER_MAP_CAMERA.followZoom:RIDER_MAP_CAMERA.defaultZoom,pitch:0,bearing:0,duration:550});
    }
  },[ready,riderPos,targetPos,hasActiveOrder,cameraMode,isFollowing,hideNavigationHUD]);
  useEffect(()=>{
    if(!highlightedOrderId||!ready)return;
    const order=allOrders.find(o=>o.id===highlightedOrderId);
    if(order&&Number.isFinite(order.shop_lat)&&Number.isFinite(order.shop_lng))mapRef.current?.easeTo({center:[order.shop_lng!,order.shop_lat!],zoom:RIDER_MAP_CAMERA.defaultZoom,pitch:0,bearing:0,duration:550});
  },[ready,highlightedOrderId,allOrders]);

  const routeGeoJSON = useMemo(() => {
    return {
      type: 'Feature' as const,
      properties: {},
      geometry: {
        type: 'LineString' as const,
        coordinates: routeCoordinates
      }
    };
  }, [routeCoordinates]);

  const [bounds, setBounds] = useState<[number, number, number, number] | null>(null);

  // Prepare points for clustering
  const points = useMemo(() => {
    return allOrders.filter(o => o.shop_lat && o.shop_lng).map(order => ({
      type: 'Feature',
      properties: { cluster: false, orderId: order.id, category: 'order' },
      geometry: {
        type: 'Point',
        coordinates: [order.shop_lng as number, order.shop_lat as number]
      }
    }));
  }, [allOrders]);

  const superclusterOptions = useMemo(() => ({ radius: 75, maxZoom: 15 }), []);
  const defaultBounds = useMemo<[number, number, number, number]>(() => [-180, -85, 180, 85], []);

  const { clusters, supercluster } = useSupercluster({
    points,
    bounds: bounds || defaultBounds,
    zoom: viewState.zoom,
    options: superclusterOptions
  });

  if (!riderPos || !isVisible) return null;

  return (
    <div className={`absolute inset-0 z-0 overflow-hidden pointer-events-auto transition-opacity duration-300 ${isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
      {routeCoordinates.length > 0 && <span className="absolute bottom-8 left-3 z-10 rounded bg-black/85 px-2 py-1 text-xs text-white">Direct line only · use navigation for roads</span>}
      <Map
        ref={mapRef}
        {...viewState}

        onMove={evt => {
          setViewState(evt.viewState);
          if (mapRef.current) {
            const b = mapRef.current.getBounds();
            if (b) {
              setBounds([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
            }
          }
        }}
        onDragStart={(e) => {
          if (e.originalEvent) {
             setIsFollowing(false);
          }
        }}
        onZoomStart={(e) => {
          if (e.originalEvent) {
             setIsFollowing(false);
          }
        }}
        onLoad={() => {
          mapReady.current=true; setReady(true);
          if (mapRef.current) {
            const b = mapRef.current.getBounds();
            if (b) {
              setBounds([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
            }
          }
        }}
        onClick={(evt) => {
          const target = evt.originalEvent?.target as HTMLElement;
          const isCanvas = target && (
            target.tagName === 'CANVAS' || 
            target.classList.contains('maplibregl-canvas') || 
            target.classList.contains('maplibre-canvas') ||
            target.classList.contains('mapboxgl-canvas')
          );
          if (isCanvas && onMapClick) {
            onMapClick();
          }
        }}
        mapStyle={highContrast !== undefined 
          ? (highContrast ? CARTO_LIGHT_RASTER : CARTO_DARK_RASTER)
          : (localStorage.getItem('localeats_contrast') === 'true' 
            ? CARTO_LIGHT_RASTER
            : CARTO_DARK_RASTER)}
        attributionControl={true}
        className={(highContrast !== undefined ? highContrast : localStorage.getItem('localeats_contrast') === 'true') ? "brightness-[1.2] contrast-[1.1] saturate-[1.0]" : "brightness-[1.1] contrast-[0.95] saturate-[0.85]"}
        style={{ width: '100%', height: '100%' }}
        transformRequest={(url) => {
          if (isCartoRasterTile(url) && localStorage.getItem('localeats_force_offline') === 'true') {
            if (!navigator.serviceWorker?.controller) return {url:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQUAARottAAAAABJRU5ErkJggg=='};
            const tile=new URL(url);tile.searchParams.set('force_offline','true');return {url:tile.toString()};
          }
          return { url };
        }}
      >
        <div 
          onClick={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
        >
          <NavigationControl position="top-right" />
        </div>
        
        {/* Draw the Route Line with Glow Effect */}
        {activeOrder && routeCoordinates.length > 0 && (
          <Source id="route-source" type="geojson" data={routeGeoJSON}>
            {/* Background Glow */}
            <Layer 
              id="route-line-glow"
              type="line"
              layout={{
                'line-join': 'round',
                'line-cap': 'round'
              }}
              paint={{
                'line-color': '#18283b', // contrast underlay
                'line-width': 10,
                'line-blur': 1,
                'line-opacity': 0.65
              }}
            />
            {/* Core Route Line */}
            <Layer 
              id="route-line"
              type="line"
              layout={{
                'line-join': 'round',
                'line-cap': 'round'
              }}
              paint={{
                'line-color': highContrast ? '#205d98' : '#a5d1ff', // direct line, not road navigation
                'line-width': 3,
                'line-dasharray': [2, 2],
                'line-opacity': 1.0
              }}
            />
          </Source>
        )}

        {/* Destination Marker */}
        {targetPos && (
          <Marker longitude={targetPos[1]} latitude={targetPos[0]} anchor="bottom">
             <div className="rider-map-destination-marker" role="img" aria-label="Delivery destination">
               <MapPin size={20} strokeWidth={2} aria-hidden="true"/>
             </div>
          </Marker>
        )}

        {/* Rider Icon */}
        <Marker longitude={riderPos[1]} latitude={riderPos[0]} anchor="center">
           <div className="rider-map-user-marker" role="img" aria-label={gpsView.kind==='stale'?'Last known location':'Your location'} style={{opacity:gpsView.kind==='stale'?.65:1,transform:riderBearing!==null&&gpsView.usable?`rotate(${riderBearing}deg)`:undefined}}>
             {gpsView.kind==='stale'?<Clock size={20} strokeWidth={2} aria-hidden="true"/>:riderBearing!==null&&gpsView.usable?<Navigation size={20} strokeWidth={2} aria-hidden="true"/>:<LocateFixed size={20} strokeWidth={2} aria-hidden="true"/>}
           </div>
        </Marker>

        {/* Other Orders / Clusters */}
        {!activeOrder && clusters.map((cluster) => {
          const [longitude, latitude] = cluster.geometry.coordinates;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const { cluster: isCluster, point_count: pointCount, orderId } = cluster.properties as any;

          if (isCluster) {
            return (
              <Marker
                key={`cluster-${cluster.id}`}
                longitude={longitude}
                latitude={latitude}
                anchor="center"
                onClick={(e) => {
                  e.originalEvent.stopPropagation();
                  const expansionZoom = Math.min(supercluster.getClusterExpansionZoom(cluster.id as number), 20);
                  if (mapRef.current) {
                    mapRef.current.easeTo({
                      center: [longitude, latitude],
                      zoom: expansionZoom,
                      duration: 500
                    });
                  }
                }}
              >
                <div 
                  className="bg-rider-positive rounded-full border-2 border-rider-surface shadow-sm flex items-center justify-center font-bold text-rider-action-ink transition-transform hover:scale-110"
                  style={{ 
                    width: `${Math.max(40, 30 + (pointCount / points.length) * 20)}px`, 
                    height: `${Math.max(40, 30 + (pointCount / points.length) * 20)}px` 
                  }}
                >
                  {pointCount}
                </div>
              </Marker>
            );
          }

          return (
            <Marker key={`order-${orderId}`} longitude={longitude} latitude={latitude} anchor="bottom" onClick={(e) => {
               e.originalEvent.stopPropagation();
               if(onOrderMarkerClick) onOrderMarkerClick(orderId);
            }}>
              <div className="bg-rider-positive w-8 h-8 rounded-full border-2 border-rider-surface shadow-sm flex items-center justify-center font-bold text-xs text-rider-action-ink transition-transform hover:scale-110">
                1
              </div>
            </Marker>
          );
        })}
      </Map>

      {/* Role labels use both shape and color, and do not cover the top status strip. */}
      <div className={`absolute ${activeOrder?'top-16 left-3':'top-3 left-3'} bg-rider-surface/95 border border-rider-outline rounded-xl px-2.5 py-1.5 text-xs font-semibold shadow-sm z-10 pointer-events-none flex flex-wrap gap-2`}>
        <span className="inline-flex items-center gap-1 text-rider-info"><LocateFixed size={15} strokeWidth={1.9} aria-hidden="true"/>{riderFix===undefined?'You':gpsView.label}</span>
        {targetPos&&<span className="inline-flex items-center gap-1 text-rider-warning"><MapPin size={15} strokeWidth={1.9} aria-hidden="true"/>Destination</span>}
        {!activeOrder&&points.length>0&&<span className="inline-flex items-center gap-1 text-rider-positive"><span className="w-2 h-2 rounded-full bg-rider-positive" aria-hidden="true"/>Orders</span>}
      </div>

      {/* Tembisa Offline Mode Active Indicator Badge */}
      {forceOffline && (
        <div 
          onClick={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          className="absolute top-14 right-4 bg-amber-950/90 backdrop-blur-md border border-rider-action/40 rounded-xl p-3 text-[10px] font-mono shadow-xl pointer-events-auto z-20 animate-pulse flex items-center gap-2 max-w-[220px]"
        >
          <span className="flex h-2 w-2 relative shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rider-action opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-rider-action"></span>
          </span>
          <div className="text-left leading-tight">
            <p className="font-semibold text-rider-warning">Cached map only</p>
            <p className="text-xs text-rider-secondary">Coverage may be incomplete. Directions are not stored.</p>
          </div>
        </div>
      )}

      {/* Dynamic Camera Navigator Controls */}
      {activeOrder && (
        <div 
          onClick={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          className="absolute top-28 left-4 bg-rider-surface/80 backdrop-blur-md border border-rider-outline p-1 rounded-full shadow-sm z-20 pointer-events-auto flex items-center gap-1"
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              e.nativeEvent.stopPropagation();
              setCameraMode('follow');
              setIsFollowing(true);
            }}
            className={`flex items-center gap-1 px-3 min-h-11 rounded-full text-xs font-semibold transition-all duration-300 ${
              cameraMode === 'follow'
                ? 'bg-rider-content text-rider-action-ink font-semibold'
                : 'text-rider-secondary hover:text-white hover:bg-white/5'
            }`}
          >
            <Compass className="w-3 h-3 transition-transform duration-500 group-hover:rotate-45" />
            Follow
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              e.nativeEvent.stopPropagation();
              setCameraMode('overview');
              setIsFollowing(true);
            }}
            className={`flex items-center gap-1 px-3 min-h-11 rounded-full text-xs font-semibold transition-all duration-300 ${
              cameraMode === 'overview'
                ? 'bg-rider-content text-rider-action-ink font-semibold'
                : 'text-rider-secondary hover:text-white hover:bg-white/5'
            }`}
          >
            <MapIcon className="w-3 h-3" />
            Overview
          </button>
        </div>
      )}

      {/* Recenter Button */}
      {!isFollowing && (activeOrder || true) && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
            setCameraMode('overview');
            setIsFollowing(true);
            if (mapRef.current) {
              mapRef.current.easeTo({
                center: [riderPos[1], riderPos[0]],
                zoom: cameraMode === 'follow' ? RIDER_MAP_CAMERA.followZoom : RIDER_MAP_CAMERA.defaultZoom,
                pitch: 0, bearing: 0,
                duration: 1000
              });
            }
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.nativeEvent.stopPropagation();
          }}
          className={`absolute ${hideNavigationHUD ? 'bottom-28 md:bottom-32' : 'bottom-6'} right-6 min-h-11 bg-rider-raised border border-rider-control-border text-rider-content px-4 py-2 rounded-full shadow-sm text-sm font-semibold hover:bg-rider-hover transition-all duration-300 z-20 flex items-center gap-2 pointer-events-auto group`}
        >
          <Navigation className="w-4 h-4  group-hover:scale-110 transition-transform" style={{ transform: 'rotate(45deg)' }} />
          Recenter
        </button>
      )}
    </div>
  );
});
