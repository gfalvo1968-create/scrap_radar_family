const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
 const context=await browser.newContext();
 const unexpected=[];
 await context.route('**/*',r=>{unexpected.push(r.request().url());return r.abort()});
 await context.addInitScript(()=>{window.API='https://offline.invalid';window.fetch=async url=>{if(String(url).endsWith('/market-intelligence'))return {ok:true,json:async()=>({status:'unavailable',metals:{}})};throw Error('Unexpected fetch '+url)}});
 const page=await context.newPage();
 await page.setContent('<div id="dashboard"><section><div id="blueprintBox"></div></section></div>');
 const dashboard=fs.readFileSync('board_sense.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
 await page.addScriptTag({content:dashboard});
 await page.addScriptTag({content:fs.readFileSync('board_case_report.js','utf8')});
 for(const [grade,confidence,score,category] of [['LOW',33,0,'board_low'],['MEDIUM',60,3,'board_mid'],['HIGH',90,12,'board_high']]){
 const result=await page.evaluate(({grade,confidence,score,category})=>{
 const d={board_type:'Synthetic grade fixture',grade,confidence,score};
 const dashboard=renderRecovery(d);
 const canvas=document.createElement('canvas');canvas.width=180;canvas.height=110;canvas.getContext('2d').fillRect(0,0,180,110);
 const url=canvas.toDataURL('image/jpeg');
 const views=Array.from({length:6},(_,i)=>({view_number:i+1,board_blueprint:{available:true,image_url:url,coordinate_space:{kind:'source_image_pixels',width:360,height:220,preview_width:180,preview_height:110},component_index:[{number:i+1,label:'Synthetic candidate',detector_label:i===0?'Plated contact / keypad pad':'Solder joint',box:{x:36,y:22,w:72,h:44}}]}}));
 window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{blocked:false,payload:{photo_count:6,views,combined:d}}}));
 const el=document.getElementById('boardCaseReport'),t=el.textContent;
 return {dashboard:dashboard.includes(grade),grade:t.includes('Grade '+grade),identity:t.includes('Identity '+confidence+'%'),score:t.includes('Observed-feature score '+score),category:t.includes(category),unknown:t.includes('Pay Dirt inspection eligible: NOT PROVEN'),photos:el.querySelectorAll('.case-photo').length,au:el.querySelectorAll('.case-au-label').length};
 },{grade,confidence,score,category});
 for(const k of ['dashboard','grade','identity','score','category','unknown'])assert.equal(result[k],true,grade+' '+k);
 assert.equal(result.photos,6);assert.equal(result.au,1);console.log('PASS '+grade+' dashboard/report and candidate safeguards');
 }
 assert.deepEqual(unexpected,[]);console.log('PASS zero network requests');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
