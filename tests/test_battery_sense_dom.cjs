'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const b = require('../battery_sense.js');
const html = fs.readFileSync(require.resolve('../battery_sense.html'),'utf8');
// Minimal DOM harness exercises event wiring. It does not replace a browser test.
class Element {
  constructor(tag) { this.tag=tag; this.children=[]; this.listeners={}; this.attrs={}; this.value=''; this.textContent=''; this.hidden=false; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children=children; }
  setAttribute(k,v) { this.attrs[k]=v; }
  addEventListener(k,fn) { this.listeners[k]=fn; }
  fire(k) { if (!this.listeners[k]) throw Error('Missing handler '+k); this.listeners[k]({preventDefault(){}}); }
  scrollIntoView() {}
}
const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]);
const elements = Object.fromEntries(ids.map(id=>[id,new Element(id)]));
const doc = {getElementById(id) { assert.ok(elements[id], 'Missing '+id); return elements[id]; },createElement(tag){return new Element(tag);}};
if (elements.intakeForm) {
  const fields = ['id','name','count','mass','unit','chemistry','condition','evidence','date','documented','application',...Array.from({length:10},(_,i)=>'hazard'+i)];
  elements.intakeForm.elements = Object.fromEntries(fields.map(k=>[k,{value:'',checked:false}]));
  elements.intakeForm.reset = function() { fields.forEach(k=>{this.elements[k].value='';this.elements[k].checked=false;}); };
}
b.mount(doc);
assert.equal(elements.rows.children.length,0);
elements.sample.fire('click');
assert.equal(elements.rows.children.length,6);
assert.equal(elements.breakdown.children.length,4);
assert.equal(elements.queue.children.length,3);
elements.chemistry.value='Unknown'; elements.chemistry.fire('change');
assert.equal(elements.rows.children.length,2);
elements.reset.fire('click');
assert.equal(elements.rows.children.length,6);
if (elements.intakeForm) {
  const f=elements.intakeForm.elements;
  Object.assign(f.id,{value:'TEST01'}); f.name.value='Generic pack'; f.count.value='2';
  f.application.value='Portable'; f.mass.value='1'; f.unit.value='lb'; f.chemistry.value='Unknown'; f.condition.value='Swollen'; f.date.value='2026-12-29';
  elements.intakeForm.fire('submit');
  assert.equal(elements.rows.children.length,7);
  assert.equal(elements.queue.children.length,4);
  const edit=elements.rows.children[6].children[0].children[1];
  edit.fire('click'); f.count.value='4'; elements.intakeForm.fire('submit');
  assert.equal(elements.rows.children.length,7);
  elements.blank.fire('click');
  assert.equal(elements.rows.children.length,1);
}
console.log('Battery Sense DOM event harness passed');
