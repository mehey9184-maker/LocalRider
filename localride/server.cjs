'use strict'
const {randomUUID,randomInt,randomBytes}=require('node:crypto')
const fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const {isDeepStrictEqual}=require('node:util')
const {setup,access,approved}=require('./access.cjs')
const {pool}=require('./db.cjs')
const routes=['finding_rider','rider_assigned','picked_up','delivering','delivered']
const steps=['claim','picked-up','delivering','delivered']
const code=()=>String(randomInt(100000,1000000))
const safe=v=>typeof v==='string'&&v.trim()&&v.length<=130&&!/[\x00-\x1F]/.test(v)
const fail=(status,error='Check the latest trip.',code='CONFLICT')=>[status,{success:false,code,error}]
const ok=data=>[200,{success:true,...data}]
const canSee=(job,who)=>approved(who)&&who.online&&job.stage===0&&!job.paused&&!job.cancelled&&
  who.shops.includes(job.company+'/'+job.info.shop)&&(!job.info.bulky||who.vehicle==='Van')
function project(j){
  return {id:j.id,reference:j.reference,version:j.events.length,events:j.events,paused:j.paused,cancelled:j.cancelled,
    status:routes[j.stage],rider:j.name,vehicle:j.vehicle,
    pickupCode:!j.cancelled&&!j.paused&&j.stage===1?j.pickup:undefined,
    deliveryCode:j.stage===3?j.delivery:undefined}
}
function mission(j){
  return {id:j.id,reference:j.reference,company:j.company,shop_lat:-26.21,shop_lng:28.04,city:j.info.area,status:j.stage<=1?'ready':routes[j.stage],shop_id:j.company+'/'+j.info.shop,created_at:new Date(j.events[0].at),updated_at:new Date(j.events.at(-1).at),address:[2,3].includes(j.stage)?j.info.destination:j.info.area,restaurant_name:j.info.store,
    product_name:j.info.parcels+(j.info.parcels===1?' item':' items'),pickup:j.info.pickup,delivery_type:'delivery',delivery_status:routes[j.stage],
    rider_id:j.rider,paused:j.paused,area:j.info.area,vehicle:j.info.bulky?'Van':'Standard',
    destination:[2,3].includes(j.stage)?j.info.destination:undefined}
}
function event(j,type){
  j.events.push({type,at:Date.now()})
}
async function start({partners,port=4904,test=false,connections={}}){
  const schema=test?'ride_test_'+randomBytes(8).toString('hex'):'ride_practice'
  const db=pool(schema),sessions=new Map()
  await db.query('CREATE SCHEMA IF NOT EXISTS '+schema)
  await setup(db)
  await db.query(`CREATE TABLE IF NOT EXISTS deliveries(company text,reference text,id uuid UNIQUE,job jsonb,PRIMARY KEY(company,reference));
    CREATE UNIQUE INDEX IF NOT EXISTS one_active_trip ON deliveries((job->>'rider'))
      WHERE (job->>'stage')::int BETWEEN 1 AND 3 AND NOT (job->>'cancelled')::boolean`)
  async function transaction(fn){
    const cx=await db.connect()
    try{
      await cx.query('BEGIN')
      const result=await fn(cx)
      await cx.query('COMMIT')
      return result
    }catch(e){await cx.query('ROLLBACK');throw e}finally{cx.release()}
  }
  // Separate local provisioning. Partner calls cannot approve or pair riders.
  for(const [id,approved] of Object.entries(connections)){
    if(!Array.isArray(approved)||!approved.every(s=>/^[A-Za-z0-9_-]+\/[a-z0-9_-]{1,48}$/.test(s)))throw Error('Invalid connection')
    await db.query('UPDATE fleet SET shops=$2 WHERE id=$1',[id,approved])
  }
  const save=(cx,j)=>cx.query('UPDATE deliveries SET job=$1 WHERE id=$2',[j,j.id])
  async function partner(cx,company,ref,method,x){
    if(method==='PUT'){
      const fields=['shop','store','pickup','destination','area','parcels','bulky']
      if(!fields.slice(0,5).every(k=>safe(x[k]))||!/^[a-z0-9_-]{1,48}$/.test(x.shop)||typeof x.bulky!=='boolean'||
        !Number.isSafeInteger(x.parcels)||x.parcels<1||Object.keys(x).some(k=>!fields.includes(k)))return fail(422)
      const j={company,reference:ref,id:randomUUID(),info:x,stage:0,events:[],paused:false,cancelled:false,attempts:0}
      event(j,'requested')
      await cx.query('INSERT INTO deliveries VALUES($1,$2,$3,$4) ON CONFLICT(company,reference) DO NOTHING',[company,ref,j.id,j])
    }
    const j=(await cx.query('SELECT job FROM deliveries WHERE company=$1 AND reference=$2 FOR UPDATE',[company,ref])).rows[0]?.job
    if(!j)return fail(404)
    if(method==='PUT'&&!isDeepStrictEqual(j.info,x))return fail(409)
    if(method==='PATCH'){
      if(!['pause','resume','cancel'].includes(x.action)||j.stage>=2||j.cancelled&&x.action!=='cancel')return fail(409)
      const paused=x.action==='pause',cancelled=x.action==='cancel'
      if(j.paused!==paused||j.cancelled!==cancelled){
        if(x.version!==j.events.length)return fail(409)
        j.paused=paused;j.cancelled=cancelled
        if(cancelled)delete j.pickup
        event(j,x.action)
        await save(cx,j)
      }
    }
    return ok({delivery:project(j)})
  }
  async function rider(cx,id,url,method,x){
    const who=(await cx.query('SELECT * FROM fleet WHERE id=$1 FOR UPDATE',[id])).rows[0]
    if(!who)return fail(403)
    const active=(await cx.query("SELECT job FROM deliveries WHERE job->>'rider'=$1 AND (job->>'stage')::int BETWEEN 1 AND 3 AND job->>'cancelled'='false'",[id])).rows[0]
    const result=await access(cx,who,url,method,x,active,ok,fail)
    if(result)return result
    const prefix='/api/v1/rider/orders/'
    if(!url.startsWith(prefix))return fail(404)
    const route=url.slice(prefix.length)
    if(method==='GET'&&['available','mine?scope=active','mine?scope=history'].includes(route)){
      if(route==='mine?scope=active')return ok({orders:active?[mission(active.job)]:[]})
      const available=route==='available'
      if(available&&(active||!who.online))return ok({orders:[]})
      const rows=await cx.query("SELECT job FROM deliveries WHERE job->>'stage'=$1 AND job->>'cancelled'='false' ORDER BY (job->'events'->0->>'at')::bigint",[available?'0':'4'])
      return ok({orders:rows.rows.map(r=>r.job).filter(j=>available?canSee(j,who):j.rider===id).map(mission)})
    }
    const match=route.match(/^([a-f0-9-]{36})(?:\/(claim|picked-up|delivering|delivered))?$/)
    if(!match)return fail(404)
    const j=(await cx.query('SELECT job FROM deliveries WHERE id::text=$1 FOR UPDATE',[match[1]])).rows[0]?.job
    if(!j||j.cancelled)return fail(404)
    if(method==='GET')return j.rider===id?ok({order:mission(j)}):fail(404)
    if(method!=='POST'||!match[2]||j.paused)return fail(409)
    const index=steps.indexOf(match[2])
    if(j.stage!==index||(!index?active||!canSee(j,who):j.rider!==id))return fail(409)
    if(index===0){
      j.rider=id;j.name=who.name;j.vehicle=who.vehicle;j.pickup=code()
    }
    if(index===1||index===3){
      if(j.blocked>Date.now())return fail(429,'Wait a minute before trying another code.','DELIVERY_PIN_LOCKED')
      const expected=index===1?j.pickup:j.delivery
      if(!expected||expected!==(index===1?x.pickup_pin:x.delivery_pin)){
        if(++j.attempts>=5){j.blocked=Date.now()+60000;j.attempts=0}
        await save(cx,j)
        return fail(422,'Check the six digits and try again.','INVALID_DELIVERY_CONFIRMATION')
      }
      delete j.pickup;delete j.delivery;j.attempts=0
    }
    if(index===2)j.delivery=code()
    event(j,routes[++j.stage])
    await save(cx,j)
    return ok({order:mission(j)})
  }
  const assets=new Map([['/',{type:'text/html',body:fs.readFileSync(path.join(__dirname,'index.html'))}]])
  const root=path.join(__dirname,'build')
  for(const file of fs.readdirSync(root,{recursive:true})){
    const type={'.js':'text/javascript','.css':'text/css','.webp':'image/webp'}[path.extname(file)]
    if(type)assets.set('/'+file.split(path.sep).join('/'),{type,body:fs.readFileSync(path.join(root,file))})
  }
  const origin='http://127.0.0.1:'+port
  const server=http.createServer(async(req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(body))}
    try{
      const {method,url,headers}=req
      if(headers.host!=='127.0.0.1:'+port||headers.origin&&headers.origin!==origin)return send(...fail(403))
      if(method==='GET'&&assets.has(url)){
        res.writeHead(200,{'Content-Type':assets.get(url).type,'Permissions-Policy':'geolocation=(self), microphone=(), camera=()','Cache-Control':'no-store',
          'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'"})
        return res.end(assets.get(url).body)
      }
      const token=headers.authorization?.match(/^Bearer (.+)$/)?.[1]
      let raw='',x={}
      if(method!=='GET'){
        if(headers['content-type']!=='application/json')return send(...fail(415))
        for await(const chunk of req){raw+=chunk;if(raw.length>4096)return send(...fail(413))}
        try{x=JSON.parse(raw)}catch{return send(...fail(400))}
        if(!x||typeof x!=='object'||Array.isArray(x))return send(...fail(400))
      }
      const route=url.match(/^\/v1\/deliveries\/([a-zA-Z0-9_-]{1,80})$/)
      if(route){
        const company=partners.get(token)
        if(!company||headers.origin)return send(...fail(401))
        if(!['PUT','GET','PATCH'].includes(method))return send(...fail(405))
        return send(...await transaction(cx=>partner(cx,company,route[1],method,x)))
      }
      if(method==='POST'&&url==='/practice'&&headers.origin===origin&&['thabo','lerato','cycle','pending','rejected','suspended'].includes(x.id)){
        const key=randomUUID()
        sessions.set(key,{id:x.id,until:Date.now()+28800000})
        return send(...ok({token:key}))
      }
      const session=sessions.get(token?.replace(/^fb-/,''))
      if(!session||session.until<=Date.now())return send(...fail(401))
      if(url==='/logout'&&method==='POST'){sessions.delete(token.replace(/^fb-/,''));return send(...ok({}))}
      send(...await transaction(cx=>rider(cx,session.id,url,method,x)))
    }catch(e){console.error('LocalRide',e.code||e.name);send(...fail(503))}
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  return async()=>{server.close();if(test)await db.query('DROP SCHEMA '+schema+' CASCADE');await db.end()}
}
module.exports=start
if(require.main===module){
  const partners=new Map()
  for(const [name,key] of Object.entries(JSON.parse(process.env.RIDE_PARTNERS||'{}'))){
    if(!/^[a-zA-Z0-9_-]+$/.test(name)||typeof key!=='string'||key.length<32||partners.has(key))throw Error('Invalid partner configuration')
    partners.set(key,name)
  }
  if(!partners.size)throw Error('Configure local partner keys')
  start({partners,connections:JSON.parse(process.env.RIDE_CONNECTIONS||'{}')}).then(()=>console.log('LocalRide ready on 4904'))
}
