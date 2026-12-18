/* Original tray inspection uses synthetic files only; network access is forbidden. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('board_case_tray.js','utf8');
const nodes={caseTray:{innerHTML:'',querySelectorAll(){return []}},uploadStatus:{textContent:''},sameBoardConfirmation:{checked:false}};
const urls=new Map(),revoked=[];let serial=0,calls=0;
const ctx={document:{readyState:'loading',addEventListener(){},getElementById:id=>nodes[id]||null},
 window:{dispatchEvent(){}},CustomEvent:function(){},API:'https://boardsensestaging-staging.up.railway.app',
 URL:{createObjectURL(file){const value='blob:fixture-'+(++serial);urls.set(value,file);return value},revokeObjectURL(value){revoked.push(value);urls.delete(value)}},
 fetch(){calls++;throw Error('Unexpected network call')}};
vm.createContext(ctx);
vm.runInContext(source.replace(/\}\)\(\);\s*$/, 'globalThis.test={tray,casePreviewUrl,syncCasePreviewUrls,materialBlueprint,setCaseMaterialBlueprints,caseOriginalCropPlan,caseMarkerDetails,addFiles,setFiles:f=>{caseFiles=f.slice()},maps:()=>caseMaterialBlueprints,files:()=>caseFiles.slice(),uncertain:v=>{protectedUncertain=v}};})();'),ctx);
const t=ctx.test,f1={name:'same.jpg',size:20},f2={name:'same.jpg',size:20},f3={name:'other.jpg',size:20};
t.setFiles([f1,f2]);t.tray();
const u1=t.casePreviewUrl(f1),u2=t.casePreviewUrl(f2);
assert.notEqual(u1,u2);assert.equal(urls.get(u1),f1);assert.equal(urls.get(u2),f2);
assert.match(nodes.caseTray.innerHTML,/data-view="0"/);assert.match(nodes.caseTray.innerHTML,/data-view="1"/);
const bp={available:true,frame_identity_gate:{block_analysis:false},coordinate_space:{kind:'source_image_pixels',width:180,height:110,preview_width:180,preview_height:110},image_url:'data:image/jpeg;base64,AAAA',component_index:[{number:1,label:'IC candidate',detector_label:'IC-like package',box:{x:10,y:10,w:30,h:20}},{number:2,box:{x:175,y:10,w:30,h:20}}]};
const view={view_number:1,object_gate:{mode:'board'},board_blueprint:bp};
assert.equal(t.materialBlueprint(view),bp);
assert.equal(t.materialBlueprint({...view,object_gate:{mode:'unknown'}}),null);
assert.equal(t.materialBlueprint({...view,board_blueprint:{...bp,available:false}}),null);
assert.equal(t.materialBlueprint({...view,board_blueprint:{...bp,image_url:'https://example.invalid/image.jpg'}}),null);
t.setCaseMaterialBlueprints({views:[view,{...view,view_number:2,board_blueprint:{...bp,available:false}}]},[f1,f2]);
assert.equal(t.maps().get(f1),bp);assert.equal(t.maps().has(f2),false);
const markers=t.caseMarkerDetails(bp);assert.equal(markers.length,1);
assert.equal(t.caseOriginalCropPlan(bp,markers[0],110,180),null);
const crop=t.caseOriginalCropPlan(bp,markers[0],180,110);
assert.ok(crop.source[0]>=0&&crop.source[1]>=0&&crop.source[0]+crop.source[2]<=180&&crop.source[1]+crop.source[3]<=110);
t.uncertain(true);t.addFiles([f3]);assert.equal(t.files().length,2);
t.uncertain(false);t.setFiles([f2]);t.syncCasePreviewUrls();
assert.deepEqual(revoked,[u1]);assert.equal(t.maps().has(f1),false);assert.equal(urls.get(u2),f2);
assert.equal(calls,0);
console.log('PASS: exact File identity, different same-name previews, validated map/crop bounds, unsafe map rejection, pending receipt edit lock, URL cleanup, zero network calls');
