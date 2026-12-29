/* Run with Node and Playwright. All requests stay on the local test server. */
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const source = fs.readFileSync(path.resolve(__dirname, '../../board_case_report.js'), 'utf8');

async function main() {
  const server = http.createServer((req, res) => {
    if (req.url === '/report.js') { res.setHeader('Content-Type','text/javascript'); return res.end(source); }
    if (req.url === '/market-intelligence') { res.setHeader('Content-Type','application/json'); return res.end('{}'); }
    if (/^\/fixture\/[1-6]$/.test(req.url)) {
      res.setHeader('Content-Type','image/svg+xml');
      return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="green"/><text x="20" y="40">Board view '+req.url.slice(-1)+'</text></svg>');
    }
    if (req.url.startsWith('/broken')) { res.statusCode=404; return res.end('missing'); }
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><section><div id="blueprintBox"></div></section><script>window.API=location.origin</script><script src="/report.js"></script>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}) ,args:['--no-sandbox']});
    const page=await browser.newPage();
    await page.goto('http://127.0.0.1:'+server.address().port);
    async function sendCase(broken) {
      await page.evaluate((broken)=>{
        const views=Array.from({length:6},(_,i)=>({view_number:i+1,board_blueprint:{available:true,image_url:broken&&i===2?'/broken':'/fixture/'+(i+1),component_index:[{number:1,label:'Logic package',context_guard:'Inspect marking'}]}}));
        window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{payload:{views,combined:{board_type:'Test board',grade:'MANUAL REVIEW',confidence:60,score:3}}}}));
      },broken);
    }
    await sendCase(false);
    await page.locator('#case-weight').fill('123');
    const popupPromise=page.waitForEvent('popup');
    await page.locator('#case-print').click();
    const popup=await popupPromise;
    await popup.getByRole('button',{name:'Print / Save PDF'}).waitFor();
    await popup.waitForFunction(()=>!document.querySelector('button').disabled);
    assert.equal(await popup.locator('.print-view img').count(),6);
    assert.equal(await popup.locator('.print-view .case-index-item').count(),6);
    assert.equal(await popup.locator('input').count(),0);
    assert.match(await popup.locator('#boardCaseReport').innerText(),/123/);
    await popup.evaluate(()=>{window.print=()=>{window.printCalls=(window.printCalls||0)+1}});
    await popup.getByRole('button',{name:'Print / Save PDF'}).click();
    assert.equal(await popup.evaluate(()=>window.printCalls),1);
    const pdf=await popup.pdf({format:'Letter',printBackground:true});
    assert.ok(pdf.length>5000);
    if(process.env.PRINT_TEST_PDF)fs.writeFileSync(process.env.PRINT_TEST_PDF,pdf);
    await popup.close();
    await sendCase(true);
    const failedPromise=page.waitForEvent('popup');
    await page.locator('#case-print').click();
    const failed=await failedPromise;
    await failed.getByText('An image could not load.',{exact:false}).waitFor();
    assert.equal(await failed.getByRole('button',{name:'Print / Save PDF'}).isDisabled(),true);
    console.log('PASS: six views, paired notes, entered values, print action, PDF and failed-image guard');
  } finally { if(browser)await browser.close(); await new Promise(resolve=>server.close(resolve)); }
}
main().catch(error=>{console.error(error);process.exitCode=1});
