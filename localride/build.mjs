import {build} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {resolve} from 'node:path'
const fixture=name=>resolve('tests/rider-rehearsal',name)
await build({
 configFile:false,envFile:false,publicDir:false,mode:'localride',
 plugins:[{name:'offline-rider',enforce:'pre',transform(code,id){
   if(id.endsWith('/src/index.css'))return code.replace(/@import url\('https:\/\/fonts\.googleapis\.com[^\n]+/,'')
   if(id.includes('/src/')&&/\.[jt]sx?$/.test(id)&&!id.includes('/legal/'))return code.replaceAll('LocalEats','LocalRide').replace('LOCAL FOOD DELIVERY','LOCAL DELIVERY').replace('items and drinks','items').replace('Item or drink missing','Item missing')
 }},react(),tailwind()],
 define:{'import.meta.env.VITE_LOCALEATS_API_URL':'window.location.origin'},
 resolve:{alias:[
   {find:'firebase/auth',replacement:resolve('localride/identity.ts')},
   {find:/^(\.\.\/|\.\/)lib\/firebase$/,replacement:fixture('firebase.ts')},
   {find:'./supabase',replacement:fixture('supabase.ts')},
   {find:/^\.\/components\/(MapboxAppMapBackground|HistoryMap)$/,replacement:fixture('map.tsx')},
   {find:'./DashboardWeather',replacement:fixture('map.tsx')},
   {find:'react-map-gl/maplibre',replacement:fixture('map.tsx')}
 ]},
 build:{outDir:'localride/build',rollupOptions:{input:resolve('localride/entry.tsx'),output:{entryFileNames:'app.js',assetFileNames:'[name][extname]'}},cssCodeSplit:false}
})
