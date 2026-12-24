import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const read = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
test('Rider app does not replay previous-account location or use broad direct database access',()=>{
  const app=read('src/App.tsx');
  assert.doesNotMatch(app,/getSupabase\(|getFreshChannel\(|syncLocationQueue\(|registerAndSyncPushToken\(|uploadDeliveryProofPhoto\(/);
  assert.doesNotMatch(app,/localStorage\.setItem\(['"](?:loc_sync_queue|localeats_recent_routes|localeats_pending_route|localeats_active_orders|localeats_available_orders|localeats_saved_profiles)['"]/);
  assert.match(app,/shouldWatchRider/); assert.match(app,/gate\.current\(ticket\)/);
});
test('maps do not bulk download tiles, hide attribution or automatically transmit exact endpoints to public routing',()=>{
  for(const p of ['src/App.tsx','src/components/MapboxAppMapBackground.tsx','src/components/HistoryMap.tsx']){
    const code=read(p); assert.doesNotMatch(code,/attributionControl=\{false\}|prefetchTembisaTiles|router\.project-osrm\.org/);
  }
});
test('no fabricated referral credits, fake pairing QR, fake ping or unsupported hotline',()=>{
  const app=read('src/App.tsx');
  assert.doesNotMatch(app,/Simulate Successful Recruit|CSS-based high-fidelity QR Code simulation|Grid ping secure|tel:0800000000|tel:08005553287|Merchant delay reported successfully|Landmark update suggested successfully/);
  assert.match(app,/normalizeRiderPairingCode|6-digit code/);
});
