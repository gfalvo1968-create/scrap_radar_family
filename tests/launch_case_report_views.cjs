const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('board_case_report.js','utf8');
const context={API:'https://boardsensestaging-staging.up.railway.app',URL,window:{addEventListener(){}},document:{getElementById(){return null}}};
vm.createContext(context);
vm.runInContext(source.replace(/\}\)\(\);\s*$/, 'globalThis.test={photoViews,photoCard,wirePhotoMaps,blueprintUrl,auCandidates,auOverlay,syncAuOverlay};})();'),context);
const t=context.test,view=(i,url='data:image/jpeg;base64,YQ==')=>({view_number:i,board_blueprint:{available:true,image_url:url,component_index:[{number:i,label:'Detector candidate'}]}});
const payload={views:Array.from({length:6},(_,i)=>view(i+1))};
let views=t.photoViews(payload);
assert.deepEqual(Array.from(views,v=>v.label),['Photo 1','Photo 2','Photo 3','Photo 4','Photo 5','Photo 6']);
assert.equal(views.length,6);
for(const [i,v] of Array.from(views).entries()){
 const html=t.photoCard(v,i);
 assert.match(html,/data:image\/jpeg;base64,YQ==/);
 assert.doesNotMatch(html,/https:\/\/boardsensestaging-staging\.up\.railway\.appdata:/);
 assert.match(html,new RegExp('Enlarge Photo '+(i+1)));
}
console.log('PASS: six report maps retain original order and embedded image sources');
payload.views[2]={view_number:3,board_blueprint:{available:false,message:'No detector region',component_index:[{number:999}]}};
payload.views[4]=view(5,'https://untrusted.example/map.png');
views=t.photoViews(payload);
assert.equal(views.length,6);
assert.equal(views[2].url,null);
assert.equal(views[2].items.length,0);
assert.equal(views[4].url,null);
assert.match(t.photoCard(views[2],2),/Photo 3 • Blueprint unavailable/);
assert.doesNotMatch(t.photoCard(views[4],4),/<img/);
assert.equal(t.blueprintUrl(view(1,'/Static/map.png').board_blueprint),context.API+'/Static/map.png');
assert.equal(t.blueprintUrl(view(1,'/blueprints/map.png').board_blueprint),context.API+'/blueprints/map.png');
for(const url of ['//elsewhere/map.png','/Static/../x.png','/Static//x.png','javascript:alert(1)','data:image/svg+xml;base64,YQ=='])
 assert.equal(t.blueprintUrl(view(1,url).board_blueprint),null);
