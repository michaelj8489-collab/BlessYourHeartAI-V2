import test from 'node:test';
import assert from 'node:assert/strict';
import {selectedMode,needLive,ticket,verifyTicket,errorResponse} from '../lib/security.js';
test('three low styles allowed; high styles fail closed without independently approved gates',()=>{
 const keys=['HIGH_TONES_ENABLED','HIGH_TONES_REVIEW_APPROVED','AGE_ASSURANCE_VERIFIED'];
 const original=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 try{
  for(const key of keys)process.env[key]='false';
  assert.equal(selectedMode('SUNDAY'),'SUNDAY');
  assert.equal(selectedMode('MONDAY'),'MONDAY');
  assert.equal(selectedMode('WEDNESDAY'),'WEDNESDAY');
  assert.equal(selectedMode('SATURDAY_NIGHT'),null);
  assert.equal(selectedMode('FRIDAY'),null);
  assert.equal(selectedMode('ROOT'),null);
 }finally{
  for(const key of keys){
   if(original[key]===undefined)delete process.env[key];
   else process.env[key]=original[key];
  }
 }
});
test('live model route denies with missing owner activation',()=>{
 const original=process.env.OWNER_LIVE_ENABLED;
 process.env.OWNER_LIVE_ENABLED='false';
 assert.throws(()=>needLive(),e=>e.status===503);
 if(original===undefined)delete process.env.OWNER_LIVE_ENABLED;else process.env.OWNER_LIVE_ENABLED=original;
});
test('voice HMAC ticket binds exact user and exact approved bytes',()=>{
 const original=process.env.SPEECH_SIGNING_SECRET;
 process.env.SPEECH_SIGNING_SECRET='unit-test-key-'+('a'.repeat(45));
 const signed=ticket('owner-123','A careful and honest fictional response.');
 assert.equal(verifyTicket(signed,'owner-123','A careful and honest fictional response.'),true);
 assert.equal(verifyTicket(signed,'owner-456','A careful and honest fictional response.'),false);
 assert.equal(verifyTicket(signed,'owner-123','Altered response.'),false);
 assert.equal(verifyTicket(signed+'x','owner-123','A careful and honest fictional response.'),false);
 if(original===undefined)delete process.env.SPEECH_SIGNING_SECRET;else process.env.SPEECH_SIGNING_SECRET=original;
});
test('missing speech key denies without a weak unsigned fallback',()=>{
 const old=process.env.SPEECH_SIGNING_SECRET;
 delete process.env.SPEECH_SIGNING_SECRET;
 assert.equal(ticket('a','b'),null);
 assert.equal(verifyTicket('a.b','a','b'),false);
 if(old!==undefined)process.env.SPEECH_SIGNING_SECRET=old;
});
test('unanticipated handler errors do not expose internal details',()=>{
 const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(s){this.body=JSON.parse(s);}};
 errorResponse(res,new Error('a simulated internal secret'));
 assert.equal(res.statusCode,500);
 assert.equal(res.body.error,'Request could not be completed');
});