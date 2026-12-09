const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'..','board_case_tray.js'),'utf8');
const a=source.indexOf('function correctionOffer('), b=source.indexOf('function duplicatePreflightPairs(',a);
const start=source.indexOf('async function run(){'),end=source.indexOf('function clearMissionState(){',start);
const g=source.indexOf('function pcbGate('),h=source.indexOf('function tray(){',g);
assert.ok(a>=0&&b>a&&start>=0&&end>start&&g>=0&&h>g);
const els={uploadStatus:{},predictionBox:{},economicsBox:{},analyzeCaseBtn:{},correctionStatus:{},caseItemKind:{value:'auto'},sameBoardConfirmation:{checked:false}};
const files=Array.from({length:6},(_,i)=>({name:'photo'+i+'.jpg'}));
const receipt='a'.repeat(43),events=[],requests=[];
let response;
const s={caseCorrection:null,caseCorrectionCompleted:false,caseFiles:files.slice(),caseRunPending:false,E:id=>els[id]||null,
 safe:v=>String(v??''),upper:v=>String(v??'').toUpperCase(),num:()=>null,
 correctionContext:()=>true,clearMissionState:()=>{},reportHeading:()=>{},
 tray:()=>{},API:'https://boardsensestaging-staging.up.railway.app',HANDOFF_KEY:'handoff',
 localStorage:{removeItem:()=>{}},window:{dispatchEvent:e=>events.push(e),addEventListener:()=>{}},
 CustomEvent:function(type,opts){this.type=type;this.detail=opts&&opts.detail},
 FormData:class{constructor(){this.fields=[]}append(k,v){this.fields.push([k,v])}},
 fetch:async(url,opts)=>{requests.push({url,opts});if(response instanceof Error)throw response;return {ok:response.status===200,status:response.status,json:async()=>JSON.parse(JSON.stringify(response.body))}},
 caseUploadError:(status,p)=>p.detail||'Rejected'};
