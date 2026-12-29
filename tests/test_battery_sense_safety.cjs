'use strict';
const assert = require('node:assert/strict');
const {webcrypto} = require('node:crypto');
if (!globalThis.crypto) globalThis.crypto = webcrypto;
const b = require('../battery_sense.js');
const base = {id:'R01',name:'Pack',count:1,mass:1,unit:'lb',chemistry:'Lithium-ion',
  documented:true,evidence:'Manufacturer label',date:'2026-12-29',condition:'No issue reported',
  application:'Portable',hazards:[]};
function add(changes) {
  const r=b.upsertLot([], {...base,...changes},null);
  assert.deepEqual(r.errors,[]); return r.lots;
}
function edit(lots, changes) {
  const r=b.upsertLot(lots,{...base,...changes},'R01');
  assert.deepEqual(r.errors,[]); return r.lots;
}
(async function() {
  for (const condition of ['Hot','Swollen','Leaking','Damaged','Smoke / fire / rapid heating']) {
    let lots=add({condition});
    const initial=b.safety(lots[0]);
    lots=edit(lots,{condition:'No issue reported'});
    assert.equal(b.safety(lots[0]),initial);
    assert.equal(b.quoteState({...lots[0],quote:{rate:100,date:'2026-12-29'}}),'Safety hold');
    assert.equal(lots[0].hold.events[0].condition,condition);
  }
  for (const hazard of b.hazardNames) {
    let lots=add({hazards:[hazard]});
    const initial=b.safety(lots[0]); assert.notEqual(initial,'Routine review');
    lots=edit(lots,{hazards:[]}); assert.equal(b.safety(lots[0]),initial);
  }
  for (const application of ['Unknown','Embedded','Industrial','EV / ESS high voltage','Other'])
    assert.equal(b.safety(add({application})[0]),'Review');
  for (const chemistry of ['Primary lithium','NiCd','Zinc-carbon','Other documented','Mixed'])
    assert.equal(b.safety(add({chemistry})[0]),'Review');
  for (const change of [{mass:Number.MAX_VALUE,unit:'kg'},{count:Number.MAX_SAFE_INTEGER},
    {mass:null,unit:'invalid'},{mass:1000001},{mass:Infinity}])
    assert.ok(b.upsertLot([],{...base,...change},null).errors.length);
  assert.equal(b.pounds(Number.MAX_VALUE,'kg'),null);
  let lots=Array.from({length:1000},(_,i)=>({...base,id:'X'+i,count:1000000,mass:1000000}));
  assert.ok(b.upsertLot(lots,{...base,id:'EXTRA'},null).errors.length);
  const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);
  const verify=b.createReviewVerifier({test:jwk});
  const held=edit(add({condition:'Swollen'}),{})[0];
  const record={version:1,keyId:'test',lotId:held.id,revision:held.revision,
    snapshot:b.reviewSnapshot(held),reviewer:'Synthetic reviewer',qualification:'Synthetic credential',
    reviewedAt:new Date().toISOString(),reason:'Synthetic qualified disposition',
    evidence:'Synthetic review reference',disposition:'clear'};
  const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(b.reviewPayload(record)));
  record.signature=Buffer.from(sig).toString('base64');
  await assert.rejects(b.verifyQualifiedReview(held,record),/authority/);
  await assert.rejects(verify(held,{...record,reason:'Altered'}),/signature/);
  await assert.rejects(verify(held,{...record,revision:0}),/match/);
  await assert.rejects(verify({...held,condition:'Swollen'},record),/active conditions/);
  const cleared=await verify(held,record);
  assert.equal(b.safety(cleared),'Routine review');
  assert.equal(cleared.reviews.length,1);
  await assert.rejects(verify(cleared,record),/match/);
  const early = {...base,date:'2024-01-01',condition:'Swollen'};
  const initial = b.upsertLot([],early,null).lots;
  const dated = b.upsertLot(initial,{...early,condition:'No issue reported'},'R01').lots[0];
  async function signedAt(reviewedAt) {
    const r = {...record,lotId:dated.id,revision:dated.revision,snapshot:b.reviewSnapshot(dated),reviewedAt};
    const bytes = await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(b.reviewPayload(r)));
    return {...r,signature:Buffer.from(bytes).toString('base64')};
  }
  for (const invalid of ['2024-02-30T12:00:00Z','2023-02-29T12:00:00Z',
    '2024-04-31T12:00:00Z','2024-13-01T12:00:00Z','2024-02-29T24:00:00Z']) {
    const signed = await signedAt(invalid);
    await assert.rejects(verify(dated,signed),/dated qualified-review evidence/);
  }
  assert.equal(b.safety(await verify(dated,await signedAt('2024-02-29T12:00:00Z'))),'Routine review');
  assert.equal(b.safety(await verify(dated,await signedAt('2024-02-29T12:00:00.123Z'))),'Routine review');
  console.log('Battery Sense sticky holds, signed review and numeric regression tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
