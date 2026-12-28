// In-memory deterministic transport, used exclusively by the preview entry.
import { signedIn } from './firebase-auth';
type Row=Record<string,unknown>;
let profile:Row|null=null;
let connection:Row|null=null;
let stage='finding_rider';
let assignedRider:string|null=null;
let nextClaimRaces=false;
let failNext=false;
let failConnectionRead=false;
let loseNextCommittedReply=false;
let writes=true;
const reads:Record<string,number>={};
const mutations:Record<string,number>={};
Object.defineProperty(window,'__riderFixtureMutationCounts',{get:()=>({...mutations})});
Object.defineProperty(window,'__riderFixtureReadCounts',{get:()=>({...reads})});
const now='2026-12-24T18:30:00Z';
const base={id:'demo-order-01',shop_id:'demo-shop',product_name:'Sample meal',total_price:60,delivery_fee:15,city:'Example town',status:'ready',delivery_type:'delivery',created_at:now,updated_at:now};
function order(){return {...base,delivery_status:stage,...(stage==='finding_rider'?{route_quote:{source:'server_route',distance_meters:2400,duration_seconds:1080,expires_at:new Date(Date.now()+600000).toISOString()}}:{rider_id:assignedRider,shop_lat:-26,shop_lng:28,lat:-26.0014,lng:28,restaurant_name:'Example kitchen',customer_name:'Example customer',address:'Example address',phone:'',notes:'Example instruction: check the drink.',items:[{name:'Sample meal',quantity:1,price:60}]})};}
export const status=()=>stage;
export function prepareDemo(verification:'pending'|'suspended'|'rejected'='pending'){stage='finding_rider';assignedRider=null;nextClaimRaces=false;loseNextCommittedReply=false;profile={id:'demo-rider',full_name:'Example rider',phone:'0700000000',vehicle_type:'Road',verification_status:verification,is_online:false,status:'offline'}; signedIn();}
export function approveDemo(){if(profile)profile={...profile,verification_status:'approved'};}
export function approveShop(){if(connection)connection={...connection,status:'approved'};}
export function revokeShop(){if(connection)connection={...connection,status:'rejected'};}
export function failShopReadOnce(){failConnectionRead=true;}
export function failOnce(){failNext=true;}
export function loseCommittedReplyOnce(){loseNextCommittedReply=true;}
function committedReply(){
  if(loseNextCommittedReply){loseNextCommittedReply=false;throw new Error('Demo response lost after commit');}
  return reply({success:true,order:order()});
}
export function setWrites(value:boolean){writes=value;}
export function raceNextClaim(){nextClaimRaces=true;}
export function restoreDemoOffer(){stage='finding_rider';assignedRider=null;nextClaimRaces=false;}
function reply(body:Row,code=200){return new Response(JSON.stringify(body),{status:code,headers:{'Content-Type':'application/json'}})}
const error=(code:string,message:string,status=409)=>reply({success:false,code,error:message},status);
export async function fixtureFetch(input: RequestInfo|URL,init?:RequestInit) {
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,window.location.href);
  if(url.origin!=='https://localrider.invalid') throw new Error('External request blocked by rehearsal');
  const path=url.pathname.replace(/^\/api\/v1\/rider/,'');
  const method=init?.method??'GET';
  if(method==='GET')reads[path]=(reads[path]??0)+1;else mutations[path]=(mutations[path]??0)+1;
  if(new Headers(init?.headers).get('Authorization')!=='Bearer fb-fixture-token')return error('UNAUTHENTICATED','Sign in first',401);
  if(failNext){failNext=false;return error('UNAVAILABLE','Demo network failure',503);}
  if(method!=='GET'&&!writes)return error('DELIVERY_WRITES_DISABLED','Delivery is not enabled. No change saved.',503);
  const data=init?.body?JSON.parse(String(init.body)):{};
  if(method==='POST'&&path.endsWith('/picked-up'))await new Promise(resolve=>setTimeout(resolve,800));
  if(path==='/profile'){
    if(method==='POST')profile={id:'demo-rider',full_name:data.full_name,phone:data.phone,vehicle_type:data.vehicle_type,verification_status:profile?.verification_status??'pending',is_online:profile?.is_online??false,status:profile?.status??'offline'};
    if(method==='POST'&&loseNextCommittedReply){loseNextCommittedReply=false;throw new Error('Demo profile response lost after commit');}
    return profile?reply({success:true,profile}):error('PROFILE_NOT_FOUND','Complete rider profile',404);
  }
  if(!profile)return error('PROFILE_NOT_FOUND','Complete rider profile',404);
  if(path==='/connections'){
    if(failConnectionRead){failConnectionRead=false;return error('UNAVAILABLE','Demo connection read failed',503);}
    return reply({success:true,connections:connection?[connection]:[]});
  }
  if(path==='/connections/request'&&method==='POST'){
    if(data.connection_code!=='001234')return error('INVALID_CONNECTION_CODE','Demo code is 001234',422);
    if(!connection||connection.status==='rejected')connection={id:'demo-connection',status:'pending',created_at:now,shop:{id:'demo-shop',name:'Example kitchen'}};
    return reply({success:true,connection});
  }
  if(path==='/availability'&&method==='PATCH'){
    if(data.is_online&&profile.verification_status!=='approved')return error('RIDER_NOT_APPROVED','Rider approval required',403);
    profile={...profile,is_online:data.is_online,status:data.is_online?'online':'offline'};
    return reply({success:true,profile});
  }
  if(path==='/orders/available')return reply({success:true,orders:profile.is_online&&connection?.status==='approved'&&stage==='finding_rider'?[order()]:[]});
  if(path==='/orders/mine')return reply({success:true,orders:assignedRider!=='demo-rider'?[]:url.searchParams.get('scope')==='history'?(stage==='delivered'?[order()]:[]):['rider_assigned','picked_up','delivering'].includes(stage)?[order()]:[]});
  if(path==='/orders/demo-order-01')return stage!=='finding_rider'&&assignedRider==='demo-rider'?reply({success:true,order:order()}):error('ORDER_NOT_FOUND','Not assigned',404);
  if(profile.verification_status!=='approved'||connection?.status!=='approved')return error('FORBIDDEN','Rider and shop approval required',403);
  const next:Record<string,[string,string]>={'claim':['finding_rider','rider_assigned'],'picked-up':['rider_assigned','picked_up'],'delivering':['picked_up','delivering'],'delivered':['delivering','delivered']};
  const action=path.split('/').at(-1)??'', transition=next[action];
  if(action==='claim'&&method==='POST'){
    await new Promise(resolve=>setTimeout(resolve,900));
    if(!profile.is_online)return error('RIDER_OFFLINE','Go online first');
    if(nextClaimRaces&&stage==='finding_rider'&&assignedRider===null){nextClaimRaces=false;assignedRider='demo-other-rider';stage='rider_assigned';}
    if(stage!=='finding_rider'||assignedRider!==null)return error('DELIVERY_ALREADY_CLAIMED','This offer is no longer available');
    assignedRider='demo-rider';stage='rider_assigned';return committedReply();
  }
  if(!transition||method!=='POST'||stage!==transition[0])return error('INVALID_ORDER_TRANSITION','Cannot skip this stage');
  if(assignedRider!=='demo-rider')return error('ORDER_NOT_FOUND','Not assigned',404);
  if(action==='delivered'&&data.delivery_pin!=='1234'&&data.delivery_pin!=='le_'+'a'.repeat(64))return error('INVALID_DELIVERY_CONFIRMATION','Incorrect demo PIN');
  stage=transition[1];return committedReply();
}
