// Fixture only. No Firebase SDK, account or credential is contacted.
type DemoUser = {uid:string; email:string; displayName:string; phoneNumber:null; getIdToken:()=>Promise<string>};
const auth:{currentUser:DemoUser|null}={currentUser:null};
const listeners=new Set<(user:DemoUser|null)=>void>();
export const getAuth=(_app?:unknown)=>auth;
export function signedIn() {auth.currentUser={uid:'fixture-account',email:'rider@example.invalid',displayName:'Example rider',phoneNumber:null,getIdToken:async()=> 'fixture-token'}; listeners.forEach(f=>f(auth.currentUser));}
export const onAuthStateChanged=(_auth:unknown,listener:(user:DemoUser|null)=>void)=>{listeners.add(listener); queueMicrotask(()=>listener(auth.currentUser)); return ()=>{listeners.delete(listener);};};
export async function createUserWithEmailAndPassword(){signedIn();return {user:auth.currentUser};}
export async function signInWithEmailAndPassword(){signedIn();return {user:auth.currentUser};}
export async function signInWithPopup(){signedIn();return {user:auth.currentUser};}
export async function signOut(){auth.currentUser=null;listeners.forEach(f=>f(null));}
export class GoogleAuthProvider {}
