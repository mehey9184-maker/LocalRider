// Only imported by the loopback rehearsal. The API resolves every session.
let user: null | {uid:string,email:string,displayName:string,getIdToken:()=>Promise<string>}=null
export function identify(id:string,name:string,token:string){
  user={uid:id,email:id+'@example.invalid',displayName:name,getIdToken:async()=>token}
}
export const getAuth=()=>({currentUser:user})
export function onAuthStateChanged(_:unknown,listener:(value:typeof user)=>void){
  let active=true
  queueMicrotask(()=>{if(active)listener(user)})
  return ()=>{active=false}
}
export async function signOut(){
  const token=sessionStorage.getItem('ride-session')
  sessionStorage.removeItem('ride-session')
  try{await fetch('/logout',{method:'POST',headers:{Authorization:'Bearer fb-'+token,'Content-Type':'application/json'}})}
  finally{location.reload()}
}
export class GoogleAuthProvider {}
export async function signInWithPopup(){throw Error('Only local practice accounts are available')}
export const createUserWithEmailAndPassword=signInWithPopup,signInWithEmailAndPassword=signInWithPopup
