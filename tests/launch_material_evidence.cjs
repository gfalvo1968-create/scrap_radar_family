const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('board_case_report.js','utf8');
const context={window:{addEventListener(){}},document:{getElementById(){return null}}};
vm.createContext(context);
vm.runInContext(source.replace(/\}\)\(\);\s*$/, 'globalThis.test={materialEvidence,materialEvidenceHTML};})();'),context);
const t=context.test;
const marker=(number,detector_label,box={x:10,y:10,w:20,h:20})=>({number,detector_label,box,label:'<script>Silver gold</script>'});
const view=(i,items)=>({view_number:i,object_gate:{mode:'board'},board_blueprint:{available:true,image_url:'data:image/jpeg;base64,YQ==',frame_identity_gate:{block_analysis:false},coordinate_space:{kind:'source_image_pixels',width:640,height:420,preview_width:640,preview_height:420},component_index:items}});
const p={views:[view(1,[marker(1,'Gold finger / edge contact'),marker(2,'Solder joint'),marker(3,'Copper-wound magnetic candidate'),marker(4,'Gold finger / edge contact',{x:630,y:10,w:20,h:20}),marker(5,'Plated contact / keypad pad'),marker(5,'Plated contact / keypad pad')]),view(2,[marker(1,'Plated contact / keypad pad')]),view(3,[marker(1,'Gold finger / edge contact')]),view(4,[marker(1,'Copper-wound magnetic candidate')]),view(5,[marker(1,'Gold finger / edge contact')]),view(6,[marker(1,'Copper-wound magnetic candidate')])],combined:{grade:'HIGH',pay_dirt_ready:true}};
p.views[2].board_blueprint.available=false;p.views[3].board_blueprint.frame_identity_gate.block_analysis=true;p.views[4].board_blueprint.image_url='https://example.invalid/map.jpg';p.views[5].view_number=5;
const before=JSON.stringify(p);
const rows=JSON.parse(JSON.stringify(t.materialEvidence(p)));
assert.deepEqual(rows.map(r=>r.metal),['Gold','Silver','Copper','Platinum','Palladium','Tantalum','Iridium']);
assert.deepEqual(rows[0].hits.map(x=>[x.photo,x.marker]),[[1,1],[2,1]]);
assert.deepEqual(rows[2].hits.map(x=>[x.photo,x.marker]),[[1,3]]);
for(const r of rows.filter(r=>!['Gold','Copper'].includes(r.metal)))assert.equal(r.hits.length,0);
const html=t.materialEvidenceHTML(p);
assert.match(html,/Photo 1 \/ marker 1/);assert.match(html,/Photo 2 \/ marker 1/);assert.match(html,/presence unknown/);
assert.equal((html.match(/Recoverable grams: unmeasured/g)||[]).length,7);
assert.doesNotMatch(html,/<script>|Photo [3456] \/ marker/);
assert.equal(JSON.stringify(p),before,'no report mutation');
for(const change of [{object_gate:{mode:'unknown'}},{view_number:2},{board_blueprint:{...p.views[0].board_blueprint,coordinate_space:{kind:'source_image_pixels',width:640,height:420,preview_width:640,preview_height:200}}}]){
  assert.ok(t.materialEvidence({views:[{...p.views[0],...change}]}).every(r=>!r.hits.length));
}
assert.ok(t.materialEvidence({combined:p.combined}).every(r=>!r.hits.length));
assert.match(source,/@media print\{\s*#boardCaseReport \.case-inspection-only\{display:none!important\}/);
console.log('PASS: seven material rows, photo-local candidate references, unknown composition, invalid maps rejected, report immutable, screen-only');
