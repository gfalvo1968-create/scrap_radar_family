const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('board_case_tray.js','utf8');
const elements={};
function element(){return {textContent:'',innerHTML:'',checked:false,hidden:false,disabled:false,style:{},closest(){return null},querySelectorAll(){return []}}}
for(const id of ['caseTray','uploadStatus','sameBoardConfirmation','analyzeCaseBtn','predictionBox','componentBreakdownBox','caseCheckAllowanceBtn','blueprintBox'])elements[id]=element();
elements.caseCheckAllowanceBtn.hidden=true;
const original=Array.from({length:6},(_,i)=>({name:'photo'+(i+1)+'.jpg',size:100}));
let calls=[],mode='offline',events=[],sent=[];
const pauseId='12345678-1234-1234-1234-123456789abc';
const pausePayload={status:'success',mode:'multi_photo_identity_blocked',photo_count:6,views:[],combined:{same_board_verification:{status:'IDENTITY_UNCERTAIN',block_reconciliation:true}},case_id:pauseId,allowance_consumed:false};
const response=(status,p)=>({status,ok:status>=200&&status<300,json:async()=>p});
const context={
 document:{readyState:'loading',addEventListener(){},getElementById:id=>elements[id]||null},
 window:{dispatchEvent(e){events.push(e.type)}},CustomEvent:function(type){this.type=type},
 localStorage:{removeItem(){}},FormData:class{append(k,v){sent.push([k,v])}},
 API:'https://staging.example.test',
 fetch:async(url,opts)=>{calls.push({url,method:opts.method||'GET'});if(mode==='offline')throw Error('connection lost');if(mode==='pause')return response(200,pausePayload);if(mode==='expired')return response(409,{message:'Case expired'});if(mode==='timeout')return response(408,null);if(mode==='unavailable')return response(503,{status:'temporarily_unavailable'});if(mode==='malformed')return {status:200,ok:true,json:async()=>{throw Error('partial body')}};if(mode==='remaining')return response(200,{free_usage:{used_today:0,limit:1,remaining:1}});if(mode==='used')return response(200,{free_usage:{used_today:1,limit:1,remaining:0}});if(mode==='tester')return response(200,{free_usage:{reason:'authorized_tester_bypass',used_today:0,limit:-1,remaining:-1}});return response(200,{free_usage:{used_today:0,limit:1,remaining:17}});}
};
vm.createContext(context);
vm.runInContext(source.replace(/\}\)\(\);\s*$/, 'globalThis.test={run,reset,checkCaseAllowance,setFiles:f=>{caseFiles=f.slice()},files:()=>caseFiles.slice(),pending:()=>pendingCaseId};})();'),context);
(async()=>{
 const t=context.test;t.setFiles(original);
 await t.run();
 assert.equal(calls.length,1);assert.equal(calls[0].method,'POST');
 assert.equal(t.pending(),null);assert.equal(t.files().length,6);
 assert.equal(elements.caseCheckAllowanceBtn.hidden,false);
 assert.match(elements.uploadStatus.textContent,/may still be processing or may have completed/i);
 assert.doesNotMatch(elements.uploadStatus.textContent,/No allowance deducted/i);
 assert.ok(events.includes('boardSenseCaseReportReset'));
 assert.match(elements.blueprintBox.textContent,/Withheld/);
 console.log('PASS: interrupted upload withholds prior report, retains all photos, does not promise no charge or auto-resubmit');
 mode='remaining';await t.checkCaseAllowance();
 assert.equal(calls.at(-1).method,'GET');assert.match(calls.at(-1).url,/\/free-usage$/);
 assert.match(elements.uploadStatus.textContent,/currently reports 1 of 1 available/);
 assert.match(elements.uploadStatus.textContent,/may still finish/);
 mode='used';await t.checkCaseAllowance();
 assert.match(elements.uploadStatus.textContent,/1 of 1 used/);
 assert.match(elements.uploadStatus.textContent,/do not submit again/);
 mode='offline';await t.checkCaseAllowance();
 assert.match(elements.uploadStatus.textContent,/Unable to verify/);
 mode='invalid';await t.checkCaseAllowance();
 assert.match(elements.uploadStatus.textContent,/Unable to verify/);
 mode='tester';await t.checkCaseAllowance();
 assert.match(elements.uploadStatus.textContent,/does not establish the public allowance/);
 assert.equal(calls.filter(c=>c.method==='POST').length,1);
 console.log('PASS: non-consuming recovery check distinguishes remaining, exhausted, tester, invalid and unreachable allowance');
 mode='pause';await t.run();assert.equal(t.pending(),pauseId);
 const posts=calls.filter(c=>c.method==='POST').length;await t.run();
 assert.equal(calls.filter(c=>c.method==='POST').length,posts);
 assert.match(elements.uploadStatus.textContent,/prior confirmation case/);
 elements.sameBoardConfirmation.checked=true;mode='offline';sent=[];await t.run();
 assert.equal(t.pending(),pauseId);assert.equal(elements.sameBoardConfirmation.checked,false);
 assert.ok(sent.some(([k,v])=>k==='case_id'&&v===pauseId));
 assert.equal(t.files().length,6);
 mode='remaining';await t.checkCaseAllowance();
 assert.match(elements.uploadStatus.textContent,/prior confirmation case is retained/);
 elements.sameBoardConfirmation.checked=true;mode='expired';await t.run();
 assert.equal(t.pending(),null);assert.equal(elements.caseCheckAllowanceBtn.hidden,true);
 console.log('PASS: lost confirmation response preserves binding, requires explicit reconfirmation, and expired case clears binding');
 for(const failure of ['unavailable','malformed','timeout']){
  mode=failure;await t.run();assert.equal(elements.caseCheckAllowanceBtn.hidden,false);
  assert.match(elements.uploadStatus.textContent,/No verified report received/);
 }
 // A late read-only recovery response cannot overwrite the UI after starting a new board.
 let release;context.fetch=()=>new Promise(resolve=>{release=resolve});
 const checking=t.checkCaseAllowance();t.reset();release(response(200,{free_usage:{used_today:1,limit:1,remaining:0}}));await checking;
 assert.equal(elements.caseCheckAllowanceBtn.hidden,true);assert.equal(t.files().length,0);
 assert.match(elements.uploadStatus.textContent,/New board\/object ready/);
 console.log('PASS: ambiguous server failure and truncated response offer recovery; reset invalidates late status replies');
})().catch(e=>{console.error(e);process.exitCode=1});
