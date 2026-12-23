const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=process.cwd();
const requests=[];
const server=http.createServer((req,res)=>{
 requests.push([req.method,req.url]);
 if(req.method!=='GET'||!['/','/board_case_tray.js','/board_case_report.js','/board_price_reference.js'].includes(req.url)){res.writeHead(403);return res.end('blocked')}
 let name=req.url==='/'?'board_sense.html':req.url.slice(1),s=fs.readFileSync(path.join(root,name),'utf8');
 if(name==='board_sense.html')s=s.replace('</body>','<script src="/board_case_tray.js"></script><script src="/board_price_reference.js"></script><script src="/board_case_report.js"></script></body>');
 // Expose the existing completed-case renderer in the local test copy only.
 if(name==='board_case_tray.js')s=s.replace(/\}\)\(\);\s*$/,'window.__renderCompletedCase=renderCompletedCase;})();');
 res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':'text/html');
 res.end(s);
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const ctx=await browser.newContext();let unexpected=[];
 await ctx.route('**/*',r=>{let u=new URL(r.request().url());if(u.origin===origin&&r.request().method()==='GET'&&['/','/board_case_tray.js','/board_case_report.js','/board_price_reference.js'].includes(u.pathname))return r.continue();unexpected.push(r.request().method()+' '+u.origin+u.pathname);return r.abort()});
 await ctx.addInitScript(()=>{
  window.__fetchLog=[];
  window.fetch=async (url,opts)=>{let u=new URL(url,location.href);window.__fetchLog.push({path:u.pathname,method:opts?.method||'GET'});if(u.pathname!=='/market-intelligence'||(opts?.method&&opts.method!=='GET'))throw Error('Unexpected fetch');return {ok:true,json:async()=>({status:'unavailable',metals:{}})}};
  window.print=()=>{};
 });
 const page=await ctx.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.waitForFunction(()=>typeof window.__renderCompletedCase==='function');
 await page.locator('#enterDashboardBtn').click();

 for(const [orientation,width,height] of [['portrait',768,1024],['landscape',1024,768]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>{
   const views=Array.from({length:6},(_,i)=>{
    const c=document.createElement('canvas');c.width=640;c.height=420;const g=c.getContext('2d');g.fillStyle='#143e32';g.fillRect(0,0,640,420);g.fillStyle='white';g.fillText('Synthetic photo '+(i+1),40,50);
    const ref=i===2||i===5;
    return {view_number:i+1,board:'synthetic-'+i,board_blueprint:{available:!ref,delivery_mode:ref?'inline_reference_no_store':undefined,image_url:c.toDataURL('image/jpeg'),marker_count:ref?0:1,board_region_guard:{active:true},message:ref?'Outline withheld for safe reference.':undefined,coordinate_space:{kind:'source_image_pixels',width:640,height:420,preview_width:640,preview_height:420},component_index:ref?[]:[{number:i+1,label:'Synthetic region '+(i+1),detector_label:'IC-like package',box:{x:40,y:45,w:130,h:65}}]}};
   });
   window.__renderCompletedCase({photo_count:6,views,combined:{board_type:'General PCB',grade:'MEDIUM',confidence:60,score:3,pay_dirt_ready:false,object_gate:{confirmed_pcb:true},same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD',same_board:true}}},'auto',6);
  });
  const buttons=page.locator('#boardCaseReport .case-photo-button');
  assert.equal(await buttons.count(),6);
  for(let i=0;i<6;i++){
   await buttons.nth(i).click();
   const dialog=page.locator('#case-photo-dialog');
   assert.ok(await dialog.evaluate(d=>d.open));
   const title=await dialog.locator('h3').textContent();
   assert.ok(title.startsWith('Photo '+(i+1)),title);
   assert.equal(title.includes('Unmarked reference'),i===2||i===5);
   const src=await buttons.nth(i).locator('img').getAttribute('src');
   assert.equal(await dialog.locator('img').getAttribute('src'),src);
   assert.equal(await dialog.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth}),640);
   if(i===2||i===5)assert.equal(await dialog.locator('.case-metal-overlay').evaluate(e=>e.hidden),true);
   await dialog.locator('button').click();
   assert.equal(await dialog.evaluate(d=>d.open),false);
  }
  const heading=await page.locator('#boardCaseReport .case-head').textContent();
  for(const t of ['MEDIUM','60%','score 3'])assert.ok(heading.includes(t),t);
  console.log('PASS '+orientation+': six matching images decoded and closed; references 3/6 unmarked; grade/confidence/score preserved.');
 }
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 console.log('PASS T11: 12/12 synthetic Chromium enlargement checks, no external requests.');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