console.log('PASS: missing and unsafe maps stay unavailable without fabricated markers or external requests');
const listeners={};const image={src:'',alt:'',addEventListener(){},removeAttribute(name){this[name]=''}},title={textContent:''},closeButton={};
const dialog={open:false,querySelector(s){return s==='img'?image:s==='h3'?title:s==='button'?closeButton:null;},showModal(){this.open=true},close(){this.open=false;listeners.close()},addEventListener(n,f){listeners[n]=f}};
const missing={hidden:true};
const thumb={complete:true,naturalWidth:50,addEventListener(n,f){listeners[n]=f}};
const button={dataset:{view:'5'},hidden:false,querySelector(s){return s==='img'?thumb:null},parentNode:{querySelector(){return missing}},addEventListener(n,f){listeners[n]=f}};
t.wirePhotoMaps({querySelector(){return dialog},querySelectorAll(){return [button]}},views);
listeners.click();
assert.equal(dialog.open,true);
assert.match(title.textContent,/Photo 6/);
assert.equal(image.src,views[5].url);
closeButton.onclick();
assert.equal(dialog.open,false);
assert.equal(image.src,'');
listeners.error();
assert.equal(button.hidden,true);assert.equal(missing.hidden,false);
console.log('PASS: per-view enlarge/close handlers and broken-image fallback');
assert.match(source,/case-photo-button:not\(\[hidden\]\)\{display:block/);
assert.match(source,/case-enlarge,#case-photo-dialog\{display:none!important\}/);
assert.match(fs.readFileSync('board_sense_stageing.html','utf8'),/board_case_report\.js\?v=19/);
for(const path of ['board_sense_case.html'])
 assert.match(fs.readFileSync(path,'utf8'),/board_case_report\.js\?v=18/);
console.log('PASS: staging uses v19 and public remains v18; print retains image controls without zoom instructions');

const contactView=view(1);
contactView.board_blueprint.coordinate_space={kind:'source_image_pixels',width:360,height:220,preview_width:180,preview_height:110};
contactView.board_blueprint.component_index=[
 {number:1,detector_label:'Plated contact / keypad pad',box:{x:36,y:22,w:72,h:44}},
 {number:2,detector_label:'Gold finger / edge contact',box:{x:0,y:0,w:24,h:18}},
 {number:3,detector_label:'Solder joint',label:'Shiny silver',box:{x:10,y:10,w:20,h:20}},
 {number:4,detector_label:'IC-like package',label:'Gold',box:{x:10,y:10,w:20,h:20}},
 {number:5,detector_label:'Gold finger / edge contact',box:{x:350,y:10,w:20,h:20}},
 {number:6,detector_label:'Plated contact / keypad pad',box:{x:-1,y:10,w:20,h:20}}
];
const cv=t.photoViews({views:[contactView]})[0],markers=t.auCandidates(cv);
assert.deepEqual(Array.from(markers,m=>m.number),[1,2]);
assert.equal(markers[0].left,10);assert.equal(markers[0].top,10);
assert.equal(markers[0].width,20);assert.equal(markers[0].height,20);
assert.match(t.auOverlay(cv),/Au\? 1/);
assert.match(t.auOverlay(cv),/Au\? 2/);
assert.doesNotMatch(t.auOverlay(cv),/Au\? [3456]|Ag\?/);
const ov={hidden:true};
t.syncAuOverlay({complete:true,naturalWidth:180,naturalHeight:110},ov,cv);assert.equal(ov.hidden,false);
t.syncAuOverlay({complete:true,naturalWidth:181,naturalHeight:110},ov,cv);assert.equal(ov.hidden,true);
contactView.board_blueprint.coordinate_space.preview_height=100;
assert.equal(t.auCandidates(t.photoViews({views:[contactView]})[0]).length,0);
console.log('PASS: Au? marks only detector-identified contact regions, scales coordinates, and withholds mismatched previews; Ag is not fabricated');

const rawRef={available:false,delivery_mode:'inline_reference_no_store',image_url:'data:image/jpeg;base64,YQ==',
 marker_count:0,component_index:[],board_region_guard:{active:true},message:'Outline withheld',
 coordinate_space:{kind:'source_image_pixels',width:1200,height:1600,preview_width:900,preview_height:1200}};
let ref=t.photoViews({views:[{view_number:1,board_blueprint:rawRef}]})[0];
assert.equal(ref.reference,true);assert.equal(ref.items.length,0);assert.equal(t.auCandidates(ref).length,0);
assert.match(t.photoCard(ref,0),/Blueprint unavailable — unmarked reference/);
assert.match(t.photoCard(ref,0),/No Au or Ag locations marked/);
assert.match(t.photoCard(ref,0),/<img/);
for(const change of [{marker_count:1},{component_index:[{number:1}]},{image_url:'https://example.invalid/photo.jpg'},
 {coordinate_space:{kind:'source_image_pixels',width:1200,height:1600,preview_width:1200,preview_height:900}},
 {board_region_guard:{active:false}}]){
 const invalid=t.photoViews({views:[{board_blueprint:{...rawRef,...change}}]})[0];assert.equal(invalid.url,null);
}
console.log('PASS: bounded unmarked references remain visibly unavailable as blueprints; unsafe references and invented markers are rejected');
