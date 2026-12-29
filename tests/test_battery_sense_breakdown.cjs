'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const b = require('../battery_sense.js');
const groups = b.breakdown(b.fixture);
assert.equal(groups.length,4);
assert.equal(groups.reduce((n,g)=>n+g.items,0),16);
assert.equal(groups.reduce((n,g)=>n+g.lots,0),6);
assert.equal(groups.find(g=>g.chemistry==='Unknown').missingMass,1);
assert.ok(Math.abs(groups.reduce((n,g)=>n+g.knownLb,0)-b.totals(b.fixture).knownLb)<1e-9);
assert.deepEqual(b.breakdown([]),[]);
const html = fs.readFileSync(require.resolve('../battery_sense.html'),'utf8');
for (const id of ['overview','chemistrySummary','breakdown','inventory','safetyReview','queue','metrics','rows']) {
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,'Expected one '+id);
}
console.log('Battery Sense breakdown and section checks passed');