vm.runInNewContext(source.slice(a,b)+source.slice(source.indexOf('function duplicatePreflightPairs('),source.indexOf("var TARGET_KEY="))+source.slice(g,h)+source.slice(start,end),s);
function packet(used=false){
 return {status:'success',mode:'multi_photo_identity_blocked',photo_count:6,
 views:files.map((f,i)=>({view_number:i+1,board:f.name,object_gate:{mode:i<4?'board':'unknown'}})),
 combined:{status:'case_identity_failed',grade:'UNRESOLVED',same_board_verification:{status:'NON_BOARD_VIEW_REQUIRES_RETAKE',block_reconciliation:true,unsupported_views:[{view:5,mode:'unknown'},{view:6,mode:'unknown'}]}},
 free_usage:{reason:used?'correction_redeemed':'recorded',used_today:1,remaining:0,limit:1},
 correction:used?{status:'used'}:{status:'available',receipt,expires_at:new Date(Date.now()+600000).toISOString()}};
}
(async()=>{
 response={status:200,body:packet()};
 await s.run();
 assert.ok(s.caseCorrection,'server-authorized correction is held in memory');
 assert.equal(s.caseCorrection.retained.length,4);
 assert.match(els.uploadStatus.textContent,/One correction authorized/);
 assert.ok(!JSON.stringify(events).includes(receipt),'receipt must never reach report events');
 assert.ok(!requests[0].opts.body.fields.some(([k])=>k==='correction_receipt'));
 await s.run();assert.equal(requests.length,1,'unchanged flagged files cannot retry');
 s.caseFiles=files.slice(0,4).concat([{name:'replacement1.jpg'},{name:'replacement2.jpg'}]);
 response={status:422,body:{detail:'Repeated correction photographs.'}};
 await s.run();assert.ok(s.caseCorrection,'explicit preflight rejection retains receipt');
 assert.equal(requests[1].opts.body.fields.find(([k])=>k==='correction_receipt')[1],receipt);
 assert.equal(requests[1].url,s.API+'/analyze-case');
 assert.equal(requests[1].opts.redirect,'error');
 response={status:200,body:packet(true)};
 await s.run();
 assert.equal(s.caseCorrection,null);
 assert.match(els.uploadStatus.textContent,/Correction used; no second daily allowance charged/);
 assert.ok(!JSON.stringify(events).includes(receipt));
 assert.match(els.economicsBox.innerHTML,/withheld/i);
 assert.equal(s.caseCorrectionCompleted,true);
 assert.equal(els.analyzeCaseBtn.disabled,true);
 const lastReport=els.predictionBox.innerHTML,lastStatus=els.uploadStatus.textContent,requestCount=requests.length,eventCount=events.length;
 await s.run();
 assert.equal(requests.length,requestCount,'completed case cannot submit again');
 assert.equal(events.length,eventCount,'completed report must not reset');
 assert.equal(els.predictionBox.innerHTML,lastReport);
 assert.equal(els.uploadStatus.textContent,lastStatus);
 const removed=[],created=[];
 s.URL={createObjectURL:file=>{created.push(file);return 'blob:local-'+created.length},revokeObjectURL:url=>removed.push(url)};
 const first={name:'same.jpg'},second={name:'same.jpg'};
 s.caseFiles=[first,second];
 assert.equal(s.casePreviewUrl(first),'blob:local-1');
 assert.equal(s.casePreviewUrl(second),'blob:local-2','same filename must not select wrong photo');
 assert.equal(s.casePreviewUrl(first),'blob:local-1','reuse existing local URL');
 s.caseFiles=[second];s.syncCasePreviewUrls();
 assert.deepEqual(removed,['blob:local-1']);
 s.caseFiles=[];s.syncCasePreviewUrls();
 assert.deepEqual(removed,['blob:local-1','blob:local-2']);
 assert.equal(requests.length,requestCount,'photo preview uses no analysis calls');
 const blueprint={available:true,image_url:'data:image/jpeg;base64,AAAA',frame_identity_gate:{block_analysis:false},coordinate_space:{kind:'source_image_pixels',width:1800,height:900,preview_width:1200,preview_height:600},component_index:[{detector_label:'Gold finger / edge contact',box:{x:300,y:200,w:100,h:80}},{detector_label:'IC-like package',box:{x:100,y:100,w:80,h:80}},{detector_label:'Copper-wound magnetic candidate',box:{x:1700,y:800,w:200,h:200}}]};
 const view={view_number:1,object_gate:{mode:'board'},board_blueprint:blueprint};
 assert.ok(s.materialBlueprint(view));
 assert.equal(s.materialRegions(blueprint,'Au').length,1);
 assert.equal(s.goldInspectionLeads(blueprint).length,1,'generic IC is an inspection lead, not detected gold');
 const contact={number:7,detector_label:'Motherboard slot / socket bank',box:{x:30,y:40,w:100,h:80}};
 const teaching={...blueprint,component_index:blueprint.component_index.concat([contact,{...contact,box:{x:1800,y:0,w:10,h:10}},{...contact,detector_label:'Capacitor-like round component'}])};
 assert.equal(s.goldInspectionLeads(teaching).length,2,'eligible leads only; reject invalid geometry and unrelated parts');
 assert.equal(s.materialRegions(teaching,'Au').length,1,'inspection leads never become gold cues');
 assert.match(s.goldInspectionLeads(teaching)[1].reason,/Verify|verify/);

 const p1={marker:'P1',type:'Large package face / inspection candidate',inspection_only:true,x:90,y:90,w:110,h:110};
 const p2={...p1,marker:'P2',x:600,y:400};
 const withPackages={...blueprint,package_inspection_leads:[p1,p2,{...p2,marker:'P3'},{...p2,marker:'P4',x:1790}]};
 const packageLeads=s.goldInspectionLeads(withPackages);
 assert.equal(packageLeads.length,2,'overlapping numbered IC and duplicate P region deduplicated');
 assert.equal(packageLeads[0].number,'P1');
 assert.equal(packageLeads[1].number,'P2');
 assert.match(packageLeads[0].reason,/unknown/);
 assert.equal(s.materialRegions(withPackages,'Au').length,1,'P markers never enter Au detector layer');
 const badPackages={...blueprint,package_inspection_leads:[{...p1,inspection_only:false},{...p2,type:'other'},{...p1,marker:'<script>'},{...p2,w:-1}]};
 assert.equal(s.goldInspectionLeads(badPackages).length,1,'reject untrusted or malformed package leads');
 console.log('P marker Au? integration, coordinate validation and overlap protection passed');

 const allMarkers={...withPackages,component_index:[{number:1,label:'Contact',confidence:85,box:{x:0,y:0,w:20,h:30}},{number:2,label:'IC candidate',detector_label:'IC-like package',confidence:73,box:{x:80,y:90,w:110,h:110}},{number:3,label:'Winding candidate',detector_label:'Copper-wound magnetic candidate',box:{x:200,y:100,w:30,h:50}},{number:1,box:{x:40,y:50,w:10,h:10}},{number:4,box:{x:1790,y:890,w:20,h:20}},{number:5,box:{x:10,y:10,w:-1,h:10}},{number:'<script>',box:{x:10,y:10,w:20,h:20}}]};
 const details=s.caseMarkerDetails(allMarkers);
 assert.equal(JSON.stringify(details.map(r=>r.id)),JSON.stringify(['1','2','3','P1','P2']),'all valid numbered markers and independent P leads, even overlapping numbered regions');
 assert.equal(details[0].confidence,85);
 assert.equal(details[2].confidence,null);
 assert.equal(details[3].confidence,null);
 assert.match(details[2].reason,/not evidence of a copper winding/);
 assert.equal(JSON.stringify(s.caseMarkerCrop(allMarkers,details[0])),JSON.stringify([0,0,30,40]),'crop clamps to photo boundaries');
 assert.equal(requests.length,requestCount,'marker evidence selection and crop need no network request');
 assert.equal(s.caseMarkerDetails(null).length,0);
 console.log('All-marker local evidence and crop guards passed');

 const plan=s.caseOriginalCropPlan(allMarkers,details[0],1800,900);
 assert.equal(JSON.stringify(plan),JSON.stringify({source:[0,0,30,40],width:30,height:40}));
 assert.equal(s.caseOriginalCropPlan(allMarkers,details[0],900,1800),null,'rotated dimensions fail closed');
 assert.equal(s.caseOriginalCropPlan(allMarkers,details[0],1200,600),null,'preview dimensions must not be used as original dimensions');
 const large=s.caseOriginalCropPlan(allMarkers,{box:{x:0,y:0,w:1800,h:900}},1800,900);
 assert.equal(large.width,1000);assert.equal(large.height,500);
 const normalized={...allMarkers,coordinate_space:{...allMarkers.coordinate_space,width:1600,height:1200,preview_width:1200,preview_height:900}};
 const norm={normalized:true,max_side:1600};
 const scaled=s.caseOriginalCropPlan(normalized,details[0],4032,3024,norm);
 assert.equal(JSON.stringify(scaled),JSON.stringify({source:[0,0,76,101],width:76,height:101}),'full-resolution original crop uses oriented working-image scale');
 assert.equal(s.caseOriginalCropPlan(normalized,details[0],4032,3024),null,'no normalization evidence means no scaling');
 assert.equal(s.caseOriginalCropPlan(normalized,details[0],3024,4032,norm),null,'rotated dimensions rejected');
 assert.equal(s.caseOriginalCropPlan(normalized,details[0],4032,2500,norm),null,'unrelated aspect rejected');
 assert.equal(s.caseOriginalCropPlan(normalized,details[0],4032,3024,{normalized:true,max_side:1200}),null,'unexpected pipeline rejected');
 s.setCaseMaterialBlueprints({views:[{...view,board_blueprint:normalized,analysis_image:norm}]},[first]);
 assert.equal(s.caseNormalizationEvidence.get(normalized).max_side,1600,'normalization evidence stays with its own blueprint');
 s.setCaseMaterialBlueprints({views:[{...view,board_blueprint:{...normalized}}]},[second]);
 assert.equal(s.caseNormalizationEvidence.has(s.caseMaterialBlueprints.get(second)),false,'never borrow another image normalization');

 // Use exact local file object; render unmarked pixels through drawImage, never the annotated JPEG.
 const draws=[],imgs=[];
 function element(tag){return {tag,children:[],style:{},attrs:{},setAttribute(k,v){this.attrs[k]=v},appendChild(e){e.parentNode=this;this.children.push(e)},replaceChildren(...es){this.children.forEach(e=>e.parentNode=null);this.children=[];es.forEach(e=>this.appendChild(e))},querySelectorAll(){return []},getContext(){return {drawImage(...args){draws.push(args)}}}}}
 els.caseMarkerDetail=element('section');els.caseMarkerList=element('div');
 s.document={createElement:element};
 s.Image=class{constructor(){this.style={};imgs.push(this)}set src(v){this.url=v}get src(){return this.url}};
 s.caseFiles=[first,second];s.caseMaterialBlueprints.set(first,allMarkers);
 s.renderCaseMarkerDetail(first,allMarkers,details[0]);
 const oldImage=imgs[0];
 assert.match(oldImage.src,/^blob:local-/);
 s.renderCaseMarkerDetail(first,allMarkers,details[1]);
 oldImage.naturalWidth=1800;oldImage.naturalHeight=900;oldImage.onload();
 assert.equal(draws.length,0,'stale image cannot overwrite current selection');
 const latest=imgs[1];latest.naturalWidth=1800;latest.naturalHeight=900;latest.onload();
 assert.equal(draws.length,1);assert.equal(draws[0][0],latest);
 assert.equal(JSON.stringify(draws[0].slice(1,5)),JSON.stringify(s.caseMarkerCrop(allMarkers,details[1])));
 assert.equal(els.caseMarkerDetail.children[1].children[0].tag,'canvas');
 s.renderCaseMarkerDetail(first,allMarkers,details[0]);imgs[2].naturalWidth=900;imgs[2].naturalHeight=1800;imgs[2].onload();
 assert.equal(draws.length,1,'mismatched image is not cropped');
 assert.match(els.caseMarkerDetail.children[1].textContent,/unavailable/);
 assert.equal(requests.length,requestCount,'original crop still uses no new analysis');
 console.log('Original unmarked image crop, dimensions, stale selection and no-fetch guards passed');


 for(const metal of ['Ag','Cu','Pd','Pt'])assert.equal(s.materialRegions(blueprint,metal).length,0,'no unsupported or out-of-bounds marks');
 assert.equal(s.materialBlueprint({...view,object_gate:{mode:'unknown'}}),null);
 assert.equal(s.materialBlueprint({...view,board_blueprint:{...blueprint,coordinate_space:null}}),null);
 assert.equal(s.materialBlueprint({...view,board_blueprint:{...blueprint,frame_identity_gate:{block_analysis:true}}}),null);
 assert.equal(s.materialBlueprint({...view,board_blueprint:{...blueprint,image_url:'https://example.invalid/photo'}}),null);
 s.setCaseMaterialBlueprints({views:[view,{view_number:2}]},[first,second]);
 assert.equal(s.caseMaterialBlueprints.get(first),blueprint);
 assert.equal(s.caseMaterialBlueprints.has(second),false,'no cross-photo transfer');
 s.setCaseMaterialBlueprints({views:[{...view,view_number:2}]},[first]);
 assert.equal(s.caseMaterialBlueprints.size,0,'mismatched view numbering fails closed');
 console.log('Material layer evidence and per-photo coordinate guards passed');
 console.log('Individual photo URL identity and cleanup passed');
 console.log('Correction tray lifecycle, receipt redaction, and accounting confirmation passed');
})().catch(e=>{console.error(e);process.exitCode=1});
