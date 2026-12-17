/* Synthetic-only test. Real iPad hardware verification remains manual. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const fixture=fs.readFileSync('tests/fixtures/Board_Sense_Offline_iPad_Test.html','utf8');
assert.match(fixture,/connect-src 'none'/);
assert.doesNotMatch(fixture,/<input[^>]+type=["']file["']/);
const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync(x,['--version'],{encoding:'utf8'}).status===0);
assert.ok(chrome,'Working Chromium required');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'srf-ipad-fixture-'));
const test=`
(async()=>{
 const E=id=>document.getElementById(id),q=s=>Array.from(document.querySelectorAll(s)),check=(x,msg)=>{if(!x)throw Error(msg)};
 E('testresult').textContent='START';
 const expected=matchMedia('(orientation: portrait)').matches?'portrait':'landscape';
 check(q('#boardCaseReport .case-photo').length===6,'six report photos');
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
 let print=0;window.print=()=>print++;E('case-print').click();check(print===1,'real print callback invoked');
 let blocked=false;try{await fetch('https://offline.invalid/analysis',{method:'POST'})}catch(_){blocked=true}check(blocked,'analysis network disabled');
 E('fixture-reset').click();check(E('fixture-progress').textContent.includes('Portrait 0/6 | Landscape 0/6'),'reset clears checklist');
 E('testresult').textContent='PASS '+expected;
})().catch(e=>document.getElementById('testresult').textContent='FAIL '+e.message);
`;
try{
 const file=path.join(tmp,'test.html');
 fs.writeFileSync(file,fixture.replace('</body>',()=>'<pre id="testresult">PENDING</pre><script>'+test+'</script></body>'));
 for(const [size,orientation] of [['820,1180','portrait'],['1180,820','landscape']]){
  const r=spawnSync(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--window-size='+size,'--virtual-time-budget=12000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:60000,maxBuffer:10*1024*1024});
  assert.ifError(r.error);assert.equal(r.status,0,r.stderr);
  if(!r.stdout.includes('PASS '+orientation+'</pre>'))console.log('Fixture status:',r.stdout.match(/<p id="fixture-progress"[^>]*>([^<]*)<\/p>/)?.[1], 'Browser errors:',r.stderr.split('\n').filter(s=>s.includes('CONSOLE')).slice(-10));
  assert.equal(r.stdout.match(/<pre id="testresult">([^<]*)<\/pre>/)?.[1],'PASS '+orientation);
  console.log('PASS '+orientation+': six correct enlargements and closes, reference labels, tri-state Pay Dirt, grade, print callback, blocked analysis, reset.');
 }
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
