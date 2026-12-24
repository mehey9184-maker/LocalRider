import type {LocalRiderPosition} from './riderRuntimePolicy';

export const ARRIVAL_RADIUS_METERS=20;
const MAX_ARRIVAL_ACCURACY=20;
const MAX_ARRIVAL_FIX_AGE=30_000;
export type ArrivalTarget={latitude:unknown;longitude:unknown};
export type ArrivalAssessment={kind:'near'|'far'|'uncertain'|'no-fix'|'no-target';distanceMeters?:number};
const coordinate=(value:unknown,max:number):value is number=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=max;

/** A conservative local UI cue, never proof of attendance or handover. */
export function arrivalProximity(fix:LocalRiderPosition|null,target:ArrivalTarget|null,now:number):ArrivalAssessment{
 if(!target||!coordinate(target.latitude,90)||!coordinate(target.longitude,180))return {kind:'no-target'};
 if(!fix||fix.mocked||!coordinate(fix.latitude,90)||!coordinate(fix.longitude,180)||!Number.isFinite(fix.timestamp)||!Number.isFinite(now)||fix.timestamp>now+2000||now-fix.timestamp>MAX_ARRIVAL_FIX_AGE||!Number.isFinite(fix.accuracy)||fix.accuracy<0)return {kind:'no-fix'};
 if(fix.accuracy>MAX_ARRIVAL_ACCURACY)return {kind:'uncertain'};
 const rad=Math.PI/180,a=fix.latitude*rad,b=target.latitude*rad;
 const h=Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin((target.longitude-fix.longitude)*rad/2)**2;
 const distanceMeters=6371000*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
 if(distanceMeters+fix.accuracy<=ARRIVAL_RADIUS_METERS)return {kind:'near',distanceMeters};
 if(distanceMeters-fix.accuracy>ARRIVAL_RADIUS_METERS)return {kind:'far',distanceMeters};
 return {kind:'uncertain',distanceMeters};
}
export function protectedActionCooldownMs(start:number,confirmedAt:number){
 return Math.max(600,2000-Math.max(0,confirmedAt-start));
}
