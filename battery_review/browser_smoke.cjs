'use strict';
// Optional local Chromium smoke test. Uses synthetic identities and a temporary database.
const {spawn}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),net=require('node:net');
const assert=require('node:assert/strict');
const {openStore}=require('./store.cjs');
const {createServer}=require('./server.cjs');
const owner='11111111-1111-4111-8111-111111111111',reviewer='22222222-2222-4222-8222-222222222222',factor='33333333-3333-4333-8333-333333333333';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'battery-browser-'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  let server,store,chrome,ws;
  try {
    const port=await new Promise(r=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>r(p));});});
    const origin='http://127.0.0.1:'+port;
    store=openStore(path.join(dir,'inventory.sqlite'));
    store.setGrant(owner,reviewer,'Synthetic qualification',['Review'],'2099-01-01T00:00:00.000Z');
    const auth={login:async email=>email.split('@')[0],user:async token=>({id:token==='owner'?owner:reviewer,aal:token==='reviewer2'?'aal2':'aal1',factors:[factor]}),mfa:async()=> 'reviewer2'};
    server=createServer({store,auth,origin});
    await new Promise(r=>server.listen(port,'127.0.0.1',r));
    chrome=spawn(process.env.CHROMIUM || '/usr/bin/chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--remote-debugging-port=0','--user-data-dir='+dir+'/chrome','about:blank'],{stdio:'ignore'});
    let portFile=dir+'/chrome/DevToolsActivePort';
    for(let i=0;i<100&&!fs.existsSync(portFile);i++) await sleep(100);
    const debugPort=Number(fs.readFileSync(portFile,'utf8').split('\n')[0]);
    const pages=await (await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json();
    ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
    await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
    let seq=0;const pending=new Map();
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(Error(m.error.message)):r(m.result);}};
    const call=(method,params={})=>new Promise((r,j)=>{const id=++seq;pending.set(id,[r,j]);ws.send(JSON.stringify({id,method,params}));});
    const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
    const wait=async expression=>{for(let i=0;i<100;i++){if(await evaluate(expression))return;await sleep(100);}throw Error('Timed out: '+expression+' status: '+await evaluate("document.getElementById('status')?.textContent"));};
    await call('Page.enable');
    await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
    await call('Page.navigate',{url:origin});
    await wait("!!document.getElementById('login') && document.readyState==='complete'");
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true);
    await evaluate("document.getElementById('login').elements.email.value='owner@example.test';document.getElementById('login').elements.password.value='test';document.getElementById('login').requestSubmit()");
    await wait("!document.getElementById('workspace').hidden");
    await evaluate(`(()=>{const f=document.getElementById('intake'),e=f.elements; e.id.value='TEST1';e.name.value='Synthetic';e.count.value='2';e.mass.value='1';e.chemistry.value='Lithium-ion';e.documented.checked=true;e.application.value='Portable';e.condition.value='Swollen';e.evidence.value='Synthetic label';e.date.value='2026-01-01';f.requestSubmit();})()`);
    await wait("document.getElementById('lots').textContent.includes('TEST1')");
    await evaluate("document.getElementById('logout').click();document.getElementById('login').elements.email.value='reviewer@example.test';document.getElementById('login').elements.password.value='test';document.getElementById('login').requestSubmit()");
    await wait("!document.getElementById('workspace').hidden");
    await evaluate("document.getElementById('mfa').elements.code.value='123456';document.getElementById('mfa').requestSubmit()");
    await wait("document.getElementById('mfa').hidden");
    await evaluate(`(()=>{const o=document.getElementById('owners');o.value='${owner}';o.dispatchEvent(new Event('change'));})()`);
    await wait("document.getElementById('lots').textContent.includes('TEST1')");
    await evaluate("document.querySelector('#lots button').click()");
    // Active swelling must still block clearance on the server.
    await evaluate("document.getElementById('review').elements.reason.value='Synthetic';document.getElementById('review').elements.evidence.value='Test';document.getElementById('review').requestSubmit()");
    await wait("document.getElementById('status').textContent.includes('Active conditions')");
    await call('Emulation.setDeviceMetricsOverride',{width:1024,height:768,deviceScaleFactor:1,mobile:false});
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true);
    assert.equal(store.list(owner,owner)[0].hold.level,'Review');
    console.log('Chromium synthetic phone/tablet layout, sign-in, intake, MFA and hold smoke passed');
  } finally {
    if(ws)ws.close();if(chrome)chrome.kill();if(server)await new Promise(r=>server.close(r));if(store)store.close();
    await sleep(300);fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200});
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
