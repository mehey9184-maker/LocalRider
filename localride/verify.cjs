'use strict'
// Run after build.mjs and db.cjs. No hosted services or real credentials.
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const start=require('./server.cjs')
async function verify(){
 const port=4914,origin='http://127.0.0.1:'+port,key=randomUUID(),other=randomUUID()
 const close=await start({test:true,port,partners:new Map([[key,'LocalMarket'],[other,'Example']])})
 try{
  async function call(path,token,body,status=200,method=body?'POST':'GET'){
   const partner=path.startsWith('/v1/')
   const res=await fetch(origin+path,{method,headers:{'Content-Type':'application/json',
    ...(partner?{}:{Origin:origin}),Authorization:'Bearer '+(partner?'':'fb-')+token},body:JSON.stringify(body)})
   assert.equal(res.status,status,path)
   return res.json()
  }
  const rider='/api/v1/rider/',availability=rider+'availability',online={is_online:true}
  const login=async id=>(await call('/practice','',{id})).token
  for(const id of ['pending','rejected','suspended']){
   const t=await login(id)
   assert.equal((await call(rider+'profile',t)).profile.verification_status,id)
   await call(rider+'profile',t,{verification_status:'approved'},422)
   await call(availability,t,online,403,'PATCH')
   await call(availability,t,{is_online:false},200,'PATCH')
   await call(rider+'orders/available',t,undefined,403)
  }
  const [cycle,van,bike]=await Promise.all(['cycle','lerato','thabo'].map(login))
  for(const token of [cycle,van,bike])await call(availability,token,online,200,'PATCH')
  const invite=rider+'connections/request'
  await call(invite,cycle,{connection_code:'ABC123'},422)
  for(let n=0;n<2;n++)assert.equal((await call(invite,cycle,{connection_code:'110002'})).connection.status,'pending')
  assert.equal((await call(rider+'connections',cycle)).connections.length,2)
  const info={shop:'fashion',store:'Practice',pickup:'Shop',area:'Area',destination:'Private',parcels:1,bulky:false}
  const create=async(ref,x,k=key)=>(await call('/v1/deliveries/'+ref,k,x,200,'PUT')).delivery
  const small=await create('small',info),large=await create('large',{...info,bulky:true})
  await create('small',info,other)
  await create('pending-pair',{...info,shop:'general'})
  const list=async token=>(await call(rider+'orders/available',token)).orders
  assert.deepEqual((await list(cycle)).map(x=>x.id),[small.id])
  assert.equal((await list(bike)).length,2)
  assert.equal((await list(van)).length,3)
  const path=rider+'orders/'+large.id
  await call(path+'/claim',bike,{},409)
  await call(path+'/claim',van,{})
  await call(path+'/claim',van,{},409)
  await call(path,cycle,undefined,404)
  assert(!(await call(path,van)).order.destination)
  for(let i=0;i<5;i++)await call(path+'/picked-up',van,{pickup_pin:'000000'},422)
  await call(path+'/picked-up',van,{pickup_pin:'000000'},429)
  const ride=rider+'orders/'+small.id
  await call(ride+'/claim',cycle,{})
  const state=async()=>(await call('/v1/deliveries/small',key)).delivery
  const pickup_pin=(await state()).pickupCode
  await call(ride+'/picked-up',cycle,{pickup_pin})
  await call(ride+'/picked-up',cycle,{pickup_pin},409)
  await call(ride+'/delivering',cycle,{})
  const delivery_pin=(await state()).deliveryCode
  await call(ride+'/delivered',cycle,{delivery_pin})
  await call(ride+'/delivered',cycle,{delivery_pin},409)
  assert.equal((await state()).events.length,5)
  assert.equal((await call(rider+'orders/mine?scope=history',cycle)).orders.length,1)
  await call('/logout',cycle,{})
  await call(rider+'profile',cycle,undefined,401)
  console.log('PASS approval, pairing, scoped offers, van restriction, PIN lockout, e-bike delivery, replay and sign-out')
 }finally{await close()}
}
verify().catch(e=>{console.error(e);process.exitCode=1})
