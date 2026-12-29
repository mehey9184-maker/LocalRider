'use strict'
const shops=['fashion','general','electronics','furniture','hardware'].map(x=>'LocalMarket/'+x)
const approved=who=>who.verification==='approved'
async function setup(db){
  await db.query(`CREATE TABLE IF NOT EXISTS fleet(
    id text PRIMARY KEY,name text,vehicle text,verification text NOT NULL,
    online boolean DEFAULT false,shops text[],phone text DEFAULT '0000000000',created timestamptz DEFAULT now());
    CREATE TABLE IF NOT EXISTS requests(rider text REFERENCES fleet(id),shop text,created timestamptz DEFAULT now(),PRIMARY KEY(rider,shop))`)
  for(const [id,name,vehicle,status] of [
    ['thabo','Thabo','Motor','approved'],['lerato','Lerato','Van','approved'],['cycle','Neo','E-Bike','approved'],
    ...['pending','rejected','suspended'].map(status=>[status,'Practice rider','Motor',status])
  ])await db.query('INSERT INTO fleet(id,name,vehicle,verification,shops) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING',
    [id,name,vehicle,status,id==='cycle'?shops.slice(0,1):shops])
}
async function access(cx,who,url,method,x,active,ok,fail){
  const id=who.id
  const profile=()=>ok({profile:{id,full_name:who.name,phone:who.phone,vehicle_type:who.vehicle,
    verification_status:who.verification,is_online:who.online,status:who.online?'online':'offline'}})
  if(url==='/profile'&&method==='GET')return ok({id,name:who.name})
  if(url==='/api/v1/rider/profile'){
    if(method==='GET')return profile()
    if(method!=='POST'||active||who.online||Object.keys(x).some(k=>!['full_name','phone','vehicle_type'].includes(k))||
       typeof x.full_name!=='string'||!x.full_name.trim()||x.full_name.length>80||typeof x.phone!=='string'||!/^\+?\d{9,15}$/.test(x.phone)||
       x.vehicle_type!==who.vehicle)return fail(422,'Use the verified vehicle and valid practice details.')
    who.name=x.full_name.trim();who.phone=x.phone
    await cx.query('UPDATE fleet SET name=$2,phone=$3 WHERE id=$1',[id,who.name,who.phone])
    return profile()
  }
  if(url==='/api/v1/rider/availability'&&method==='PATCH'){
    if(typeof x.is_online!=='boolean'||x.is_online&&!approved(who))return fail(403)
    who.online=x.is_online
    await cx.query('UPDATE fleet SET online=$2 WHERE id=$1',[id,who.online])
    return profile()
  }
  if(!approved(who))return fail(403,'Approval required','FORBIDDEN')
  const link=(shop,status,created)=>({id:id+'/'+shop,status,created_at:created,shop:{id:shop,name:shop.replace('/',' · ')}})
  if(url==='/api/v1/rider/connections'&&method==='GET'){
    const pending=await cx.query('SELECT * FROM requests WHERE rider=$1',[id])
    return ok({connections:[...who.shops.map(s=>link(s,'approved',who.created)),
      ...pending.rows.filter(r=>!who.shops.includes(r.shop)).map(r=>link(r.shop,'pending',r.created))]})
  }
  if(url==='/api/v1/rider/connections/request'&&method==='POST'){
    const shop=shops[['110001','110002','110003','110004','110005'].findIndex(code=>code===x.connection_code)]
    if(!shop||who.shops.includes(shop))return fail(422,'Check the invitation code or existing connections.')
    const {rows}=await cx.query('INSERT INTO requests(rider,shop) VALUES($1,$2) ON CONFLICT(rider,shop) DO UPDATE SET shop=EXCLUDED.shop RETURNING created',[id,shop])
    return ok({connection:link(shop,'pending',rows[0].created)})
  }
}
module.exports={setup,access,approved}
