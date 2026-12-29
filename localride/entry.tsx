import React from 'react'
import {createRoot} from 'react-dom/client'
import App from '../src/App'
import '../src/index.css'
import {identify} from './identity'
const root=createRoot(document.getElementById('root')!)
async function open(id?:string){
 try{
  const token=id?(await (await fetch('/practice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})})).json()).token:sessionStorage.getItem('ride-session')
  if(token){
   const profile=await (await fetch('/profile',{headers:{Authorization:'Bearer fb-'+token}})).json()
   if(profile.success){
    sessionStorage.setItem('ride-session',token)
    identify(profile.id,profile.name,token)
    root.render(<App/>)
    return
   }
  }
 }catch{ /* Retry from the chooser. */ }
 root.render(<main className="max-w-md mx-auto p-6 text-white">
 <h1 className="text-2xl font-bold my-4">LocalRider · Practice</h1>
 <p className="mb-4">Local test accounts only. No live trips. Use only simulated GPS for the practice shop.</p>
 {Object.entries({thabo:'Thabo · Motorbike',lerato:'Lerato · Van',cycle:'Neo · E-Bike',pending:'Awaiting approval',rejected:'Rejected',suspended:'Suspended'}).map(([key,label])=>
 <button className="w-full mb-3 p-4 rounded-2xl bg-rider-raised text-rider-action font-bold" key={key} data-rider={key} onClick={()=>void open(key)}>{label}</button>)}
 </main>)
}
void open()
