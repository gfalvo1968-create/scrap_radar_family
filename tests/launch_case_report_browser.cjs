/* Isolated browser fixture; no live API calls or private board photos. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {spawnSync}=require('node:child_process');
const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync(x,['--version'],{encoding:'utf8'}).status===0);
assert.ok(chrome,'A working Chromium/Chrome browser is required for this checkpoint');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'spike-report-browser-'));
const file=path.join(temp,'fixture.html');
const report=fs.readFileSync('board_case_report.js','utf8');
const tests=`
(async function(){
 const check=(x,n)=>{if(!x)throw Error(n)};
 const E=id=>document.getElementById(id);
 const q=s=>Array.from(document.querySelectorAll(s));
 const fixture=i=>{const c=document.createElement('canvas');c.width=180;c.height=110;const ctx=c.getContext('2d');ctx.fillStyle='rgb('+(20+i*30)+',65,40)';ctx.fillRect(0,0,180,110);ctx.fillStyle='white';ctx.fillText('SYNTHETIC '+i,30,50);return c.toDataURL('image/jpeg')};
 const urls=Array.from({length:6},(_,i)=>fixture(i+1));
 const payload={photo_count:6,views:urls.map((url,i)=>({view_number:i+1,object_gate:{mode:"board"},board_blueprint:{available:true,frame_identity_gate:{block_analysis:false},image_url:url,coordinate_space:{kind:'source_image_pixels',width:360,height:220,preview_width:180,preview_height:110},component_index:[{number:i+1,label:'Synthetic detector candidate',detector_label:i===0||i===5?'Plated contact / keypad pad':'Solder joint',box:{x:36,y:22,w:72,h:44}}]}})),combined:{board_type:'Synthetic UI fixture',grade:'MEDIUM',same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}}};
if (${process.env.SPIKE_CARD_REVIEW === "1"}) {
 Object.assign(payload.combined,{board_type:'General PCB',confidence:54,equipment_subtype:{inspection_only:true,subtype:'Possible expansion card'}});
 payload.combined.same_board_verification.same_board=true;
}
 const render=()=>window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{payload,blocked:false}}));
 render();
 if (payload.combined.equipment_subtype) {
  const heading=E('boardCaseReport').querySelector('h2');
  check(heading.textContent==='Possible expansion card (low confidence)','review heading');
  check(heading.scrollWidth<=heading.clientWidth+1,'heading overflow');
  check(E('boardCaseReport').textContent.includes('Family confidence 54%'),'family confidence');
 }
 await Promise.all(q('.case-photo').map(i=>i.decode()));
 check(E('boardCaseReport').textContent.includes('Pay Dirt inspection eligible: NOT PROVEN'),'missing Pay Dirt stays unknown');
 check(q('.case-map-card').length===6,'six report slots');
 check(q('.case-photo').length===6,'six image elements');
 check(q('.case-index-item').length===6,'six marker entries');
 const evidence=document.querySelector('.case-inspection-only');
 check(evidence&&!evidence.open,'read-only inspection panel collapsed by default');
 evidence.querySelector('summary').click();
 check(evidence.open&&evidence.textContent.includes('Photo 1 / marker 1')&&evidence.textContent.includes('Photo 6 / marker 6'),'material inspection panel shows exact candidate references');
 check(evidence.querySelectorAll('.case-card').length===7&&!evidence.textContent.includes('Photo 2 / marker 2'),'seven materials, no invented solder candidate');
 evidence.querySelector('summary').click();

 await new Promise(resolve=>setTimeout(resolve,10));
 check(q('.case-map-card .case-au-box').length===2,'only two Au candidate markers');
 check(q('.case-map-card .case-metal-overlay:not([hidden])').length===2,'aligned preview markers visible');
 const mark=q('.case-map-card .case-au-box')[0],map=mark.closest('.case-map-wrap'),mr=mark.getBoundingClientRect(),ir=map.querySelector('img').getBoundingClientRect();
 check(Math.abs((mr.left-ir.left)/ir.width-.1)<.015&&Math.abs((mr.top-ir.top)/ir.height-.1)<.015,'candidate aligns to source box');
 check(!q('.case-map-card .case-au-label').some(x=>x.textContent.includes('Ag')),'no invented Ag label');

 q('.case-photo').forEach((img,i)=>check(img.naturalWidth===180&&img.getAttribute('src')===urls[i],'decoded distinct image '+(i+1)));
 q('.case-photo-button')[5].click();
 check(E('case-photo-dialog').open,'dialog opens');
 check(E('case-photo-dialog-title').textContent.includes('Photo 6'),'sixth photo label');
 check(E('case-photo-dialog').querySelector('img').getAttribute('src')===urls[5],'correct enlarged photo');
 await E('case-photo-dialog').querySelector('img').decode();await new Promise(resolve=>setTimeout(resolve,10));
 check(!E('case-photo-dialog').querySelector('.case-metal-overlay').hidden,'sixth photo enlargement retains Au? candidate');
 check(E('case-photo-dialog').querySelector('.case-au-label').textContent==='Au? 6','enlarged marker belongs to selected view');

 E('case-photo-dialog').querySelector('button').click();
 check(!E('case-photo-dialog').open,'close works');
 payload.views[2].board_blueprint={available:false,message:'No safe detector region',component_index:[]};
 payload.views[4].board_blueprint.image_url='https://example.invalid/unsafe.jpg';
 render();
 await Promise.all(q('.case-photo').map(i=>i.decode()));
 check(q('.case-map-card').length===6,'unavailable views retain position');
 check(q('.case-photo').length===4,'unsafe/unavailable image withheld');
 check(q('.case-map-card')[2].textContent.includes('Photo 3 • Blueprint unavailable'),'missing photo message');
 check(q('.case-map-card')[4].textContent.includes('Photo 5 • Blueprint unavailable'),'unsafe photo message');
 check(q('.case-index-item').length===4,'no fabricated markers');
 // Reference fallback should restore all six image slots, not manufacture a blueprint.
 for(const i of [2,4])payload.views[i].board_blueprint={available:false,delivery_mode:'inline_reference_no_store',
  image_url:urls[i],marker_count:0,component_index:[],board_region_guard:{active:true},message:'Outline withheld',
  coordinate_space:{kind:'source_image_pixels',width:180,height:110,preview_width:180,preview_height:110}};
 render();
 await Promise.all(q('.case-photo').map(i=>i.decode()));
 check(q('.case-photo').length===6,'six previews including two unmarked references');
 check(q('.case-index-item').length===4,'reference has no index or invented markers');
 for(const i of [2,4]){
  const card=q('.case-map-card')[i];
  check(card.textContent.includes('Blueprint unavailable — unmarked reference'),'reference label '+i);
  check(!card.querySelector('.case-au-box'),'reference has no metal marker');
  card.querySelector('button').click();
  check(E('case-photo-dialog-title').textContent.includes('Unmarked reference'),'reference dialog label');
  check(E('case-photo-dialog').querySelector('img').getAttribute('src')===urls[i],'original reference order');
  E('case-photo-dialog').querySelector('button').click();
 }
 q('.case-photo-button')[3].click();
 check(E('case-photo-dialog').open,'dialog reopens');
 window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{blocked:true}}));
 check(!E('case-photo-dialog').open&&E('boardCaseReport').hidden,'blocked case closes and hides report');
 let printCount=0;window.print=()=>{printCount++};
 for(const [flag,label] of [[true,'YES'],[false,'NO'],[null,'NOT PROVEN'],['false','NOT PROVEN']]){
  payload.combined.pay_dirt_ready=flag;render();
  check(E('boardCaseReport').textContent.includes('Pay Dirt inspection eligible: '+label),'case report Pay Dirt '+label);
  E('case-print').click();
 }
 check(printCount===4,'print controls call browser print');
 E('result').textContent='SPIKE_REPORT_BROWSER_PASS';
})().catch(e=>document.getElementById('result').textContent='FAIL: '+e.message);
`;
try{
 fs.writeFileSync(file,'<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><section><div id="blueprintBox"></div></section><pre id="result">PENDING</pre><script>var API="https://boardsensestaging-staging.up.railway.app";window.fetch=async()=>({ok:true,json:async()=>({metals:{}})});</script><script>'+report.replace(/<\/script/gi,'<\\/script')+'</script><script>'+tests+'</script></body></html>');
 const run=spawnSync(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--window-size=390,844','--virtual-time-budget=10000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:45000,maxBuffer:10*1024*1024});
 if(run.error)throw run.error;
 assert.equal(run.status,0,run.stderr);
 const result=run.stdout.match(/<pre id="result">([^<]*)<\/pre>/)?.[1];
 assert.equal(result,'SPIKE_REPORT_BROWSER_PASS','Browser checks: '+result);
 console.log('PASS: Chromium rendered six distinct synthetic JPEGs, opened and closed photo 6, withheld unavailable maps, verified aligned Au? contact markers, and hid blocked reports');
}finally{fs.rmSync(temp,{recursive:true,force:true})}
