import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const path=p=>new URL('../'+p,import.meta.url);
const source=p=>existsSync(path(p))?readFileSync(path(p),'utf8'):'';
const entry=source('src/components/RiderEntry.tsx'), app=source('src/App.tsx');
test('startup offers an actual welcome and distinct sign-in and signup screens',()=>{
 assert.match(entry,/type EntryPage = 'welcome' \| 'login' \| 'signup'/);
 assert.match(entry,/Welcome to LocalRider/);
 assert.match(entry,/Create account/); assert.match(entry,/Sign in/);
 assert.match(app,/import \{ AuthView, ProfileCompletionView \} from '\.\/components\/RiderEntry'/);
});
test('signup creates identity once, then waits for the missing server profile before completing profile',()=>{
 const signup=entry.split('export const ProfileCompletionView')[0];
 assert.match(signup,/await createUserWithEmailAndPassword\(/);
 assert.doesNotMatch(signup,/await saveRiderProfile\(/);
 assert.match(entry.split('export const ProfileCompletionView')[1]??'',/await saveRiderProfile\(/);
 assert.match(app,/if \(profileMissing\)/);
});
test('entry fields expose native labels and autocomplete, accessible password toggle, clear error status',()=>{
 for(const pattern of [/htmlFor="rider-email"/,/htmlFor="rider-password"/,/autoComplete="email"/,/autoComplete=\{isSignUp \? 'new-password' : 'current-password'\}/,/aria-label=\{showPassword \? 'Hide password' : 'Show password'\}/,/role="alert"/])assert.match(entry,pattern);
 assert.doesNotMatch(entry,/Log In & Start Delivering|SYSTEM_MODULE|toast\.error\(err instanceof Error \? err.message/);
});
test('auth actions are locked across immediate repeated submissions',()=>{
 assert.match(entry,/if \(pending\.current\) return/);
 assert.match(entry,/pending\.current = true/);
 assert.match(entry,/pending\.current = false/);
});
test('server-owned profile is accurately described and transport choices stay within contract',()=>{
 assert.match(entry,/Step 2 of 2/); assert.match(entry,/Approval is required before accepting deliveries/);
 assert.match(entry,/htmlFor="rider-full-name"/); assert.match(entry,/htmlFor="rider-phone"/); assert.match(entry,/htmlFor="rider-vehicle"/);
 assert.match(entry,/vehicle_type: vehicleType/);
});
