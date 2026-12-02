const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','board_case_report.js'),'utf8');
const tray=fs.readFileSync(path.join(__dirname,'..','board_case_tray.js'),'utf8');
const start=source.indexOf('function photoViews('),end=source.indexOf('function style(',start);
assert.ok(start>=0&&end>start);
const sandbox={};vm.runInNewContext(source.slice(start,end),sandbox);
const p={views:Array.from({length:6},(_,i)=>({view_number:i+1,board_blueprint:i%2===0?{available:true,image_url:'/overlay/'+i,component_index:[{number:1}]}:{available:false}})),__localReportPhotos:Array.from({length:6},(_,i)=>'blob:local-'+i)};
const views=sandbox.photoViews(p);
assert.equal(views.length,6);
for(let i=0;i<6;i++){assert.equal(views[i].label,'Photo '+(i+1));assert.equal(views[i].rawUrl,'blob:local-'+i);assert.equal(!!views[i].blueprint.image_url,i%2===0);}
assert.equal(sandbox.photoViews({views:[]}).length,0);
assert.equal(sandbox.photoViews({views:[{}]})[0].rawUrl,'');
assert.match(tray,/if\(!blocked\)\{reportPhotoUrls=submittedFiles\.map/);
assert.match(tray,/URL\.revokeObjectURL/);
assert.match(source,/ev\.detail&&ev\.detail\.blocked/);
console.log('Six-view report mapping and guard wiring tests passed');
