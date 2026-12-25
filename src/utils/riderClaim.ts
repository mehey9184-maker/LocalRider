export type RiderClaimOutcome={kind:'claimed'}|{kind:'taken'|'refresh-required';message:string};
export function riderClaimFailure(code:unknown):Exclude<RiderClaimOutcome,{kind:'claimed'}>{
 if(code==='DELIVERY_ALREADY_CLAIMED'||code==='ORDER_ALREADY_CLAIMED')return {kind:'taken',message:'This offer is no longer available. Check your active orders in case it was assigned to you earlier.'};
 return {kind:'refresh-required',message:'Assignment was not confirmed. Refresh available and active orders before trying again.'};
}
