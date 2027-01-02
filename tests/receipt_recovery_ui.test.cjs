const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const s=fs.readFileSync(__dirname+'/../board_case_tray.js','utf8');
const helpers=s.slice(s.indexOf('function protectedPause('),s.indexOf('function displayCase('));
const c={};vm.runInNewContext(helpers,c);
const paused={status:'success',mode:'multi_photo_identity_blocked',allowance_consumed:false,photo_count:6,views:[],combined:{same_board_verification:{block_reconciliation:true,status:'IDENTITY_UNCERTAIN'}}};
test('recognizes a protected pause without treating it as a completed report',()=>{
 assert.equal(c.protectedPause(paused,6),true);
 assert.equal(c.protectedPause(paused,5),false);
 assert.equal(c.protectedPause({...paused,allowance_consumed:true},6),false);
 assert.equal(c.protectedPause({...paused,combined:{}},6),false);
 assert.equal(c.protectedPause({...paused,views:[{}]},6),false);
});
test('recovery uses a receipt-only endpoint and never posts photos',()=>{
 const code=s.slice(s.indexOf('async function recoverSavedCase('),s.indexOf('function offerRecovery('));
 assert.match(code,/fetch\(API\+'\/recover-case'/);
 assert.match(code,/JSON\.stringify\(\{receipt:state\.receipt\}\)/);
 assert.doesNotMatch(code,/analyze-case|FormData|writeReceiptState\(null\)[\s\S]*catch[\s\S]*writeReceiptState/);
 assert.ok(code.indexOf('verifiedPhotoCount(')<code.indexOf('writeReceiptState(null)'));
});
