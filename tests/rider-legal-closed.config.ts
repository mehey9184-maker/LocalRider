import {defineConfig} from 'vite';
import rehearsal from './rider-rehearsal.config';
// Keep fictional identity/API adapters but use the real, closed registration flag.
export default defineConfig({...rehearsal,resolve:{...rehearsal.resolve,alias:(rehearsal.resolve?.alias as Array<{find:string|RegExp;replacement:string}>).filter(entry=>!['../services/riderLegalRelease','./services/riderLegalRelease'].includes(String(entry.find)))},build:{...rehearsal.build,outDir:'dist-rider-legal-closed'}});
