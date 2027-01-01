'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {openStore} = require('../battery_review/store.cjs');
const B = require('../battery_sense.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'clearance-edits-'));
const store = openStore(path.join(dir,'inventory.sqlite'));
const owner = '11111111-1111-4111-8111-111111111111';
const reviewer = '22222222-2222-4222-8222-222222222222';
const input = {id:'CHECK',name:'Synthetic pack',count:1,mass:1,unit:'kg',
  chemistry:'Lithium-ion',documented:true,application:'Portable',condition:'Swollen',
  hazards:[],evidence:'Synthetic label',date:'2026-01-01'};
try {
  store.setGrant(owner,reviewer,'Synthetic qualification',['Review','Emergency'],'2099-01-01T00:00:00.000Z');
  store.intake(owner,owner,input,0);
  const normal = {...input,condition:'No issue reported'};
  store.intake(owner,owner,normal,1);
  let lot = store.clear(reviewer,owner,input.id,2,'Synthetic inspection','Reference');
  assert.equal(B.safety(lot),'Routine review');
  lot = store.intake(owner,owner,normal,3);
  assert.equal(B.safety(lot),'Routine review','Unchanged intake remains cleared');
  lot = store.intake(owner,owner,{...normal,name:'Different pack',count:500,mass:100},4);
  assert.equal(B.safety(lot),'Review','Material edits reopen the hold');
  assert.throws(()=>store.clear(reviewer,owner,input.id,4,'x','x'),e=>e.status===409);
  lot = store.clear(reviewer,owner,input.id,5,'New inspection','New reference');
  assert.equal(B.safety(lot),'Routine review');
  lot = store.intake(owner,owner,{...normal,condition:'Smoke / fire / rapid heating'},6);
  lot = store.intake(owner,owner,normal,7);
  lot = store.clear(reviewer,owner,input.id,8,'Emergency inspection','Reference');
  lot = store.intake(owner,owner,{...normal,evidence:'Changed evidence'},9);
  assert.equal(B.safety(lot),'Emergency','Reopened emergency retains its severity');
  assert.ok(store.verifyAudit().events > 0);
  console.log('Clearance material edit regression checks passed');
} finally {
  store.close();
  fs.rmSync(dir,{recursive:true,force:true});
}
