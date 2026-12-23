const http=require('http'),fs=require('fs'),path=require('path');
const {chromium}=require('playwright');
const allowed=new Set(['/parent.html','/parent.js','/child.html','/fixture.js','/dispatch.js','/board_case_report.js']);
const root=__dirname, requests=[];
const server=http.createServer((req,res)=>{
  requests.push({method:req.method,url:req.url});
  if(req.method!=='GET'||!allowed.has(req.url)){res.writeHead(403);res.end('Blocked');return}
  res.setHeader('Content-Type',req.url.endsWith('.js')?'application/javascript':'text/html');
  res.setHeader('Cache-Control','no-store');
  res.end(fs.readFileSync(path.join(root,req.url.slice(1))));
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  const context=await browser.newContext(); const page=await context.newPage();
  const external=[];
  const origin=`http://127.0.0.1:${server.address().port}`;
  await context.route('**/*',async route=>{
    const r=route.request();const u=new URL(r.url());
    if(u.origin===origin&&r.method()==='GET'&&allowed.has(u.pathname)&&!u.search)return route.continue();
    external.push(r.method()+' '+r.url());return route.abort();
  });
  page.on('request',r=>{if(!r.url().startsWith(`http://127.0.0.1:${server.address().port}/`))external.push(r.url())});
  page.on('console',m=>{if(m.type()==='error')console.error('CONSOLE',m.text())});
  await page.goto(`http://127.0.0.1:${server.address().port}/parent.html`);
  const frame=page.frameLocator('#bs');
  await frame.locator('#fixture-status').getByText('Six synthetic images decoded').waitFor();
  await frame.locator('#case-market').getByText('Market price unavailable').first().waitFor();
  await frame.locator('#case-weight').fill('453.59237');
  await frame.locator('#case-price').fill('5');
  const check=await frame.locator('body').evaluate(body=>({
    photos:[...body.querySelectorAll('#boardCaseReport .case-map-card')].map(x=>x.querySelector('b').textContent),
    images:[...body.querySelectorAll('#boardCaseReport .case-photo')].map(x=>({complete:x.complete,width:x.naturalWidth})),
    value:body.querySelector('#case-value').textContent,
    sell:body.querySelector('#case-sell-whole-value').textContent,
    grade:body.querySelector('.case-head span').textContent,
    pay:body.querySelector('.case-grid .case-card').textContent,
    market:body.querySelector('#case-market').textContent,
    fetches:window.__t09FetchAttempts
  }));
  await page.evaluate(()=>{window.__t09PrintCapture=[];window.print=()=>{let e=document.querySelector('body>#boardCaseReport');window.__t09Decode=Promise.all([...e.querySelectorAll('.case-photo')].map(img=>img.decode().then(()=>true,()=>false)));window.__t09PrintCapture.push({images:e.querySelectorAll('.case-photo').length,value:e.querySelector('#case-weight').value,price:e.querySelector('#case-price').value,style:[...document.head.querySelectorAll('style')].some(s=>s.textContent.includes('@media print'))});}});
  await frame.locator('#case-print').click();
  const printed=await page.evaluate(async()=>{let decoded=await window.__t09Decode;let a=window.__t09PrintCapture;window.dispatchEvent(new Event('afterprint'));return {calls:a,decoded,cleaned:!document.querySelector('body>#boardCaseReport')}});
  const ok=check.photos.length===6&&check.images.every(x=>x.complete&&x.width===640)&&check.photos[2].includes('unmarked reference')&&check.photos[5].includes('unmarked reference')&&check.value==='$5.00'&&check.sell.includes('$5.00')&&check.grade.includes('MEDIUM')&&check.grade.includes('60%')&&check.grade.includes('score 3')&&check.pay.includes('NOT PROVEN')&&check.market.includes('Market price unavailable')&&check.fetches.length===1&&check.fetches[0].url==='https://offline.invalid/market-intelligence'&&printed.decoded.length===6&&printed.decoded.every(Boolean)&&printed.calls.length===1&&printed.calls[0].images===6&&printed.calls[0].value==='453.59237'&&printed.calls[0].price==='5'&&printed.calls[0].style&&printed.cleaned&&external.length===0&&requests.every(r=>r.method==='GET'&&allowed.has(r.url));
  console.log(JSON.stringify({ok,check,printed,requests,external},null,2));if(!ok)process.exitCode=1;
  await context.close();
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
