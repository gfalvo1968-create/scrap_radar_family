const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync(require('node:path').join(__dirname,'../board_case_tray.js'),'utf8');
const helper=source.slice(source.indexOf('var receiptStorageKey='),source.indexOf('function verifiedPhotoCount('));
function setup(host='scrap-radar-family-phase7c-test-29bgveb1p.vercel.app'){
  const storage=new Map();
  const window={location:{hostname:host},crypto:webcrypto,sessionStorage:{
    getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)
  }};
  const context={window,Uint8Array,JSON,Array,Error};
  vm.runInNewContext(helper,context);
  return {context,storage,window};
}
test('staging generates a 256-bit receipt and blocks ambiguous repeats',()=>{
  const {context:c,storage}=setup();
  const h=c.beginCaseReceipt({append(){}},'auto');
  assert.match(h['x-board-sense-recovery-receipt'],/^[0-9a-f]{64}$/);
  assert.equal(storage.size,1);
  assert.throws(()=>c.beginCaseReceipt({append(){}},'auto'),/unconfirmed/);
});
test('paused case retains receipt and sends case ID',()=>{
  const {context:c}=setup();const fields=[];const fd={append:(...v)=>fields.push(v)};
  const first=c.beginCaseReceipt(fd,'auto');
  c.settleCaseReceipt({allowance_consumed:false,case_id:'case-123'},true);
  const second=c.beginCaseReceipt(fd,'auto');
  assert.equal(first['x-board-sense-recovery-receipt'],second['x-board-sense-recovery-receipt']);
  assert.deepEqual(fields,[['case_id','case-123']]);
});
test('explicit no-consumption rejection releases pending state',()=>{
  const {context:c,storage}=setup();c.beginCaseReceipt({append(){}},'auto');
  c.settleCaseReceipt({allowance_consumed:false},false);assert.equal(storage.size,0);
});
test('production and processor requests do not get staging receipts',()=>{
  const {context:c,storage}=setup('gfalvo1968-create.github.io');
  assert.equal(c.beginCaseReceipt({append(){}},'auto'),null);assert.equal(storage.size,0);
  const s=setup();assert.equal(s.context.beginCaseReceipt({append(){}},'processor'),null);
});
test('storage failure prevents sending',()=>{
  const {context:c,window}=setup();window.sessionStorage.setItem=()=>{throw Error('unavailable')};
  assert.throws(()=>c.beginCaseReceipt({append(){}},'auto'),/storage is unavailable/);
});
test('case POST includes receipt headers',()=>{
  assert.match(source,/fetch\(API\+'\/analyze-case',\{method:'POST',body:fd,headers:receiptHeaders/);
});

test('starting a new board clears paused cases but preserves uncertain requests',()=>{
  const {context:c,storage}=setup();c.beginCaseReceipt({append(){}},'auto');
  c.clearPausedCaseReceipt();assert.equal(storage.size,1);
  c.settleCaseReceipt({allowance_consumed:false,case_id:'case-123'},true);
  c.clearPausedCaseReceipt();assert.equal(storage.size,0);
});

test('old and current Vercel previews both retain staging receipts',()=>{
  for(const host of ['scrap-radar-family-phase7c-git-0f2c5c-gfalvo1968-1124s-projects.vercel.app','scrap-radar-family-phase7c-test-29bgveb1p.vercel.app']){
    const {context:c,storage}=setup(host);
    const first=c.beginCaseReceipt({append(){}},'auto');
    c.settleCaseReceipt({allowance_consumed:false,case_id:'case-123'},true);
    assert.equal(c.beginCaseReceipt({append(){}},'auto')['x-board-sense-recovery-receipt'],first['x-board-sense-recovery-receipt']);
    assert.equal(storage.size,1);
  }
});
