// Offline checks for the print-only board report structure.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const report = fs.readFileSync(path.join(root, 'board_case_report.js'), 'utf8');
const wrapper = fs.readFileSync(path.join(root, 'board_sense_case.html'), 'utf8');

test('report script parses', () => {
  assert.doesNotThrow(() => new vm.Script(report));
});
test('print captions and photos share a figure', () => {
  assert.match(report, /createElement\('figure'\)/);
  assert.match(report, /figure\.appendChild\(caption\);figure\.appendChild\(photo\)/);
  assert.match(report, /card\.replaceChildren\(figure\)/);
});
test('print rules keep figures and notes together and allow long views to flow', () => {
  assert.match(report, /\.case-card,\.case-index-item,\.print-photo-figure\{break-inside:avoid/);
  assert.match(report, /@media print\{[^\n]*max-height:120mm/);
  assert.match(report, /@media print\{[^\n]*\.print-view\{[^\n]*break-inside:auto/);
});
test('wrapper refreshes the print script', () => {
  assert.match(wrapper, /board_case_report\.js\?v=11/);
  assert.match(wrapper, /board_sense\.html\?v=case40/);
});

