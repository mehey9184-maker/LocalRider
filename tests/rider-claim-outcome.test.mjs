import test from 'node:test';
import assert from 'node:assert/strict';
import {riderClaimFailure} from '../src/utils/riderClaim.ts';
test('a structured taken response cannot be confused with a successful assignment or a network failure',()=>{
 assert.deepEqual(riderClaimFailure('DELIVERY_ALREADY_CLAIMED'),{kind:'taken',message:'This offer is no longer available. Check your active orders in case it was assigned to you earlier.'});
 for(const code of ['UNAVAILABLE','SESSION_CHANGED','DATABASE_UNAVAILABLE','CLAIM_FAILED',undefined])assert.equal(riderClaimFailure(code).kind,'refresh-required');
 assert.equal(riderClaimFailure('RIDER_OFFLINE').kind,'refresh-required');
});
