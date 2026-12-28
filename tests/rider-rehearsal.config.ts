import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {resolve} from 'node:path';
const here=process.cwd(), fixture=resolve(here,'tests/rider-rehearsal');
export default defineConfig({
 base:'./', publicDir:false, plugins:[react(),tailwindcss()],
 define:{'import.meta.env.VITE_LOCALEATS_API_URL':JSON.stringify('https://localrider.invalid')},
 resolve:{alias:[
 {find:'../services/riderLegalRelease',replacement:resolve(fixture,'legal-release-fixture.ts')},
 {find:'./services/riderLegalRelease',replacement:resolve(fixture,'legal-release-fixture.ts')},
 {find:'../services/rehearsalDeliveryProof',replacement:resolve(fixture,'delivery-proof-fixture.ts')},
 {find:'../services/orderChatProvider',replacement:resolve(fixture,'order-chat-fixture.ts')},
 {find:'@yudiel/react-qr-scanner',replacement:resolve(fixture,'shop-scanner-fixture.tsx')},
 {find:'firebase/auth',replacement:resolve(fixture,'firebase-auth.ts')},
 {find:'./supabase',replacement:resolve(fixture,'supabase.ts')},
 {find:/^(\.\.\/|\.\/)lib\/firebase$/,replacement:resolve(fixture,'firebase.ts')},
 {find:/^\.\/components\/(MapboxAppMapBackground|HistoryMap)$/,replacement:resolve(fixture,'map.tsx')},
 {find:/^\.\/DashboardWeather$/,replacement:resolve(fixture,'map.tsx')},
 {find:'react-map-gl/maplibre',replacement:resolve(fixture,'map.tsx')}
 ]},
 build:{outDir:'dist-rider-rehearsal',emptyOutDir:true,rollupOptions:{output:{manualChunks(id){if(id.includes('/node_modules/html5-qrcode/'))return 'qr-scanner';if(id.includes('/node_modules/@zxing/'))return 'qr-engine';if(id.includes('/node_modules/@yudiel/'))return 'camera';}},input:{journey:resolve(here,'tests/rider-rehearsal.html'),components:resolve(here,'tests/rider-ui-fixture.html')}}}
});
