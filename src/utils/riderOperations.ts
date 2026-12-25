export function readRiderMoney(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const n=Number(value);
  return Number.isFinite(n)&&n>=0&&n<=10000000?Math.round(n*100)/100:null;
}
export const feeLabel=(value:unknown)=>{const n=readRiderMoney(value);return n===null?'Unavailable':`R${n.toFixed(2)}`;};
export function readRiderRouteQuote(value:unknown,now:number):{distance:string;duration:string}|null {
  if(!value||typeof value!=='object')return null;
  const r=value as Record<string,unknown>;
  if(r.source!=='server_route'||typeof r.distance_meters!=='number'||typeof r.duration_seconds!=='number'||typeof r.expires_at!=='string')return null;
  const expires=Date.parse(r.expires_at);
  if(!Number.isFinite(expires)||expires<=now||expires>now+24*3600000||!Number.isFinite(r.distance_meters)||r.distance_meters<0||r.distance_meters>500000||!Number.isFinite(r.duration_seconds)||r.duration_seconds<=0||r.duration_seconds>86400)return null;
  return {distance:`${(r.distance_meters/1000).toFixed(1)} km`,duration:`${Math.ceil(r.duration_seconds/60)} min`};
}
export type RiderLedgerRow={id:string;shop_id?:string;restaurant_name?:string;delivery_status:string;delivery_fee?:unknown;updated_at?:string};
export function riderFeeSummary(rows:readonly RiderLedgerRow[]){
 let completed=0,cents=0,missingFees=0;
 for(const row of rows){if(row.delivery_status!=='delivered')continue;completed++;const fee=readRiderMoney(row.delivery_fee);if(fee===null)missingFees++;else cents+=Math.round(fee*100);}
 return {completed,knownFees:cents/100,missingFees};
}
const csvCell=(value:unknown)=>{let s=String(value??'');if(/^\s*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
export function riderFeeCsv(rows:readonly RiderLedgerRow[]):string{
 const header='Date,Order reference,Merchant,Recorded delivery fee,Delivery status';
 return [header,...rows.filter(row=>row.delivery_status==='delivered').map(row=>[row.updated_at?.slice(0,10)??'',row.id.slice(-8).toUpperCase(),row.restaurant_name||'Merchant not supplied',readRiderMoney(row.delivery_fee)?.toFixed(2)??'',row.delivery_status].map(csvCell).join(','))].join('\n');
}
export function mustClearRiderReads(code:unknown):boolean {
 return ['UNAUTHENTICATED','UNAUTHORIZED','SESSION_CHANGED','FORBIDDEN','RIDER_NOT_APPROVED','RIDER_IDENTITY_MAPPING_REQUIRED'].includes(String(code??''));
}
export function merchantNameForOrder(order:{shop_id:unknown;restaurant_name?:unknown},connections:readonly {status?:string;shop?:{id:unknown;name?:unknown}}[]):string{
 const direct=typeof order.restaurant_name==='string'&&order.restaurant_name.trim()&&order.restaurant_name!=='Local Merchant'?order.restaurant_name.trim():'';
 const shop=connections.find(c=>c.status==='approved'&&String(c.shop?.id)===String(order.shop_id))?.shop;
 return direct||(typeof shop?.name==='string'&&shop.name.trim()?shop.name.trim():'Merchant name unavailable');
}
export const riderOrderReference=(id:string)=>'#'+id.slice(-4).toUpperCase();

export function ledgerOrderForView(order:Record<string,unknown>){return Object.fromEntries(['id','shop_id','restaurant_name','delivery_fee','delivery_status','created_at','updated_at'].filter(key=>key in order).map(key=>[key,order[key]]));}
