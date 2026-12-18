/* Synthetic-only test. Real iPad hardware verification remains manual. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {spawn,spawnSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const fixture=fs.readFileSync('tests/fixtures/Board_Sense_Integrated_Offline_iPad_Test.html','utf8');
assert.match(fixture,/connect-src 'none'/);
assert.match(fixture,/Offline integrated iPad checkpoint v18/);
assert.doesNotMatch(fixture,/boardsensestaging-staging\.up\.railway\.app/);
const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync(x,['--version'],{encoding:'utf8'}).status===0);
assert.ok(chrome,'Working Chromium required');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'srf-ipad-fixture-'));
const test=`
(async()=>{
 const E=id=>document.getElementById(id),q=s=>Array.from(document.querySelectorAll(s)),check=(x,msg)=>{if(!x)throw Error(msg)};
 E('testresult').textContent='START';
 const expected=matchMedia('(orientation: portrait)').matches?'portrait':'landscape';
 check(q('#boardCaseReport .case-photo').length===6,'six report photos');
 // Verify actual screen text rectangles, not just CSS declarations.
 const identity=q('#boardCaseReport .case-card').find(x=>x.textContent.includes('Board identity'));
 const status=Array.from(identity.childNodes).find(n=>n.nodeType===3&&n.textContent.includes('OPERATOR_CONFIRMED_SAME_BOARD'));
 check(status,'same-board status text exists');
 const originalStatus=status.textContent;
 const checkStatusBounds=()=>{
   const rect=identity.getBoundingClientRect(),range=document.createRange();
   range.selectNodeContents(status);
   const parts=Array.from(range.getClientRects());
   check(parts.length>0&&parts.every(r=>r.left>=rect.left-1&&r.right<=rect.right+1),'status text remains inside card');
   check(identity.scrollWidth<=identity.clientWidth+1,'identity card has no horizontal overflow');
 };
 checkStatusBounds();
 status.textContent=originalStatus+'_SYNTHETIC_LONG_IDENTIFIER_FOR_SCREEN_WRAP_VERIFICATION_1234567890';
 checkStatusBounds();
 status.textContent=originalStatus;
 checkStatusBounds();
 check(q('input[type=file]').length===0&&!E('analyzeCaseBtn')&&!E('caseRecoverReportBtn'),'no upload or live controls in fixture');
 const originals=q('#caseTray [data-view]');check(originals.length===6,'six original files');
 const urls=originals.map(x=>x.querySelector('img').src);check(new Set(urls).size===6,'six distinct original URLs');
 for(let i=0;i<6;i++){
  originals[i].click();check(E('casePhotoViewer').open,'original '+(i+1)+' opens');
  check(E('casePhotoFull').src===urls[i],'correct original file');
  E('caseMaterialLayer').value='original';E('caseMaterialLayer').dispatchEvent(new Event('change'));
  await E('casePhotoFull').decode();check(E('casePhotoFull').naturalWidth===640,'full source image');
  E('casePhotoViewer').querySelector('[data-zoom="2"]').click();check(E('casePhotoFull').style.width==='200%','original zoom');
  E('closeCasePhotoViewer').click();await new Promise(r=>setTimeout(r,35));
 }
 originals[0].click();check(E('caseMaterialLayer').value==='blueprint','valid blueprint');
 E('caseMarkerList').querySelector('button').click();
 for(let n=0;n<100&&!E('caseMarkerDetail').querySelector('canvas');n++)await new Promise(r=>setTimeout(r,30));
 check(!!E('caseMarkerDetail').querySelector('canvas'),'original crop');
 E('caseMaterialLayer').value='Ag';E('caseMaterialLayer').dispatchEvent(new Event('change'));
 check(E('caseMaterialNote').textContent.includes('Presence remains unknown'),'unsupported metal unknown');
 E('closeCasePhotoViewer').click();await new Promise(r=>setTimeout(r,35));
 originals[2].click();check(E('caseMaterialLayer').value==='original','unmarked fallback');
 E('caseMaterialLayer').value='blueprint';E('caseMaterialLayer').dispatchEvent(new Event('change'));check(E('caseMaterialNote').textContent.includes('No validated per-photo blueprint'),'no fabricated map');
 E('closeCasePhotoViewer').click();await new Promise(r=>setTimeout(r,35));
 E('caseCompareOpen').click();check(E('caseCompareDialog').open,'comparison opens');
 E('caseCompareSelectB').value='5';E('caseCompareSelectB').dispatchEvent(new Event('change'));
 check(E('caseCompareImageA').src===urls[0]&&E('caseCompareImageB').src===urls[5],'first and sixth originals');
 await Promise.all([E('caseCompareImageA').decode(),E('caseCompareImageB').decode()]);
 check(E('caseCompareEvidence').textContent.includes('ORB: Inconclusive')&&E('caseCompareEvidence').textContent.includes('SIFT: Inconclusive'),'fixture-only pair metrics');
 E('caseCompareZoomB').value='3';E('caseCompareZoomB').dispatchEvent(new Event('change'));
 check(E('caseCompareImageB').style.width==='300%'&&E('caseCompareImageA').style.width==='100%','independent zoom');
 E('caseCompareSelectB').value='4';E('caseCompareSelectB').dispatchEvent(new Event('change'));
 check(E('caseCompareEvidence').textContent.includes('No validated server matching metrics'),'missing metrics withheld');
 E('caseCompareSelectB').value='0';E('caseCompareSelectB').dispatchEvent(new Event('change'));
 check(!E('caseCompareImageA').getAttribute('src')&&!E('caseCompareImageB').getAttribute('src'),'same view rejected');
 E('caseCompareClose').click();
 const material=E('boardCaseReport').querySelector('.case-inspection-only');material.open=true;
 check(material.querySelectorAll('.case-card').length===7,'seven material rows');
 check(material.textContent.includes('candidate only')&&material.textContent.includes('unmeasured'),'candidate-only evidence');
 E('testresult').textContent='WAIT PREVIEWS';
 await Promise.all(q('#boardCaseReport .case-photo').map(x=>x.decode()));
 const buttons=q('#boardCaseReport .case-photo-button');
 for(let i=0;i<6;i++){
  E('testresult').textContent='OPEN '+(i+1);
  buttons[i].click();const dialog=E('case-photo-dialog');
  check(dialog.open,'photo '+(i+1)+' opens');check(dialog.querySelector('h3').textContent.startsWith('Photo '+(i+1)),'correct heading');
  const image=dialog.querySelector('img');check(image.getAttribute('src')===buttons[i].querySelector('img').getAttribute('src'),'correct image');
  E('testresult').textContent='DECODE '+(i+1);
  await image.decode();check(dialog.querySelector('h3').textContent.includes('Unmarked reference')===[2,5].includes(i),'reference status');
  dialog.querySelector('button').click();E('testresult').textContent='CLOSE '+(i+1);await new Promise(resolve=>setTimeout(resolve,35));check(!dialog.open,'closed');
 }
 check(E('fixture-progress').textContent.includes((expected==='portrait'?'Portrait':'Landscape')+' 6/6'),'device checklist tracks all six');
 for(const [value,label] of [['yes','YES'],['no','NO'],['unknown','NOT PROVEN']]){
  E('fixture-pay').value=value;E('fixture-pay').dispatchEvent(new Event('change'));
  check(E('recoveryBox').textContent.includes('Pay Dirt inspection eligible: '+label),'dashboard '+label);
  check(E('boardCaseReport').textContent.includes('Pay Dirt inspection eligible: '+label),'report '+label);
 }
 E('fixture-grade').value='MANUAL REVIEW';E('fixture-grade').dispatchEvent(new Event('change'));
 check(E('boardCaseReport').textContent.includes('Grade MANUAL REVIEW'),'grade fixture changes');
 const set=(id,value)=>{E(id).value=value;E(id).dispatchEvent(new Event('input'))};
 const sell=()=>E('case-sell-whole-value').textContent;
 check(sell()==='Enter a board-grade price','no price, no gross estimate');
 set('case-price','5');check(sell()==='Enter board weight to calculate','no weight, no estimate');
 set('case-weight','453.592');check(E('case-value').textContent==='$5.00'&&sell()==='Estimated gross sale: $5.00 (not guaranteed)','worksheet and sell whole agree');
 set('case-price','10');check(E('case-value').textContent==='$10.00'&&sell().includes('$10.00'),'edited price updates both');
 set('case-weight','907.18474');check(E('case-value').textContent==='$20.00'&&sell().includes('$20.00'),'edited weight updates both');
 set('case-weight','0');check(sell()==='Enter board weight to calculate','zero weight clears estimate');
 set('case-weight','453.592');set('case-price','0');check(sell().includes('$0.00'),'explicit zero price is valid');
 E('case-category').value='board_high';E('case-category').dispatchEvent(new Event('change'));
 check(sell()==='Enter a board-grade price','category change clears prior manual estimate');
 set('case-price','5');set('case-weight','453.592');check(sell().includes('$5.00'),'re-entered price updates estimate');
 set('case-price','');check(sell()==='Enter a board-grade price','cleared price clears estimate');
 set('case-price','5');
 let print=0;window.print=()=>print++;E('case-print').click();check(print===1,'real print callback invoked');
 let blocked=false;try{await fetch('https://offline.invalid/analysis',{method:'POST'})}catch(_){blocked=true}check(blocked,'analysis network disabled');
 E('fixture-reset').click();check(E('fixture-progress').textContent.includes('Portrait 0/6 | Landscape 0/6'),'reset clears checklist');
 E('testresult').textContent='PASS '+expected;
})().catch(e=>document.getElementById('testresult').textContent='FAIL '+e.message);
`;
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor(fn,message){for(let i=0;i<160;i++){const v=await fn();if(v)return v;await delay(125)}throw Error(message)}
async function browserTest(file,width,height,orientation){
 const profile=path.join(tmp,orientation);fs.mkdirSync(profile);
 const proc=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
 let socket;
 try{
  const portFile=path.join(profile,'DevToolsActivePort');
  const port=await waitFor(()=>fs.existsSync(portFile)&&fs.readFileSync(portFile,'utf8').split('\n')[0],'debugger did not start');
  const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  const tab=tabs.find(x=>x.type==='page');assert.ok(tab);
  socket=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true})});
  let id=0;const pending=new Map();
  socket.addEventListener('message',e=>{const msg=JSON.parse(e.data);const fn=pending.get(msg.id);if(fn){pending.delete(msg.id);msg.error?fn.reject(Error(msg.error.message)):fn.resolve(msg.result)}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;const timer=setTimeout(()=>{pending.delete(n);reject(Error('Timeout '+method))},25000);pending.set(n,{resolve:v=>{clearTimeout(timer);resolve(v)},reject:e=>{clearTimeout(timer);reject(e)}});socket.send(JSON.stringify({id:n,method,params}));});
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:pathToFileURL(file).href});
  await waitFor(async()=>{const r=await send('Runtime.evaluate',{expression:'Boolean(document.getElementById("boardCaseReport"))',returnByValue:true});return r.result?.value},'fixture did not render');
  const init=await send('Runtime.evaluate',{expression:"(()=>{const e=document.createElement('pre');e.id='testresult';e.textContent='PENDING';document.body.append(e)})()",returnByValue:true});
  assert.ok(!init.exceptionDetails,JSON.stringify(init.exceptionDetails));
  const evaluated=await send('Runtime.evaluate',{expression:test,awaitPromise:true,returnByValue:true});
  assert.ok(!evaluated.exceptionDetails,JSON.stringify(evaluated.exceptionDetails));
  const result=await send('Runtime.evaluate',{expression:'document.getElementById("testresult").textContent',returnByValue:true});
  assert.equal(result.result.value,'PASS '+orientation);
  console.log('PASS '+orientation+': integrated original inspection, independent zoom, marker crop, reference fallback, compare, material evidence, screen status wrapping, six correct enlargements and closes, reference labels, tri-state Pay Dirt, grade, print callback, blocked analysis, reset.');
 }finally{if(socket)socket.close();proc.kill();await Promise.race([new Promise(resolve=>proc.once('exit',resolve)),delay(2000)]);}
}
(async()=>{
 try{
  const file=path.join(tmp,'fixture.html');fs.writeFileSync(file,fixture);
  await browserTest(file,820,1180,'portrait');await browserTest(file,1180,820,'landscape');
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
