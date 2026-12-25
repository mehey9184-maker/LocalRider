import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const entry=readFileSync(new URL('../src/components/RiderEntry.tsx',import.meta.url),'utf8');
const getRules=async()=>import('../src/utils/riderEntryValidation.ts');
test('name validation matches trimmed server length and preserves punctuation and languages',async()=>{
 const {validateRiderName}=await getRules();
 for(const name of ['', ' ', 'X', 'a'.repeat(101)])assert.ok(validateRiderName(name), name);
 for(const name of [' Jo ', 'Lebo Ndlovu', 'N’kosi Mkhize', '张 三', 'a'.repeat(100)])assert.equal(validateRiderName(name),'',name);
});
test('phone accepts formatted SA local and explicit +27, preserving the intended number',async()=>{
 const {validateRiderPhone, normalizeRiderPhone}=await getRules();
 for(const [input,expected] of [['082 123 4567','0821234567'],['+27 (82) 123-4567','+27821234567'],['(011) 123-4567','0111234567']]){
  assert.equal(validateRiderPhone(input),'');assert.equal(normalizeRiderPhone(input),expected);
 }
});
test('foreign international phone requires an explicit +country code and remains unchanged in meaning',async()=>{
 const {validateRiderPhone,normalizeRiderPhone}=await getRules();
 assert.equal(validateRiderPhone('+44 20 7946 0958'),'');
 assert.equal(normalizeRiderPhone('+44 20 7946 0958'),'+442079460958');
 for(const input of ['442079460958','27821234567','00442079460958','+44 20 xyz','+27 082 123 4567','+27 82','012 345 67','+1234567890123456','+278212345678',' +27+821234567 ', '082123456789123']){
  assert.ok(validateRiderPhone(input),input);assert.equal(normalizeRiderPhone(input),null,input);
 }
});
test('credentials reject blank email/password and incorrect form, without trimming password or blocking login by signup min',async()=>{
 const {validateRiderEmail,validateRiderPassword}=await getRules();
 for(const input of ['', 'abc', 'name@', '@example.com', 'bad email@example.invalid'])assert.ok(validateRiderEmail(input));
 assert.equal(validateRiderEmail(' rider@example.invalid '),'');
 assert.ok(validateRiderPassword('',false));assert.equal(validateRiderPassword('123',false),'');
 assert.ok(validateRiderPassword('123',true));assert.equal(validateRiderPassword('abc 12',true),'');
});
test('field errors are linked persistently, semantically styled, and submission focuses first invalid control',()=>{
 assert.match(entry,/noValidate/);assert.match(entry,/aria-invalid=/);assert.match(entry,/aria-describedby=/);
 for(const id of ['rider-email-error','rider-password-error','rider-full-name-error','rider-phone-error'])assert.match(entry,new RegExp(id));
 assert.match(entry,/border-rider-negative/);assert.match(entry,/focusFirstInvalid/);
 assert.match(entry,/normalizeRiderPhone\(phone\)/);
});
