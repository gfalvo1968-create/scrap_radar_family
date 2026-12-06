const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','board_case_tray.js'),'utf8');
const a=source.indexOf('function correctionOffer('), b=source.indexOf('function duplicatePreflightPairs(',a);
const start=source.indexOf('async function run(){'),end=source.indexOf('function clearMissionState(){',start);
const g=source.indexOf('function pcbGate('),h=source.indexOf('function tray(){',g);
assert.ok(a>=0&&b>a&&start>=0&&end>start&&g>=0&&h>g);
const els={uploadStatus:{},predictionBox:{},economicsBox:{},analyzeCaseBtn:{},correctionStatus:{},caseItemKind:{value:'auto'},sameBoardConfirmation:{checked:false}};
const files=Array.from({length:6},(_,i)=>({name:'photo'+i+'.jpg'}));
const receipt='a'.repeat(43),events=[],requests=[];
let response;
const s={caseCorrection:null,caseCorrectionCompleted:false,caseFiles:files.slice(),caseRunPending:false,E:id=>els[id]||null,
 safe:v=>String(v??''),upper:v=>String(v??'').toUpperCase(),num:()=>null,
 correctionContext:()=>true,clearMissionState:()=>{},reportHeading:()=>{},
 tray:()=>{},API:'https://boardsensestaging-staging.up.railway.app',HANDOFF_KEY:'handoff',
 localStorage:{removeItem:()=>{}},window:{dispatchEvent:e=>events.push(e),addEventListener:()=>{}},
 CustomEvent:function(type,opts){this.type=type;this.detail=opts&&opts.detail},
 FormData:class{constructor(){this.fields=[]}append(k,v){this.fields.push([k,v])}},
 fetch:async(url,opts)=>{requests.push({url,opts});if(response instanceof Error)throw response;return {ok:response.status===200,status:response.status,json:async()=>JSON.parse(JSON.stringify(response.body))}},
 caseUploadError:(status,p)=>p.detail||'Rejected'};
vm.runInNewContext(source.slice(a,b)+source.slice(source.indexOf('function duplicatePreflightPairs('),source.indexOf("var TARGET_KEY="))+source.slice(g,h)+source.slice(start,end),s);
function packet(used=false){
 return {status:'success',mode:'multi_photo_identity_blocked',photo_count:6,
 views:files.map((f,i)=>({view_number:i+1,board:f.name,object_gate:{mode:i<4?'board':'unknown'}})),
 combined:{status:'case_identity_failed',grade:'UNRESOLVED',same_board_verification:{status:'NON_BOARD_VIEW_REQUIRES_RETAKE',block_reconciliation:true,unsupported_views:[{view:5,mode:'unknown'},{view:6,mode:'unknown'}]}},
 free_usage:{reason:used?'correction_redeemed':'recorded',used_today:1,remaining:0,limit:1},
 correction:used?{status:'used'}:{status:'available',receipt,expires_at:new Date(Date.now()+600000).toISOString()}};
}
(async()=>{
 response={status:200,body:packet()};
 await s.run();
 assert.ok(s.caseCorrection,'server-authorized correction is held in memory');
 assert.equal(s.caseCorrection.retained.length,4);
 assert.match(els.uploadStatus.textContent,/One correction authorized/);
 assert.ok(!JSON.stringify(events).includes(receipt),'receipt must never reach report events');
 assert.ok(!requests[0].opts.body.fields.some(([k])=>k==='correction_receipt'));
 await s.run();assert.equal(requests.length,1,'unchanged flagged files cannot retry');
 s.caseFiles=files.slice(0,4).concat([{name:'replacement1.jpg'},{name:'replacement2.jpg'}]);
 response={status:422,body:{detail:'Repeated correction photographs.'}};
 await s.run();assert.ok(s.caseCorrection,'explicit preflight rejection retains receipt');
 assert.equal(requests[1].opts.body.fields.find(([k])=>k==='correction_receipt')[1],receipt);
 assert.equal(requests[1].url,s.API+'/analyze-case');
 assert.equal(requests[1].opts.redirect,'error');
 response={status:200,body:packet(true)};
 await s.run();
 assert.equal(s.caseCorrection,null);
 assert.match(els.uploadStatus.textContent,/Correction used; no second daily allowance charged/);
 assert.ok(!JSON.stringify(events).includes(receipt));
 assert.match(els.economicsBox.innerHTML,/withheld/i);
 assert.equal(s.caseCorrectionCompleted,true);
 assert.equal(els.analyzeCaseBtn.disabled,true);
 const lastReport=els.predictionBox.innerHTML,lastStatus=els.uploadStatus.textContent,requestCount=requests.length,eventCount=events.length;
 await s.run();
 assert.equal(requests.length,requestCount,'completed case cannot submit again');
 assert.equal(events.length,eventCount,'completed report must not reset');
 assert.equal(els.predictionBox.innerHTML,lastReport);
 assert.equal(els.uploadStatus.textContent,lastStatus);
 const removed=[],created=[];
 s.URL={createObjectURL:file=>{created.push(file);return 'blob:local-'+created.length},revokeObjectURL:url=>removed.push(url)};
 const first={name:'same.jpg'},second={name:'same.jpg'};
 s.caseFiles=[first,second];
 assert.equal(s.casePreviewUrl(first),'blob:local-1');
 assert.equal(s.casePreviewUrl(second),'blob:local-2','same filename must not select wrong photo');
 assert.equal(s.casePreviewUrl(first),'blob:local-1','reuse existing local URL');
 s.caseFiles=[second];s.syncCasePreviewUrls();
 assert.deepEqual(removed,['blob:local-1']);
 s.caseFiles=[];s.syncCasePreviewUrls();
 assert.deepEqual(removed,['blob:local-1','blob:local-2']);
 assert.equal(requests.length,requestCount,'photo preview uses no analysis calls');
 console.log('Individual photo URL identity and cleanup passed');
 console.log('Correction tray lifecycle, receipt redaction, and accounting confirmation passed');
})().catch(e=>{console.error(e);process.exitCode=1});
