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
message:ref?'Outline withheld for safe reference.':undefined,coordinate_space:{kind:'source_image_pixels',width:640,height:420,preview_width:640,preview_height:420},
component_index:ref?[]:[{number:i+1,label:'Synthetic region '+(i+1),detector_label:i===0?'Plated contact / keypad pad':'IC-like package',box:{x:40,y:45,w:130,h:65}}]}}});
const payload={photo_count:6,views,combined:{board_type:'Synthetic print verification - not a live diagnosis',grade:'MEDIUM',confidence:60,score:3,pay_dirt_ready:null,same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}}};
window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{payload,blocked:false}}));
`;
const file=path.join(dir,'fixture.html'),pdf=path.join(output,'Board_Sense_Synthetic_Print.pdf');
try {
 fs.writeFileSync(file,html.replace('</head>','<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:;"></head>').replace('</body>',()=>'<script>'+bootstrap+'</script><script>'+report+'</script><script>'+fixture+'</script></body>'));
 const dom=spawnSync(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--virtual-time-budget=10000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:60000,maxBuffer:10*1024*1024});
 assert.ifError(dom.error);assert.equal(dom.status,0,dom.stderr);assert.match(dom.stdout,/<section id="boardCaseReport"/);assert.equal((dom.stdout.match(/class="case-photo"/g)||[]).length>=6,true,'report rendered six photos');
 let run=spawnSync(chrome,['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND','--no-pdf-header-footer','--virtual-time-budget=10000','--print-to-pdf='+pdf,pathToFileURL(file).href],{encoding:'utf8',timeout:60000,maxBuffer:2*1024*1024});
 assert.ifError(run.error);assert.equal(run.status,0,run.stderr);assert.ok(fs.statSync(pdf).size>1000);console.log('Generated actual Chromium PDF from offline six-photo report');
 function command(tool,args){const p=spawnSync(tool,args,{encoding:'utf8'});assert.ifError(p.error);assert.equal(p.status,0,p.stderr);return p.stdout}
 const info=command('pdfinfo',[pdf]);console.log(info.split('\n').filter(l=>/^(Pages|Page size|File size):/.test(l)).join('\n'));
 const txt=command('pdftotext',['-layout',pdf,'-']);fs.writeFileSync(path.join(output,'printed-text.txt'),txt);console.log(txt);
 assert.match(txt,/Pay Dirt inspection eligible:\s*NOT PROVEN/);
 for(let i=1;i<=6;i++)assert.match(txt,new RegExp('Photo '+i+'\\s*[•]'));
 const imageRows=command('pdfimages',['-list',pdf]).split('\n').filter(line=>/^\s*\d+\s+\d+\s+image\s+640\s+420\b/.test(line));
 assert.equal(imageRows.length,6,'six real JPEG objects in PDF');
 for(const page of txt.split('\f').filter(x=>x.trim())){
  const last=page.trim().split('\n').at(-1).trim();
  assert.doesNotMatch(last,/^(Numbered board map|Whole-board value worksheet|Selective and deeper recovery|Scrap Radar metal market context)$/,'section title orphaned');
 }
 assert.match(txt,/Whole-board value worksheet/);assert.match(txt,/Scrap Radar metal market context/);
 assert.doesNotMatch(txt,/Click to enlarge|Print \/ Save PDF|Two-Sided Board Scan/);
 console.log('PASS: real PDF contains six labeled previews, Pay Dirt, value and market sections; no dashboard or enlargement controls.');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
