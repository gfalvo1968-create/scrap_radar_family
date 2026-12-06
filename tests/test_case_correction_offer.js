const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','board_case_tray.js'),'utf8');
const a=source.indexOf('function correctionOffer('), b=source.indexOf('function clearCorrection(',a);
assert.ok(a>=0&&b>a);
const s={};vm.runInNewContext(source.slice(a,b),s);
const now=Date.parse('2026-12-04T23:30:00Z'), files=Array.from({length:6},(_,i)=>({name:'image'+i+'.jpg'}));
const packet={status:'success',mode:'multi_photo_identity_blocked',photo_count:6,
 views:files.map((f,i)=>({view_number:i+1,object_gate:{mode:i<4?'board':'unknown'}})),
 free_usage:{reason:'recorded',used_today:1,remaining:0,limit:1},
 combined:{status:'case_identity_failed',grade:'UNRESOLVED',same_board_verification:{status:'NON_BOARD_VIEW_REQUIRES_RETAKE',block_reconciliation:true,unsupported_views:[{view:5,mode:'unknown'},{view:6,mode:'unknown'}]}},
 correction:{status:'available',receipt:'a'.repeat(43),expires_at:'2026-12-04T23:45:00+00:00'}};
const state=s.correctionOffer(packet,files,now);
assert.ok(state);assert.equal(state.retained.length,4);assert.equal(state.rejected.length,2);
const changed=files.slice(0,4).concat([{name:'new5.jpg'},{name:'new6.jpg'}]);
assert.equal(s.correctionReady(state,changed,now),true);
assert.equal(s.correctionReady(state,changed.slice().reverse(),now),true);
assert.equal(s.correctionReady(state,files,now),false);
assert.equal(s.correctionReady(state,changed.slice(1),now),false);
assert.equal(s.correctionReady(state,changed.slice(1).concat([{name:files[0].name}]),now),false);
assert.equal(s.correctionReady(state,changed,Date.parse(packet.correction.expires_at)),false);
for(const mutate of [
 p=>p.correction.receipt='invalid',
 p=>p.correction.expires_at='2026-12-05T00:01:00Z',
 p=>p.correction.expires_at='2026-12-04T23:30:00Z',
 p=>p.free_usage.reason='authorized_tester_bypass',
 p=>p.combined.same_board_verification.status='MULTIPLE_BOARDS_DETECTED',
 p=>p.combined.grade='HIGH',
 p=>p.combined.same_board_verification.unsupported_views[0].view=6,
 p=>p.views[1].object_gate.mode='unknown',
 p=>p.views[4].view_number=1
]){
 const bad=JSON.parse(JSON.stringify(packet));mutate(bad);assert.equal(s.correctionOffer(bad,files,now),null);
}
assert.equal(s.correctionOffer(packet,files.slice(0,5).concat(files[0]),now),null);
assert.ok(source.indexOf('delete p.correction')<source.indexOf("new CustomEvent('boardSenseCaseReport'"));
console.log('Correction offer and retained photo binding regression passed');

const contextStart=source.indexOf('function correctionContext(');
const contextEnd=source.indexOf('function correctionOffer(',contextStart);
const origin='https://spike-srf-staging.vercel.app';
const parent={location:{origin,pathname:'/board_sense_stageing.html'}};
const w={location:{origin},parent};
const context={window:w,document:{referrer:''},API:'https://boardsensestaging-staging.up.railway.app'};
vm.runInNewContext(source.slice(contextStart,contextEnd),context);
assert.equal(context.correctionContext(),true,'stripped referrer must not block exact same-origin staging parent');
parent.location.pathname='/board_sense_case.html';
assert.equal(context.correctionContext(),false,'ordinary wrapper cannot accept staging receipts');
parent.location.pathname='/board_sense_stageing.html';
context.API='https://boardsense.scrapradarfamily.com';
assert.equal(context.correctionContext(),false,'production API is never accepted');
console.log('Exact parent staging context regression passed');
