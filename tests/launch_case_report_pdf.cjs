/* Offline fixture: print actual report renderer with dashboard markup and synthetic JPEGs only. */
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process'),{pathToFileURL}=require('node:url');
const chrome=['google-chrome','google-chrome-stable','chromium','chromium-browser'].find(x=>spawnSync(x,['--version'],{encoding:'utf8'}).status===0);
assert.ok(chrome,'Chromium required');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'board-print-'));
const output=path.resolve(process.env.BOARD_PRINT_OUTPUT||'.print-evidence');fs.mkdirSync(output,{recursive:true});
const html=fs.readFileSync('board_sense.html','utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const report=fs.readFileSync('board_case_report.js','utf8').replace(/<\/script/gi,'<\\/script');
const bootstrap=`
var API='https://offline.invalid';
window.fetch=async()=>({ok:true,json:async()=>({status:'unavailable',metals:{}})});
document.getElementById('splash').style.display='none';
document.getElementById('dashboard').style.display='block';
`;
const fixture=`
const jpeg=i=>{const c=document.createElement('canvas');c.width=640;c.height=420;const x=c.getContext('2d');
x.fillStyle='#143e32';x.fillRect(0,0,640,420);
for(let n=0;n<9;n++){x.fillStyle=n%2?'#181c1c':'#bdac65';x.fillRect(40+(n%3)*190,45+Math.floor(n/3)*110,130,65);}
x.fillStyle='white';x.font='bold 28px Arial';x.fillText('SYNTHETIC PHOTO '+i,35,400);return c.toDataURL('image/jpeg',.75)};
const views=Array.from({length:6},(_,i)=>{const ref=i===2||i===5;return {view_number:i+1,board_blueprint:{
available:!ref,delivery_mode:ref?'inline_reference_no_store':undefined,image_url:jpeg(i+1),marker_count:ref?0:1,board_region_guard:{active:true},
message:ref?'Outline withheld for safe reference '+(i+1)+'.':undefined,coordinate_space:{kind:'source_image_pixels',width:640,height:420,preview_width:640,preview_height:420},
component_index:ref?[]:[{number:i+1,label:'Synthetic region '+(i+1),detector_label:i===0?'Plated contact / keypad pad':'IC-like package',box:{x:40,y:45,w:130,h:65}}]}}});
const payload={photo_count:6,views,combined:{board_type:'Synthetic print verification - not a live diagnosis',grade:'MEDIUM',confidence:60,score:3,pay_dirt_ready:null,same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD_SYNTHETIC_LONG_IDENTIFIER_FOR_PRINT_WRAP_VERIFICATION_WITHOUT_SPACES_1234567890'}}};
if (${process.env.SPIKE_CARD_REVIEW === "1"}) {
 Object.assign(payload.combined,{board_type:'General PCB',confidence:54,equipment_subtype:{inspection_only:true,subtype:'Possible expansion card'}});
 payload.combined.same_board_verification.same_board=true;
}
window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{payload,blocked:false}}));
document.querySelector('.case-inspection-only').open=true;
`;
const file=path.join(dir,'fixture.html'),pdf=path.join(output,'Board_Sense_Synthetic_Print.pdf');
try {
 fs.writeFileSync(file,html.replace('</head>','<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:;"></head>').replace('</body>',()=>'<script>'+bootstrap+'</script><script>'+report+'</script><script>'+fixture+'</script></body>'));
 const dom=spawnSync(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--virtual-time-budget=10000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:60000,maxBuffer:10*1024*1024});
 assert.ifError(dom.error);assert.equal(dom.status,0,dom.stderr);assert.match(dom.stdout,/<section id="boardCaseReport"/);assert.equal((dom.stdout.match(/class="case-photo"/g)||[]).length>=6,true,'report rendered six photos');
 function command(tool,args){const p=spawnSync(tool,args,{encoding:'utf8'});assert.ifError(p.error);assert.equal(p.status,0,p.stderr);return p.stdout}
 const original=fs.readFileSync(file,'utf8');
 for(const orientation of ['portrait','landscape']){
 const dest=orientation==='portrait'?pdf:path.join(output,'Board_Sense_Synthetic_Print_Landscape.pdf');
 fs.writeFileSync(file,original.replace('</head>','<style>@page{size:letter '+orientation+'}</style></head>'));
 command(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--no-pdf-header-footer','--virtual-time-budget=10000','--print-to-pdf='+dest,pathToFileURL(file).href]);
 assert.ok(fs.statSync(dest).size>1000);
 const info=command('pdfinfo',[dest]);console.log(orientation,info.split('\n').filter(l=>/^(Pages|Page size|File size):/.test(l)).join('\n'));
 const txt=command('pdftotext',['-layout',dest,'-']);fs.writeFileSync(path.join(output,'printed-text-'+orientation+'.txt'),txt);
 if(process.env.SPIKE_CARD_REVIEW==='1'){
   assert.ok(txt.includes('Possible expansion card (low confidence)'));
   assert.ok(txt.includes('Family confidence 54%'));
 }
 assert.doesNotMatch(txt,/Material inspection evidence|Recoverable grams: unmeasured/);
 assert.match(txt,/Pay Dirt inspection eligible:\s*NOT PROVEN/);
 const size=info.match(/Page size:\s+([\d.]+) x ([\d.]+) pts/);
 assert.ok(size,'page dimensions available');
 const width=Number(size[1]),height=Number(size[2]);
 assert.equal(width>height,orientation==='landscape','requested paper orientation');
 const identityColumn=command('pdftotext',['-f','1','-l','1','-x','0','-y','0','-W',String(Math.floor(width/2)),'-H',String(Math.ceil(height)),'-layout',dest,'-']);
 assert.ok(identityColumn.replace(/\s/g,'').includes('OPERATOR_CONFIRMED_SAME_BOARD_SYNTHETIC_LONG_IDENTIFIER_FOR_PRINT_WRAP_VERIFICATION_WITHOUT_SPACES_1234567890'),'full long identifier printed');
 const pages=txt.split('\f').filter(x=>x.trim());
 const imageRows=command('pdfimages',['-list',dest]).split('\n').filter(line=>/^\s*\d+\s+\d+\s+image\s+640\s+420\b/.test(line));
 assert.equal(imageRows.length,6,'six complete JPEG objects in PDF');
 const imagePages=imageRows.map(row=>Number(row.trim().split(/\s+/)[0]));
 for(let i=1;i<=6;i++){
   const heading=new RegExp('Photo '+i+'\\s*[•]');
   const matches=pages.map((page,j)=>heading.test(page)?j+1:0).filter(Boolean);
   assert.deepEqual(matches,[imagePages[i-1]],'photo '+i+' heading and full image on same page exactly once');
   const page=pages[imagePages[i-1]-1],start=page.search(heading);
   const next=page.slice(start+1).search(/Photo \d+\s*[•]/);
   const card=page.slice(start,next===-1?undefined:start+1+next).replace(/\s+/g,' ');
   if(i===3||i===6){assert.ok(card.includes('Outline withheld for safe reference '+i+'.'));assert.ok(card.includes('No Au or Ag locations marked.'));}
   else assert.ok(card.includes('Ag: not established by this photo.'),'photo '+i+' description on same page');
 }
 for(const page of pages){
   const last=page.trim().split('\n').at(-1).trim();
   assert.doesNotMatch(last,/^(Numbered board map|Whole-board value worksheet|Selective and deeper recovery|Scrap Radar metal market context)$/,'section title orphaned');
 }
 // Regression for the physical iPad: each non-photo section starts with its
 // own heading and complete first/last card content, never on a photo page.
 const sectionPage=(heading,required)=>{
   const found=pages.map((page,i)=>page.includes(heading)?i:-1).filter(i=>i>=0);
   assert.equal(found.length,1,heading+' occurs exactly once');
   const n=found[0],content=pages[n].replace(/\s+/g,' ');
   assert.ok(pages[n].trimStart().startsWith(heading),heading+' begins its own page');
   for(const phrase of required)assert.ok(content.includes(phrase),heading+' retains '+phrase);
   assert.ok(!imagePages.includes(n+1),heading+' not stranded below a photo');
   return n;
 };
 // Check each index card in its own PDF column, not interleaved layout
 // text from two neighboring cards. Wrapping inside a card is legitimate.
 const indexHeading=/Photo [1245]: Synthetic region [1245]/g;
 const indexCaption=/Visible component candidate; composition not assayed\./g;
 const columns=pages.map((_,i)=>[0,1].map(col=>command('pdftotext',['-f',String(i+1),'-l',String(i+1),'-x',String(Math.floor(col*width/2)),'-y','0','-W',String(Math.ceil(width/2)),'-H',String(Math.ceil(height)),'-layout',dest,'-']).replace(/\s+/g,' ')));
 for(const i of [1,2,4,5]){
   const label='Photo '+i+': Synthetic region '+i;
   const hits=columns.flat().filter(p=>p.includes(label));
   assert.equal(hits.length,1,label+' printed exactly once in its column');
   const rest=hits[0].slice(hits[0].indexOf(label)+label.length);
   const next=rest.search(indexHeading);
   const card=next===-1?rest:rest.slice(0,next);
   assert.match(card,/Visible component candidate; composition not assayed\./,label+' caption on same page and column');
 }
 for(const pair of columns)for(const column of pair){
   assert.equal((column.match(indexHeading)||[]).length,(column.match(indexCaption)||[]).length,'no detached index captions in a page column');
 }
 assert.match(pages.at(-1),/This is a working board report\./,'final explanatory note retained');
 const valuePage=sectionPage('Whole-board value worksheet',['Estimated value','Buyer board category','Board weight (grams)','No whole-board estimate']);
 const recoveryPage=sectionPage('Selective and deeper recovery',['SELL WHOLE','SELECTIVE HARVEST','DEEPER RECOVERY','assay and refiner terms matter.']);
 const marketPage=sectionPage('Scrap Radar metal market context',['Gold','Silver','Platinum','Palladium','Iridium','Recoverable quantity unmeasured']);
 assert.ok(valuePage<recoveryPage&&recoveryPage<marketPage,'sections appear in order');
 assert.match(txt,/Whole-board value worksheet/);assert.match(txt,/Scrap Radar metal market context/);
 assert.doesNotMatch(txt,/Click to enlarge|Print \/ Save PDF|Two-Sided Board Scan/);
 const bbox=command('pdftotext',['-bbox',dest,'-']);
 for(const p of bbox.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)){
   for(const w of p[3].matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)"/g)){
     assert.ok(+w[1]>=0&&+w[3]<=+p[1]+1&&+w[2]>=0&&+w[4]<=+p[2]+1,'printed text within page');
   }
 }
 // Reproduce the real iPad issue with entered worksheet values; both printed sections must agree.
 const populated=path.join(output,'Board_Sense_Populated_'+orientation+'.pdf');
 const populatedHtml=fs.readFileSync(file,'utf8').replace('</body>',()=>'<script>document.getElementById("case-weight").value="453.592";document.getElementById("case-weight").dispatchEvent(new Event("input"));document.getElementById("case-price").value="5";document.getElementById("case-price").dispatchEvent(new Event("input"));</script></body>');
 fs.writeFileSync(file,populatedHtml);
 command(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--no-pdf-header-footer','--virtual-time-budget=10000','--print-to-pdf='+populated,pathToFileURL(file).href]);
 const populatedPages=command('pdftotext',['-layout',populated,'-']).split('\f');
 const worksheet=populatedPages.find(page=>page.includes('Whole-board value worksheet')).replace(/\s+/g,' ');
 const recovery=populatedPages.find(page=>page.includes('Selective and deeper recovery')).replace(/\s+/g,' ');
 assert.ok(worksheet.includes('$5.00')&&worksheet.includes('453.592'),'worksheet print retains entered weight and computed estimate');
 assert.match(recovery,/SELL WHOLE • ESTIMATED VALUE Estimated gross sale: \$5\.00 \(not guaranteed\)/);
 assert.match(recovery,/SELECTIVE HARVEST • ESTIMATED VALUE No measured yield \/ buyer offer entered/);
 assert.match(recovery,/DEEPER RECOVERY • ESTIMATED VALUE No measured yield \/ buyer offer entered/);
 console.log('PASS '+orientation+': populated worksheet and Sell Whole print the same $5.00 estimate.');
 console.log('PASS '+orientation+': six photo groups on pages '+imagePages.join(',')+'; long identifier intact; no dashboard or enlargement controls.');
 }
}finally{fs.rmSync(dir,{recursive:true,force:true})}
