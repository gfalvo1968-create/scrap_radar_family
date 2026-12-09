const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','board_case_tray.js'),'utf8');
const a=source.indexOf('function duplicatePreflightPairs('), b=source.indexOf('function verifiedPhotoCount(',a);
const c=source.indexOf('function pcbGate('), d=source.indexOf('function objectGateStopHTML(',c);
assert.ok(a>=0&&b>a&&c>=0&&d>c);
const s={upper:v=>String(v==null?'':v).trim().toUpperCase()};
vm.runInNewContext(source.slice(a,b)+source.slice(c,d),s);
const packet={status:'success',mode:'multi_photo_identity_blocked',credit_consumed:false,photo_count:3,views:[],
  combined:{status:'case_identity_failed',grade:'UNRESOLVED',same_board_verification:{status:'DUPLICATE_PHOTOS_IN_CASE',block_reconciliation:true}},
  photo_overlap_diagnostics:{status:'duplicate_uploads_detected',duplicate_photo_pairs:[[1,3]]}};
assert.equal(JSON.stringify(s.duplicatePreflightPairs(packet,3)),'[[1,3]]');
for(const mutate of [p=>p.credit_consumed=true,p=>p.views=[{}],p=>p.combined.grade='HIGH',p=>p.combined.same_board_verification.block_reconciliation=false,p=>p.photo_overlap_diagnostics.duplicate_photo_pairs=[[3,1]],p=>p.photo_overlap_diagnostics.duplicate_photo_pairs=[[1,4]],p=>p.photo_count=2]){
  const invalid=JSON.parse(JSON.stringify(packet));mutate(invalid);assert.equal(s.duplicatePreflightPairs(invalid,3),null);
}
const uncertain={status:'case_identity_failed',board_type:'Unknown object',same_board_verification:{status:'IDENTITY_UNCERTAIN',block_reconciliation:true}};
assert.equal(s.caseObjectBlock(uncertain,{views:[{object_gate:{mode:'board'}}]},true),false);
assert.equal(s.caseObjectBlock(uncertain,{views:[{object_gate:{mode:'unknown'}}]},true),true);
assert.equal(s.caseObjectBlock({...uncertain,same_board_verification:{status:'NON_BOARD_VIEW_REQUIRES_RETAKE'}},{views:[]},true),true);
assert.equal(s.caseObjectBlock(uncertain,{views:[]},false),true);
const runStart=source.indexOf('async function run(){'),runEnd=source.indexOf('function clearMissionState(){',runStart);
assert.ok(runStart>=0&&runEnd>runStart);
const elements={analyzeCaseBtn:{disabled:false},uploadStatus:{},predictionBox:{},economicsBox:{}};
const events=[];let cleared=0;
Object.assign(s,{caseMaterialBlueprints:new Map(),caseRunPending:false,caseCorrection:null,caseCorrectionCompleted:false,caseFiles:[{}, {}, {}],E:id=>elements[id]||null,
  window:{dispatchEvent:e=>events.push(e)},CustomEvent:function(name,opts){this.type=name;this.detail=opts&&opts.detail},
  FormData:class{append(){}},num:()=>null,API:'https://example.invalid',
  fetch:async()=>({ok:true,status:200,json:async()=>packet}),
  clearMissionState:()=>{cleared++},
  verifiedPhotoCount:()=>{throw Error('Duplicate path must not attempt analyzed-view validation')}});
vm.runInNewContext(source.slice(runStart,runEnd),s);
(async()=>{
 await s.run();
 assert.equal(cleared,1);
 assert.match(elements.uploadStatus.textContent,/daily analysis has not been used/);
 assert.match(elements.predictionBox.textContent,/Photo 1 and Photo 3/);
 assert.match(elements.economicsBox.textContent,/Withheld/);
 assert.equal(elements.analyzeCaseBtn.disabled,false);
 assert.equal(s.caseRunPending,false);
 assert.equal(s.caseFiles.length,3);
 assert.ok(events.some(e=>e.type==='boardSenseObjectGateBlocked'&&e.detail.reason==='duplicate_photos_preflight'));
 assert.ok(!events.some(e=>e.type==='boardSenseCaseReport'));
 console.log('Duplicate preflight and identity-only hold regression passed');
})().catch(e=>{console.error(e);process.exitCode=1});
