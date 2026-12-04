const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'board_case_tray.js'), 'utf8');
const start = source.indexOf('function objectGateStopHTML(');
const end = source.indexOf('function tray(){', start);
assert.ok(start >= 0 && end > start, 'Object gate report function must be available');
const sandbox = {
  safe: value => String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
};
vm.runInNewContext(source.slice(start, end), sandbox);
const report = sandbox.objectGateStopHTML(
  { board_type: 'Unknown object', grade: 'N/A', confidence: 35 },
  { views: [
    { view_number: 1, board: 'front.jpeg', object_gate: { mode: 'board', board_likelihood: 82 } },
    { view_number: 2, board: 'chassis.jpeg', object_gate: { mode: 'unknown', label: 'Unknown object', board_likelihood: 42 } },
    { view_number: 3, board: '<unsafe>.jpg', object_gate: { mode: 'component', label: 'Speaker', board_likelihood: 15 } },
  ] }
);
assert.match(report, /Photo 2: chassis\.jpeg/);
assert.match(report, /PCB evidence score 42/);
assert.match(report, /Photo 3: &lt;unsafe&gt;\.jpg/);
assert.doesNotMatch(report, /Photo 1: front\.jpeg/);
assert.doesNotMatch(report, /<unsafe>/);
assert.match(report, /Scrap Radar handoff were withheld/);
const angleReport = sandbox.objectGateStopHTML(
  { same_board_verification: {status:'NON_BOARD_VIEW_REQUIRES_RETAKE',unsupported_views:[{view:4},{view:5}]} },
  { views: [
    {view_number:3,board:'good.jpeg',object_gate:{mode:'board'}},
    {view_number:4,board:'angle.jpeg',object_gate:{mode:'unknown',board_likelihood:null},physical_fingerprint:{quality:'low'}},
    {view_number:5,board:'other-angle.jpeg',object_gate:{mode:'unknown'}},
  ]}
);
assert.match(angleReport,/Photo 4: angle\.jpeg/);
assert.match(angleReport,/Photo 5: other-angle\.jpeg/);
assert.match(angleReport,/Image quality needs review/);
assert.doesNotMatch(angleReport,/Photo 3: good\.jpeg/);
assert.doesNotMatch(angleReport,/PCB evidence score 0/);
assert.match(angleReport,/does not establish that the object is not a circuit board/);
assert.match(angleReport,/directly above/);
assert.match(angleReport,/keep the board in focus/);
assert.match(angleReport,/does not guarantee a free retry/);
console.log('Object gate per-view report and targeted retake guidance tests passed');
