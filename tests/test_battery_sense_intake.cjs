'use strict';
const assert = require('node:assert/strict');
const b = require('../battery_sense.js');
const input = {id:'B001',name:'Laptop pack',count:2,mass:1,unit:'kg',chemistry:'Unknown',documented:false,condition:'No issue reported',application:'Portable',hazards:[],evidence:'',date:'2026-12-29'};
const first = b.upsertLot([],input,null);
assert.deepEqual(first.errors,[]);
assert.equal(first.lots[0].chemistry,'Unknown');
assert.equal(b.safety(first.lots[0]),'Review');
assert.ok(b.upsertLot(first.lots,input,null).errors.length);
const edited = b.upsertLot(first.lots,{...input,count:4},'B001');
assert.equal(edited.lots.length,1);
assert.equal(b.totals(edited.lots).items,4);
assert.ok(b.upsertLot([], {...input,chemistry:'Lithium-ion'},null).errors.length);
assert.ok(b.upsertLot([], {...input,count:0},null).errors.length);
assert.ok(b.upsertLot([], {...input,mass:-1},null).errors.length);
assert.ok(b.upsertLot([], {...input,date:'2026-02-30'},null).errors.length);
assert.ok(b.upsertLot([], {...input,id:'L01'},null).errors.length);
for (const condition of ['Unknown','Hot','Swollen','Leaking','Damaged','Smoke / fire / rapid heating']) {
  const result = b.upsertLot([], {...input,chemistry:'Lithium-ion',documented:true,evidence:'Label',condition},null);
  assert.deepEqual(result.errors,[]);
  assert.notEqual(b.safety(result.lots[0]),'Routine review');
  assert.equal(b.quoteState({...result.lots[0],quote:{rate:10,date:'2026-12-29'}}),'Safety hold');
}
assert.equal(b.safety({...input,condition:'Smoke / fire / rapid heating'}),'Emergency');
console.log('Battery Sense SCR-3/4 intake and safety checks passed');
