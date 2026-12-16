/* Chromium UI fixture: actual tray, actual report renderer, simulated lost HTTP response.
   No network calls or real customer images. Live staging transport is tested separately. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{spawnSync}=require('node:child_process');
const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync(x,['--version'],{encoding:'utf8'}).status===0);
assert.ok(chrome,'A working Chromium/Chrome browser is required');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'spike-protected-recovery-')),file=path.join(temp,'fixture.html');
const scripts=['board_case_tray.js','board_case_report.js'].map(p=>'<script>'+fs.readFileSync(p,'utf8').replace(/<\/script/gi,'<\\/script')+'</script>').join('');
const tests=`
document.addEventListener('DOMContentLoaded',async function(){
 const check=(x,n)=>{if(!x)throw Error(n)},E=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,20));
 const wait=async f=>{for(let i=0;i<100;i++){if(f())return;await tick()}throw Error('Timed out')};
 try{
  const canvas=document.createElement('canvas');canvas.width=180;canvas.height=110;
  const ctx=canvas.getContext('2d'),photos=new DataTransfer(),views=[];
  for(let i=1;i<=6;i++){ctx.fillStyle='rgb('+(i*30)+',90,40)';ctx.fillRect(0,0,180,110);ctx.fillStyle='white';ctx.fillText('FIXTURE '+i,25,40);const url=canvas.toDataURL('image/jpeg');const bytes=Uint8Array.from(atob(url.split(',')[1]),x=>x.charCodeAt(0));photos.items.add(new File([bytes],'photo'+i+'.jpg',{type:'image/jpeg'}));views.push({view_number:i,board:'Photo '+i,board_blueprint:{available:true,image_url:url,coordinate_space:{kind:'source_image_pixels',width:180,height:110,preview_width:180,preview_height:110},component_index:[{number:i,detector_label:'Plated contact',box:{x:15,y:15,w:30,h:25}}]}})}
  const original={status:'success',mode:'same_board_multi_photo',photo_count:6,views,combined:{board_type:'General PCB',grade:'MEDIUM',same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}},allowance_consumed:true};
  let used=0,analysis=0,reads=0,receipt=null,restored=null;
  window.addEventListener('boardSenseCaseReport',e=>{if(!e.detail.blocked)restored=e.detail.payload});
  window.fetch=async function(url,o={}){
   if(url.endsWith('/analyze-case')){
    analysis++;receipt=o.headers['x-board-sense-recovery-receipt'];check(/^[0-9a-f]{64}$/.test(receipt),'secure receipt');check(o.body.getAll('files').length===6,'six uploads');
    used++;throw new TypeError('Network response lost after server commit');
   }
   if(url.endsWith('/recover-case')){
    reads++;check(o.method==='POST'&&JSON.parse(o.body).receipt===receipt,'receipt in POST body');check(o.cache==='no-store'&&o.redirect==='error','private nonredirect request');
    return new Response(JSON.stringify(original),{status:200,headers:{'content-type':'application/json'}});
   }
   if(url.endsWith('/free-usage'))return new Response(JSON.stringify({free_usage:{used_today:used,limit:1,remaining:1-used}}),{status:200});
   return new Response(JSON.stringify({metals:{}}),{status:200});
  };
  E('casePhotos').files=photos.files;E('addCasePhotosBtn').click();E('analyzeCaseBtn').click();
  await wait(()=>!E('caseRecoverReportBtn').hidden);
  check(used===1&&analysis===1,'one completed analysis');check(!restored,'report withheld after interruption');check(E('caseTray').textContent.includes('6/6 photos loaded'),'six photos retained');
  E('analyzeCaseBtn').click();check(analysis===1,'no second analysis');
  E('caseRecoverReportBtn').click();await wait(()=>E('uploadStatus').textContent.includes('Completed report restored'));
  check(analysis===1&&reads===1&&used===1,'one recovery, zero extra deductions');
  check(JSON.stringify(restored)===JSON.stringify(original),'identical report restored');
  check(document.querySelectorAll('.case-map-card').length===6,'six report cards rendered');
  check(!E('boardCaseReport').hidden&&E('caseRecoverReportBtn').hidden,'report shown, receipt control closed');
  E('result').textContent='SPIKE_PROTECTED_BROWSER_PASS';
 }catch(e){E('result').textContent='FAIL: '+e.message}
});
`;
try{
 fs.writeFileSync(file,'<!doctype html><html><meta charset="utf-8"><body><section><input id="boardImageA"></section><section><div id="blueprintBox"></div></section><section><div id="predictionBox"></div></section><div id="economicsBox"></div><pre id="result">PENDING</pre><script>var API="https://boardsensestaging-staging.up.railway.app";window.__boardSenseProtectedRecoveryStaging=true;</script>'+scripts+'<script>'+tests+'</script></body></html>');
 const run=spawnSync(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--window-size=390,844','--virtual-time-budget=10000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:45000,maxBuffer:10*1024*1024});
 if(run.error)throw run.error;assert.equal(run.status,0,run.stderr);
 const result=run.stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1];
 assert.equal(result,'SPIKE_PROTECTED_BROWSER_PASS','Browser checks: '+result);
 console.log('PASS: Chromium recovery button restored identical six-view report after simulated network failure, blocked reanalysis, and rendered six map cards');
}finally{fs.rmSync(temp,{recursive:true,force:true})}
