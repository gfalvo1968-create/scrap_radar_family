/* Actual tray code, mocked transport; no real allowance or photos used. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync('board_case_tray.js','utf8');
const BASE='https://boardsensestaging-staging.up.railway.app';
const elements={};
for(const id of ['caseTray','uploadStatus','sameBoardConfirmation','analyzeCaseBtn','predictionBox','componentBreakdownBox','caseCheckAllowanceBtn','caseRecoverReportBtn','blueprintBox','caseItemKind'])elements[id]={textContent:'',innerHTML:'',checked:false,hidden:false,disabled:false,style:{},closest(){return null},querySelectorAll(){return []}};
elements.caseItemKind.value='auto';
const photos=Array.from({length:6},(_,i)=>({name:'photo'+(i+1)+'.jpg',size:123}));
const pauseId='12345678-1234-1234-1234-123456789abc';
const paused={status:'success',mode:'multi_photo_identity_blocked',photo_count:6,views:[],combined:{same_board_verification:{status:'IDENTITY_UNCERTAIN',block_reconciliation:true}},case_id:pauseId,allowance_consumed:false};
const original={status:'success',mode:'same_board_multi_photo',photo_count:6,views:photos.map((_,i)=>({view_number:i+1,board:'Photo '+(i+1)})),combined:{board_type:'General PCB',grade:'MEDIUM',same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}},allowance_consumed:true};
let mode='pause',calls=[],events=[],used=0,receipt,release;
const response=(status,p)=>({status,ok:status>=200&&status<300,json:async()=>p});
const context={API:BASE,document:{readyState:'loading',addEventListener(){},getElementById:id=>elements[id]||null},window:{__boardSenseProtectedRecoveryStaging:true,crypto:webcrypto,dispatchEvent(e){events.push(e)}},CustomEvent:function(type,init){this.type=type;this.detail=init&&init.detail},localStorage:{removeItem(){},setItem(){throw Error('Do not persist receipt')}},FormData:class{constructor(){this.fields=[]}append(k,v){this.fields.push([k,v])}},fetch:async(url,o)=>{
  calls.push({url,o});if(url.endsWith('/free-usage'))return response(200,{free_usage:{used_today:used,limit:1,remaining:1-used}});
  if(url.endsWith('/analyze-case')){
    const r=o.headers?.['x-board-sense-recovery-receipt'];
    assert.match(r,/^[0-9a-f]{64}$/);
    assert.equal(o.redirect,'error');assert.equal(o.referrerPolicy,'no-referrer');
    if(mode==='pause'){receipt=r;return response(200,paused)}
    assert.equal(r,receipt);assert.equal(o.body.fields.filter(([k])=>k==='files').length,6);
    assert.ok(o.body.fields.some(([k,v])=>k==='case_id'&&v===pauseId));
    used++;throw Error('response interrupted after commit');
  }
  assert.equal(url,BASE+'/recover-case');assert.equal(o.method,'POST');assert.equal(o.cache,'no-store');assert.equal(o.redirect,'error');assert.equal(o.credentials,'omit');assert.deepEqual(JSON.parse(o.body),{receipt});
  if(mode==='404')return response(404,{});if(mode==='429')return response(429,{});
  if(mode==='malformed')return response(200,{...original,photo_count:5});
  if(mode==='late')return new Promise(resolve=>{release=()=>resolve(response(200,original))});
  return response(200,original);
}};
vm.createContext(context);
vm.runInContext(source.replace(/\}\)\(\);\s*$/, 'globalThis.test={run,reset,recoverCaseReport,checkCaseAllowance,setFiles:f=>{caseFiles=f.slice()},pending:()=>pendingCaseId,receipt:()=>protectedReceipt,files:()=>caseFiles.slice()};})();'),context);
(async()=>{
 const t=context.test;t.setFiles(photos);await t.run();
 assert.equal(t.pending(),pauseId);assert.equal(t.receipt().value,receipt);assert.equal(used,0);assert.equal(elements.caseRecoverReportBtn.hidden,true);
 elements.sameBoardConfirmation.checked=true;mode='lost';await t.run();
 assert.equal(used,1);assert.equal(t.files().length,6);assert.equal(t.pending(),pauseId);assert.equal(t.receipt().value,receipt);assert.equal(elements.caseRecoverReportBtn.hidden,false);
 const posts=calls.filter(c=>c.url.endsWith('/analyze-case')).length;
 await t.run();assert.equal(calls.filter(c=>c.url.endsWith('/analyze-case')).length,posts);
 for(const v of ['404','429','malformed']){mode=v;await t.recoverCaseReport();assert.equal(t.receipt().value,receipt);assert.equal(elements.caseRecoverReportBtn.hidden,false);assert.equal(used,1)}
 await t.checkCaseAllowance();assert.match(elements.uploadStatus.textContent,/Recover completed report/);
 mode='recover';await t.recoverCaseReport();
 assert.equal(used,1);assert.equal(calls.filter(c=>c.url.endsWith('/analyze-case')).length,posts);assert.equal(t.receipt(),null);assert.equal(elements.caseRecoverReportBtn.hidden,true);assert.match(elements.uploadStatus.textContent,/Completed report restored.*No new analysis/);
 assert.deepEqual(events.filter(e=>e.type==='boardSenseCaseReport').at(-1).detail.payload,original);
 console.log('PASS: secure receipt persists across same-photo confirmation and lost response; recover restores exact report with no reanalysis or deduction; malformed/missing/throttled recovery cannot render a report');
 // Reset invalidates a recovery result which returns late.
 t.reset();t.setFiles(photos);mode='pause';await t.run();elements.sameBoardConfirmation.checked=true;used=0;mode='lost';await t.run();mode='late';
 const pending=t.recoverCaseReport();t.reset();release();await pending;
 assert.equal(t.receipt(),null);assert.equal(t.files().length,0);assert.equal(elements.caseRecoverReportBtn.hidden,true);assert.match(elements.uploadStatus.textContent,/New board\/object ready/);
 console.log('PASS: reset invalidates late recovery and clears in-memory receipt');
 // Production must never receive a recovery receipt or request.
 context.API='https://boardsense.scrapradarfamily.com';t.setFiles(photos);let options;
 context.fetch=async(url,o)=>{options=o;throw Error('offline')};
 await t.run();assert.equal(options.headers,undefined);assert.equal(t.receipt(),null);assert.equal(elements.caseRecoverReportBtn.hidden,true);
 console.log('PASS: protected client is hard-bound to staging; no production recovery header or button');
})().catch(e=>{console.error(e);process.exitCode=1});
