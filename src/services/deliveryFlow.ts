export type Row = Record<string, unknown>;
export type Action = "claim" | "picked-up" | "delivering" | "delivered";
export type Result<T> = {success:true;data:T} | {success:false;error:{code:string;message:string}};
const states = {claim:"rider_assigned","picked-up":"picked_up",delivering:"delivering",delivered:"delivered"};
const prior = {claim:"finding_rider","picked-up":"rider_assigned",delivering:"picked_up",delivered:"delivering"};
const active = ["rider_assigned","picked_up","delivering"];
const invalid = (code:string,message:string) => ({success:false as const,error:{code,message}});
const id = (v:unknown) => (typeof v==="string" && v.trim()!=="" && v.trim()===v) || Number.isSafeInteger(v);

export function deliveryRow(value:unknown, rider:string, scope:"available"|"active"|"history"|"one"):value is Row {
  if (!value || typeof value!=="object" || Array.isArray(value)) return false;
  const row=value as Row;
  if (!id(row.id) || !id(row.shop_id) || row.delivery_type!=="delivery" ||
      row.order_type==="collection" || row.status==="cancelled") return false;
  if(scope==="available") return row.rider_id==null && row.delivery_status==="finding_rider";
  if(!rider || !id(row.rider_id) || String(row.rider_id)!==rider) return false;
  if(row.delivery_status==="delivered") return scope!=="active";
  return scope!=="history" && typeof row.delivery_status==="string" && active.includes(row.delivery_status);
}

export function freshPosition(lat:number,lng:number,time:number,now=Date.now()){
  return Number.isFinite(lat) && Math.abs(lat)<=90 && Number.isFinite(lng) && Math.abs(lng)<=180 &&
    Number.isFinite(time) && time<=now && now-time<=60000;
}

export function canShare(order:Row,rider:string,shops:string[]){
  return deliveryRow(order,rider,"active") && shops.includes(String(order.shop_id)) &&
    (order.delivery_status==="picked_up" || order.delivery_status==="delivering");
}

type Options = {
  base:string;
  identity:()=>{uid:string;getIdToken:()=>Promise<string>}|null;
  online:()=>boolean;
  send:typeof fetch;
  timeout?:number;
};

export function createDeliveryFlow(options:Options){
  const pending=new Set<string>();
  const current=()=>options.identity()?.uid;
  async function request(path:string,uid:string,body?:Row):Promise<Result<Row>> {
    if(!options.base) return invalid("UNAVAILABLE","Rider service is not configured.");
    if(!options.online())return invalid("OFFLINE","Reconnect to check this delivery.");
    const controller=new AbortController();
    const changed=()=>invalid("SESSION_CHANGED","Rider session changed. Refresh deliveries.");
    const send=async():Promise<Result<Row>>=>{
      const user=options.identity();
      if(!uid || !user || user.uid!==uid)return changed();
      const token=await user.getIdToken();
      controller.signal.throwIfAborted();
      if(current()!==uid)return changed();
      const response=await options.send(options.base+"/api/v1/rider/orders/"+path,{
        method:body?"POST":"GET",cache:"no-store",signal:controller.signal,
        headers:{"Content-Type":"application/json",Authorization:"Bearer fb-"+token},
        body:body?JSON.stringify(body):undefined
      });
      if(current()!==uid)return changed();
      if(response.status===401||response.status===403)return invalid("DENIED","Delivery access could not be verified.");
      if(response.status>=500 || !response.headers.get("content-type")?.includes("application/json"))
        return invalid("UNAVAILABLE","Delivery service unavailable.");
      const data=await response.json();
      if(current()!==uid)return changed();
      if(!response.ok || data?.success!==true)
        return invalid(typeof data?.code==="string"?data.code:"REJECTED",
          typeof data?.error==="string"?data.error:"The service did not confirm this action.");
      return {success:true,data};
    };
    let timer:ReturnType<typeof setTimeout>;
    const stop=new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>{controller.abort();reject(Error("deadline"))},options.timeout??10000);
    });
    try{return await Promise.race([send(),stop])}
    catch{return invalid("UNAVAILABLE","Connection interrupted. Refresh deliveries.")}
    finally{clearTimeout(timer!)}
  }

  async function list(scope:"active"|"history"|"available",rider:string):Promise<Result<Row[]>>{
    const result=await request(scope==="available"?scope:"mine?scope="+scope,current()??"");
    if("error" in result)return result;
    const rows=result.data.orders;
    if(!Array.isArray(rows)||!rows.every(row=>deliveryRow(row,rider,scope))||
       new Set(rows.map(row=>String(row.id))).size!==rows.length)
      return invalid("INVALID_RESPONSE","Delivery list could not be verified.");
    return {success:true,data:rows.map(row=>({...row,order_type:"delivery",id:String(row.id),shop_id:String(row.shop_id)}))};
  }
  async function one(orderId:string,rider:string,uid=current()??""):Promise<Result<Row>>{
    const result=await request(encodeURIComponent(orderId),uid);
    if(!result.success)return result;
    const row=result.data.order;
    if(!deliveryRow(row,rider,"one")||String(row.id)!==orderId)
      return invalid("INVALID_RESPONSE","Assignment could not be verified.");
    return {success:true,data:row};
  }

  async function change(action:Action,orderId:string,rider:string,shop:string,from:string,pin?:string):Promise<Result<Row>>{
    const uid=current();
    if(!Object.hasOwn(prior,action)||!uid||!id(rider)||!id(orderId)||!id(shop)||from!==prior[action])
      return invalid("INVALID_STEP","Refresh the assignment before continuing.");
    if(action==="delivered"&&!pin?.trim())return invalid("PROOF_REQUIRED","Enter the customer PIN.");
    const key=JSON.stringify([uid,rider,orderId]);
    if(pending.has(key))return invalid("BUSY","Still checking this delivery.");
    pending.add(key);
    const matches=(row:unknown):row is Row=>deliveryRow(row,rider,"one")&&String(row.id)===orderId&&
      String(row.shop_id)===shop&&row.delivery_status===states[action];
    try{
      const result=await request(encodeURIComponent(orderId)+"/"+action,uid,
        action==="delivered"?{delivery_pin:pin!.trim()}:{});
      if(current()!==uid)return invalid("SESSION_CHANGED","Rider session changed.");
      if(result.success && matches(result.data.order))return {success:true,data:result.data.order};
      if("error" in result && result.error.code!=="UNAVAILABLE")return result;
      // A lost reply does not justify replaying a claim or a PIN.
      const check=await one(orderId,rider,uid);
      if(check.success && matches(check.data))return check;
      return invalid("UNCONFIRMED","Outcome unconfirmed. Refresh this delivery before trying again.");
    }finally{pending.delete(key)}
  }
  return {list,one,change};
}
