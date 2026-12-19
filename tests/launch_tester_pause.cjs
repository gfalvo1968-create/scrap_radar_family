/* Actual tray code, mocked transport; no real allowance or photos used. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync('board_case_tray.js','utf8');
const BASE='https://boardsensestaging-staging.up.railway.app';
const elements={};
for(const id of ['caseTray','uploadStatus','sameBoardConfirmation','analyzeCaseBtn','predictionBox','componentBreakdownBox','caseCheckAllowanceBtn','caseRecoverReportBtn','blueprintBox','caseItemKind'])elements[id]={textContent:'',innerHTML:'',checked:false,hidden:false,disabled:false,style:{},closest(){return null},querySelectorAll(){return []}};
elements.caseItemKind.value='auto';
const photos=Array.from({length:6},(_,i)=>({name:'photo'+(i+1)+'.jpg',size:123}));
const original={status:'success',mode:'same_board_multi_photo',photo_count:6,views:photos.map((_,i)=>({view_number:i+1,board:'Photo '+(i+1)})),combined:{board_type:'General PCB',grade:'MEDIUM',same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}},allowance_consumed:true};
const response=(status,p)=>({status,ok:status>=200&&status<300,json:async()=>p});
const context={API:BASE,document:{readyState:'loading',addEventListener(){},getElementById:id=>elements[id]||null},window:{__boardSenseProtectedRecoveryStaging:true,crypto:webcrypto,dispatchEvent(e){events.push(e)}},CustomEvent:function(type,init){this.type=type;this.detail=init&&init.detail},localStorage:{removeItem(){},setItem(){throw Error('Do not persist receipt')}},FormData:class{constructor(){this.fields=[]}append(k,v){this.fields.push([k,v])}},fetch:async(url,o)=>{
  calls.push({url,o});
  return response(200,payload);
}};
vm.createContext(context);
vm.runInContext(source.replace(/\}\)\(\);\s*$/, 'globalThis.test={run,reset,recoverCaseReport,checkCaseAllowance,setFiles:f=>{caseFiles=f.slice()},pending:()=>pendingCaseId,receipt:()=>protectedReceipt,files:()=>caseFiles.slice()};})();'),context);
const t=context.test, calls=[], events=[], sent=[];
const pause={status:'success',mode:'multi_photo_identity_blocked',photo_count:6,
 views:photos.map((f,i)=>({view_number:i+1,board:f.name})),
 free_usage:{allowed:true,reason:'authorized_tester_bypass',limit:-1,remaining:-1},
 combined:{status:'case_identity_failed',same_board_verification:{status:'IDENTITY_UNCERTAIN',block_reconciliation:true}}};
let payload=pause;
(async()=>{
 t.setFiles(photos);
 await t.run();
 assert.match(elements.uploadStatus.textContent,/Tester case paused/);
 assert.equal(t.receipt(),null);
 assert.equal(elements.caseRecoverReportBtn.hidden,true);
 assert.ok(!events.some(e=>e.type==='boardSenseCaseReport'));
 await t.run();
 assert.equal(calls.length,1);
 elements.sameBoardConfirmation.checked=true;
 payload={...original,views:pause.views,free_usage:pause.free_usage};
 delete payload.allowance_consumed;
 await t.run();
 assert.equal(calls.length,2);
 const opts=calls[1].o;
 assert.equal(opts.headers?.['x-board-sense-recovery-receipt'],undefined);
 assert.equal(opts.redirect,'error');
 assert.ok(opts.body.fields.some(([k,v])=>k==='operator_same_board_confirmation'&&v==='true'));
 assert.ok(!opts.body.fields.some(([k])=>k==='case_id'));
 assert.ok(events.some(e=>e.type==='boardSenseCaseReport'));
 t.reset();t.setFiles(photos);
 payload={...pause,combined:{same_board_verification:{status:'MULTIPLE_BOARDS_SUSPECTED',block_reconciliation:true}}};
 await t.run();elements.sameBoardConfirmation.checked=true;await t.run();
 assert.equal(calls.length,3);
 for(const bad of [{free_usage:null},{views:pause.views.slice(1)},{allowance_consumed:true},{case_id:'unexpected'}]){
   t.reset();t.setFiles(photos);payload={...pause,...bad};await t.run();
   assert.doesNotMatch(elements.uploadStatus.textContent,/Tester case paused/);
   assert.match(elements.uploadStatus.textContent,/could not verify the pause details/);
   assert.ok(t.receipt());
 }
 t.reset();t.setFiles(photos);payload=pause;await t.run();
 t.setFiles(photos.map(f=>({...f})));elements.sameBoardConfirmation.checked=true;
 const n=calls.length;await t.run();assert.equal(calls.length,n);
 t.reset();t.setFiles(photos);
 payload={...pause,views:pause.views.map((v,i)=>({...v,object_gate:{mode:[2,3].includes(i)?'board':'unknown'}})),combined:{same_board_verification:{status:'NON_BOARD_VIEW_REQUIRES_RETAKE',block_reconciliation:true}}};
 await t.run();assert.match(elements.uploadStatus.textContent,/1, 2, 5, 6/);
 assert.ok(!t.receipt());elements.sameBoardConfirmation.checked=true;await t.run();assert.equal(calls.length,n+1);
 console.log('PASS tester clarification, explicit retry, hard stop, malformed replies and changed files');
})().catch(e=>{console.error(e);process.exitCode=1});
