import test from 'node:test';
import assert from 'node:assert/strict';
import * as map from '../src/utils/riderMapPolicy.ts';
import {readFileSync} from 'node:fs';
const now=Date.UTC(2026,11,24,20);
const point={latitude:-26,longitude:28,accuracy:15,timestamp:now,mocked:false};
test('overview and follow remain wider, north-up, and never zoom beyond street overview',()=>{
 assert.equal(map.RIDER_MAP_CAMERA.defaultZoom,14.5);
 assert.equal(map.RIDER_MAP_CAMERA.followZoom,15.5);
 assert.equal(map.RIDER_MAP_CAMERA.maxOverviewZoom,15.5);
 assert.equal(map.RIDER_MAP_CAMERA.pitch,0);
});
test('GPS reports actual uncertainty and stale fixes cannot supply navigation',()=>{
 assert.deepEqual(map.riderGpsView(point,now),{kind:'fresh',usable:true,label:'GPS ±15 m'});
 assert.equal(map.riderGpsView({...point,accuracy:80},now).kind,'approximate');
 assert.equal(map.riderGpsView(point,now+60001).usable,false);
 assert.equal(map.riderGpsView({...point,mocked:true},now).usable,false);
 assert.equal(map.riderGpsView({...point,accuracy:150},now).usable,false);
 assert.equal(map.riderGpsView(null,now).kind,'unavailable');
});
test('heading is unknown when stationary, noisy or stale; genuine movement provides direction',()=>{
 assert.equal(map.reliableRiderBearing(point,{...point,timestamp:now+8000},now+8000),null);
 assert.equal(map.reliableRiderBearing(point,{...point,longitude:28.00001,timestamp:now+8000},now+8000),null);
 const heading=map.reliableRiderBearing(point,{...point,longitude:28.0003,timestamp:now+8000},now+8000);
 assert.ok(heading>89&&heading<91,`heading ${heading}`);
 assert.equal(map.reliableRiderBearing(null,{...point,heading:245,speed:4},now),245);
 assert.equal(map.reliableRiderBearing(null,{...point,heading:245,speed:0},now),null);
});
test('ordinary tile cache is bounded, exact host only, never bulk download',()=>{
 const tile='https://a.basemaps.cartocdn.com/light_all/15/19321/10243@2x.png?force_offline=true';
 assert.equal(map.isCartoRasterTile(tile),true);
 assert.equal(map.isCartoRasterTile('https://a.basemaps.cartocdn.com.evil.example/light_all/15/19321/10243@2x.png'),false);
 assert.equal(map.isCartoRasterTile('https://a.basemaps.cartocdn.com/profile'),false);
 assert.ok(map.RIDER_TILE_CACHE_MAX_AGE_MS<=30*24*3600000);
 assert.ok(map.RIDER_TILE_CACHE_MAX_ENTRIES<=256);
 assert.equal(map.tileCacheExpiry(now,'no-store'),null);
 assert.equal(map.tileCacheExpiry(now,'max-age=3600'),now+3600000);
 assert.equal(map.tileCacheExpiry(now,'max-age=99999999'),now+map.RIDER_TILE_CACHE_MAX_AGE_MS);
});
test('no fictional traffic routes, provider bulk fetch or old indefinite cache in active code',()=>{
 const app=readFileSync(new URL('../src/App.tsx',import.meta.url),'utf8');
 const mapSource=readFileSync(new URL('../src/components/MapboxAppMapBackground.tsx',import.meta.url),'utf8');
 const sw=readFileSync(new URL('../src/sw.ts',import.meta.url),'utf8');
 assert.doesNotMatch(app,/downloadSectorTiles|cache\.add\(new Request\(darkUrl\)/);
 assert.doesNotMatch(mapSource,/high-traffic-routes|zoom: 18\.0|pitch: 62|DEFAULT_MAP_CENTER/);
 assert.match(sw,/RIDER_TILE_CACHE_MAX_ENTRIES/);
 assert.match(sw,/tileCacheExpiry/);
});
