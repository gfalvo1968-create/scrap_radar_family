const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../board_case_tray.js','utf8');
const section=source.slice(source.indexOf('function safe('),source.indexOf('function num('))+
  source.slice(source.indexOf('function inspectionHint('),source.indexOf('function objectGateStopHTML('));
const ctx={window:{},API:'https://example.test'};
vm.runInNewContext('function upper(v){return String(v||"").toUpperCase()}\n'+section,ctx);
test('IC and connector suggestions point to actual numbered regions',()=>{
  const html=ctx.inspectionGuideHTML({component_index:[
    {number:2,label:'IC / Logic Package'},{number:5,label:'Board Edge Connector Zone'},
    {number:6,label:'Capacitor / Power Component'}]},'Photo 3');
  assert.match(html,/Photo 3 · marker 2/);assert.match(html,/marker 5/);
  assert.doesNotMatch(html,/marker 6/);assert.match(html,/cannot confirm gold|cannot verify gold/);
});
test('missing regions never invent a marker and labels are escaped',()=>{
  assert.match(ctx.inspectionGuideHTML({},'Photo 1'),/No supported numbered/);
  assert.match(ctx.inspectionGuideHTML({component_index:[{number:1,label:'IC / Logic Package'}]},'<script>'),/&lt;script&gt;/);
});
test('uncertain views stay independent and non-board views are excluded',()=>{
  const html=ctx.separateViewInspectionHTML({views:[
    {board_type:'Logic Board',grade:'MANUAL REVIEW',pay_dirt_ready:false,board_blueprint:{available:true,image_url:'/map.png',component_index:[{number:1,label:'IC / Logic Package'}]}},
    {board_type:'Unknown',object_gate:{confirmed_pcb:false}}]});
  assert.match(html,/no combined grade/);assert.match(html,/Pending review/);
  assert.match(html,/https:\/\/example.test\/map.png/);assert.doesNotMatch(html,/Photo 2 — separate view/);
});
test('external blueprint URLs are not embedded',()=>{
  const html=ctx.separateViewInspectionHTML({views:[{board_type:'Logic Board',board_blueprint:{available:true,image_url:'//other.test/a'}}]});
  assert.doesNotMatch(html,/other.test/);
});
