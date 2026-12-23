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
 const result=await page.evaluate(async()=>{
  const cases=[['true',true,'YES'],['false',false,'NO'],['missing',undefined,'NOT PROVEN'],['null',null,'NOT PROVEN'],['string false','false','NOT PROVEN'],['string true','true','NOT PROVEN'],['zero',0,'NOT PROVEN'],['one',1,'NOT PROVEN'],['empty','','NOT PROVEN'],['object',{},'NOT PROVEN'],['array',[],'NOT PROVEN']];
  const out=[];
  for(const [name,value,expected] of cases){
   const combined={board_type:'General PCB',grade:'MEDIUM',confidence:60,score:3,object_gate:{confirmed_pcb:true},same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD',same_board:true},three_answers:{identity:{answer:'General PCB'},recovery:{grade:'MEDIUM'}}};
   if(name!=='missing')combined.pay_dirt_ready=value;
   const views=Array.from({length:6},(_,i)=>({view_number:i+1,board:'synthetic-'+i,board_blueprint:{available:true,image_url:'data:image/jpeg;base64,YQ==',component_index:[]}}));
   window.__renderCompletedCase({photo_count:6,views,combined},'auto',6);
   const read=id=>document.getElementById(id).textContent.match(/Pay Dirt inspection eligible:\s*(YES|NO|NOT PROVEN)/)?.[1];
   out.push({name,expected,dashboard:read('recoveryBox'),report:read('boardCaseReport'),visible:!document.getElementById('boardCaseReport').hidden});
  }
  await new Promise(r=>setTimeout(r,100));
  return {out,fetchLog:window.__fetchLog};
 });
 for(const x of result.out){assert.equal(x.dashboard,x.expected,JSON.stringify(x));assert.equal(x.report,x.expected,JSON.stringify(x));assert.ok(x.visible)}
 assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
 assert.ok(result.fetchLog.every(x=>x.path==='/market-intelligence'&&x.method==='GET'));
 assert.ok(requests.every(([m])=>m==='GET'));
 console.log(JSON.stringify({cases:result.out,marketMocks:result.fetchLog.length,unexpectedRequests:unexpected,pageErrors:errors,staticRequests:requests.length},null,2));
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
