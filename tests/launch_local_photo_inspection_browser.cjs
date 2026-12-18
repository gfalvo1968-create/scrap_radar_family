/* Chromium UI fixture: actual tray, actual report renderer, simulated lost HTTP response.
   No network calls or real customer images. Live staging transport is tested separately. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{spawnSync,spawn}=require('node:child_process');
const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync(x,['--version'],{encoding:'utf8'}).status===0);
assert.ok(chrome,'A working Chromium/Chrome browser is required');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'spike-protected-recovery-')),file=path.join(temp,'fixture.html');
const scripts=['board_case_tray.js','board_case_report.js'].map(p=>'<script>'+fs.readFileSync(p,'utf8').replace(/<\/script/gi,'<\\/script')+'</script>').join('');
const tests=`
document.addEventListener('DOMContentLoaded',async function(){
 const check=(x,n)=>{if(!x)throw Error(n)},E=id=>document.getElementById(id),tick=()=>new Promise(r=>setTimeout(r,20));
 const wait=async (f,stage)=>{for(let i=0;i<500;i++){if(f())return;await tick()}throw Error('Timed out: '+stage)};
 try{
  const canvas=document.createElement('canvas');canvas.width=180;canvas.height=110;
  const ctx=canvas.getContext('2d'),photos=new DataTransfer(),views=[];
  for(let i=1;i<=6;i++){ctx.fillStyle='rgb('+(i*30)+',90,40)';ctx.fillRect(0,0,180,110);ctx.fillStyle='white';ctx.fillText('FIXTURE '+i,25,40);const url=canvas.toDataURL('image/jpeg');const bytes=Uint8Array.from(atob(url.split(',')[1]),x=>x.charCodeAt(0));photos.items.add(new File([bytes],'same.jpg',{type:'image/jpeg'}));views.push({view_number:i,board:'Photo '+i,object_gate:{mode:'board'},board_blueprint:{available:true,frame_identity_gate:{block_analysis:false},image_url:url,coordinate_space:{kind:'source_image_pixels',width:180,height:110,preview_width:180,preview_height:110},component_index:[{number:i,detector_label:'Plated contact / keypad pad',label:'Contact candidate',box:{x:15,y:15,w:30,h:25}}]}})}
  const original={status:'success',mode:'same_board_multi_photo',photo_count:6,views,combined:{board_type:'General PCB',grade:'MEDIUM',photo_overlap_diagnostics:{status:'diagnostic_only',independent_physical_identity_verified:false,pairs:[{views:[1,6],status:'inconclusive',mutual_matches:18,independent_physical_identity_verified:false,sift_registration:{status:'inconclusive',mutual_matches:19,independent_physical_identity_verified:false},spike_glass_registration:{status:'same_face_overlap_candidate',inspection_only:true,independent_physical_identity_verified:false,mutual_matches:40,inliers:30,inlier_fraction:.75,coverage:[.4,.3],inspection_targets:[{inspection_only:true,view_a_box:[.1,.1,.2,.2],view_b_box:[.6,.5,.8,.7]}]}}]},same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}},allowance_consumed:true};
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
  E('casePhotos').files=photos.files;E('addCasePhotosBtn').click();
  const previews=Array.from(document.querySelectorAll('#caseTray [data-view]'));check(previews.length===6,'six original inspection buttons');
  const sources=previews.map(b=>b.querySelector('img').src);check(new Set(sources).size===6,'same filenames retain distinct source URLs');
  for(let i=0;i<6;i++){previews[i].click();check(E('casePhotoViewer').open,'original dialog '+i);check(E('casePhotoFull').src===sources[i],'exact original file '+i);await E('casePhotoFull').decode();E('closeCasePhotoViewer').click();}
  E('caseCompareOpen').click();check(E('caseCompareDialog').open,'comparison opens');
  E('caseCompareSelectB').value='5';E('caseCompareSelectB').dispatchEvent(new Event('change'));
  check(E('caseCompareImageA').src===sources[0]&&E('caseCompareImageB').src===sources[5],'exact first and sixth originals side by side');
  await Promise.all([E('caseCompareImageA').decode(),E('caseCompareImageB').decode()]);
  check(E('caseCompareEvidence').textContent.includes('No validated server matching metrics'),'pre-analysis comparison has no invented matching');
  E('caseCompareZoomB').value='3';E('caseCompareZoomB').dispatchEvent(new Event('change'));
  check(E('caseCompareImageB').style.width==='300%'&&E('caseCompareImageA').style.width==='100%','independent zoom');
  E('caseCompareSelectA').value='5';E('caseCompareSelectA').dispatchEvent(new Event('change'));
  check(!E('caseCompareImageA').getAttribute('src')&&!E('caseCompareImageB').getAttribute('src'),'same photo pair rejected');
  E('caseCompareClose').click();check(!E('caseCompareDialog').open,'comparison closes');
  check(analysis===0&&reads===0&&used===0,'original inspection did not consume analysis');
  E('analyzeCaseBtn').click();
  await wait(()=>!E('caseRecoverReportBtn').hidden,'recovery offer');
  check(used===1&&analysis===1,'one completed analysis');check(!restored,'report withheld after interruption');check(E('caseTray').textContent.includes('6/6 photos loaded'),'six photos retained');
  E('analyzeCaseBtn').click();check(analysis===1,'no second analysis');
  E('caseRecoverReportBtn').click();await wait(()=>E('uploadStatus').textContent.includes('Completed report restored'),'restored report');
  check(analysis===1&&reads===1&&used===1,'one recovery, zero extra deductions');
  check(JSON.stringify(restored)===JSON.stringify(original),'identical report restored');
  check(document.querySelectorAll('.case-map-card').length===6,'six report cards rendered');
  check(!E('boardCaseReport').hidden&&E('caseRecoverReportBtn').hidden,'report shown, receipt control closed');
  document.querySelector('#caseTray [data-view="5"]').click();check(E('casePhotoViewer').open,'recovered photo inspector');
  check(E('caseMaterialLayer').value==='blueprint','validated map available after recovery');
  check(E('caseMarkerList').querySelector('button').textContent==='6','correct marker on sixth photo');
  E('caseMarkerList').querySelector('button').click();await wait(()=>!!E('caseMarkerDetail').querySelector('canvas'),'original crop');
  const closeup=E('caseMarkerDetail').querySelector('canvas');check(closeup.width>0&&closeup.height>0,'clean original crop');
  E('closeCasePhotoViewer').click();check(analysis===1&&reads===1&&used===1,'crop inspection never analyzes');
  E('caseCompareOpen').click();E('caseCompareSelectB').value='5';E('caseCompareSelectB').dispatchEvent(new Event('change'));
  check(E('caseCompareEvidence').textContent.includes('ORB: Inconclusive • mutual matches 18')&&E('caseCompareEvidence').textContent.includes('SIFT: Inconclusive • mutual matches 19'),'exact recovered pair metrics');
  check(!E('caseCompareLandmarks').hidden,'registered landmarks available only for accepted matching pair');
  E('caseCompareLandmarks').querySelector('button').click();
  await wait(()=>E('caseCompareLandmarks').querySelectorAll('canvas').length===2,'paired landmark crops');
  let crops=E('caseCompareLandmarks').querySelectorAll('canvas');check(crops[0].width===18&&crops[1].width===36,'normalized boxes mapped to separate original images');
  check(crops[0].getAttribute('aria-label').startsWith('Photo 1')&&crops[1].getAttribute('aria-label').startsWith('Photo 6'),'paired labels');
  E('caseCompareSelectA').value='5';E('caseCompareSelectA').dispatchEvent(new Event('change'));
  E('caseCompareSelectB').value='0';E('caseCompareSelectB').dispatchEvent(new Event('change'));
  E('caseCompareLandmarks').querySelector('button').click();
  await wait(()=>E('caseCompareLandmarks').querySelectorAll('canvas').length===2,'reversed paired landmark crops');
  crops=E('caseCompareLandmarks').querySelectorAll('canvas');check(crops[0].width===36&&crops[1].width===18,'reversed pair preserves exact photo crop');
  E('caseCompareSelectA').value='0';E('caseCompareSelectA').dispatchEvent(new Event('change'));
  E('caseCompareSelectB').value='4';E('caseCompareSelectB').dispatchEvent(new Event('change'));
  check(E('caseCompareEvidence').textContent.includes('No validated server matching metrics'),'other pair has no invented metrics');
  check(E('caseCompareLandmarks').hidden&&!E('caseCompareLandmarks').querySelector('canvas'),'unmatched pair clears crop evidence');
  check(analysis===1&&reads===1&&used===1,'comparison never analyzes');
  E('resetCaseBtn').click();check(!E('caseTray').querySelector('[data-view]'),'reset removes original previews');
  check(!E('caseCompareDialog').open&&!E('caseCompareImageA').getAttribute('src')&&!E('caseCompareImageB').getAttribute('src'),'reset closes comparison and releases displayed images');

  E('result').textContent='SPIKE_INSPECTION_BROWSER_PASS';
 }catch(e){E('result').textContent='FAIL: '+e.message}
});
`;
// Use real elapsed time instead of Chromium virtual time, which can race
// native image decoding and canvas work. The only connection is loopback CDP.
(async function(){
 let browser,ws;
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 try{
 fs.writeFileSync(file,'<!doctype html><html><meta charset="utf-8"><body><section><input id="boardImageA"></section><section><div id="blueprintBox"></div></section><section><div id="predictionBox"></div></section><div id="economicsBox"></div><pre id="result">PENDING</pre><script>var API="https://boardsensestaging-staging.up.railway.app";window.__boardSenseProtectedRecoveryStaging=true;</script>'+scripts+'<script>'+tests+'</script></body></html>');
 const profile=path.join(temp,'profile');
 browser=spawn(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--window-size=390,844','--remote-debugging-port=0','--user-data-dir='+profile,pathToFileURL(file).href],{stdio:'ignore'});
 let port;
 for(let i=0;i<100;i++){try{port=Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]);if(port)break}catch(_){}await delay(100)}
 assert.ok(port,'local browser debugging port');
 let target;
 for(let i=0;i<100;i++){try{const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1000)})).json();target=tabs.find(x=>x.type==='page'&&x.url===pathToFileURL(file).href);if(target)break}catch(_){}await delay(100)}
 assert.ok(target,'local fixture tab');
 ws=new WebSocket(target.webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('CDP connection timeout')),5000);ws.addEventListener('open',()=>{clearTimeout(timeout);resolve()},{once:true});ws.addEventListener('error',()=>{clearTimeout(timeout);reject(Error('CDP connection failed'))},{once:true})});
 let id=0;
 async function result(){
   const request=++id;
   return new Promise((resolve,reject)=>{
     const timeout=setTimeout(()=>{ws.removeEventListener('message',handler);reject(Error('CDP evaluation timeout'))},3000);
     function handler(e){const data=JSON.parse(e.data);if(data.id!==request)return;clearTimeout(timeout);ws.removeEventListener('message',handler);resolve(data.result?.result?.value)}
     ws.addEventListener('message',handler);
     ws.send(JSON.stringify({id:request,method:'Runtime.evaluate',params:{expression:"document.getElementById('result')?.textContent",returnByValue:true}}));
   });
 }
 let status;
 for(let i=0;i<300;i++){status=await result();if(status&&status!=='PENDING')break;await delay(100)}
 assert.equal(status,'SPIKE_INSPECTION_BROWSER_PASS','Browser checks: '+status);
 console.log('PASS: Chromium six original inspection dialogs, exact same-name file identity, recovery marker crop, reset, zero extra analysis');
 }finally{if(ws)ws.close();if(browser){browser.kill();await Promise.race([new Promise(r=>browser.once('exit',r)),delay(1000)])}fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
