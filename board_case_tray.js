/* SPIKE Case Tray v1.2 - multi-board frames stop merging but can keep separate material reports alive. */
(function(){
var caseFiles=[];
var caseRunPending=false;
var reportPhotoUrls=[];
var caseCorrection=null;
var caseCorrectionCompleted=false;
function correctionContext(){
  // The same-origin parent is an exact staging wrapper. Referrer policy
  // can strip paths on mobile browsers; it is not an authorization token.
  try{
    return window.parent!==window&&window.location.origin==='https://spike-srf-staging.vercel.app'&&
      window.parent.location.origin===window.location.origin&&
      window.parent.location.pathname==='/board_sense_stageing.html'&&
      API==='https://boardsensestaging-staging.up.railway.app';
  }catch(_){return false}
}
function correctionOffer(p,files,now){
  var o=p&&p.correction||{},d=p&&p.combined||{},g=d.same_board_verification||{},u=p&&p.free_usage||{};
  if(!p||p.status!=='success'||p.mode!=='multi_photo_identity_blocked'||d.status!=='case_identity_failed'||
     d.grade!=='UNRESOLVED'||g.status!=='NON_BOARD_VIEW_REQUIRES_RETAKE'||g.block_reconciliation!==true||
     u.reason!=='recorded'||u.used_today!==1||u.remaining!==0||u.limit!==1||
     o.status!=='available'||typeof o.receipt!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(o.receipt)||
     typeof o.expires_at!=='string'||!/(Z|[+-]00:00)$/.test(o.expires_at)||
     files.length<3||files.length>6||p.photo_count!==files.length||!Array.isArray(p.views)||p.views.length!==files.length||
     !Array.isArray(g.unsupported_views)||g.unsupported_views.length<1||g.unsupported_views.length>2)return null;
  var expiry=Date.parse(o.expires_at),ids=g.unsupported_views.map(function(v){return v&&v.mode==='unknown'?v.view:null});
  if(!Number.isFinite(expiry)||expiry<=now||expiry-now>1800000||new Set(ids).size!==ids.length||
     !ids.every(function(i){return Number.isInteger(i)&&i>=1&&i<=files.length}))return null;
  if(!p.views.every(function(v,i){return v&&v.view_number===i+1&&v.object_gate&&v.object_gate.mode===(ids.indexOf(i+1)>=0?'unknown':'board')}))return null;
  var retained=files.filter(function(f,i){return ids.indexOf(i+1)<0}),rejected=files.filter(function(f,i){return ids.indexOf(i+1)>=0});
  if(retained.length<2||new Set(files).size!==files.length)return null;
  return {receipt:o.receipt,expires:expiry,retained:retained,rejected:rejected,count:files.length,flagged:ids};
}
function correctionReady(state,files,now){
  return !!(state&&state.expires>now&&files.length===state.count&&new Set(files).size===files.length&&
    state.retained.every(function(f){return files.indexOf(f)>=0})&&
    state.rejected.every(function(f){return files.indexOf(f)<0}));
}
function clearCorrection(){caseCorrection=null;var btn=E('analyzeCaseBtn');if(btn)btn.textContent='Verify & Analyze Board Case';}
function showCorrection(){
  var b=E('correctionStatus'),btn=E('analyzeCaseBtn');
  if(!b||!btn)return;
  ['casePhotos','casePhoto','addCasePhotosBtn','addCasePhotoBtn','caseItemKind','sameBoardConfirmation'].forEach(function(id){var el=E(id);if(el)el.disabled=caseCorrectionCompleted});
  if(caseCorrectionCompleted){b.textContent='Correction completed. Your daily allowance remains used. This is your completed case report; select Start New Board only when you are finished reviewing it.';btn.textContent='Correction Completed';btn.disabled=true;return}
  if(!caseCorrection){b.textContent='';btn.textContent='Verify & Analyze Board Case';btn.disabled=caseRunPending;return}
  if(caseCorrection.expires<=Date.now()){b.textContent='Correction window expired. No additional daily allowance is available for this case.';btn.textContent='Correction expired';return}
  b.textContent='One correction authorized. Replace original photo '+caseCorrection.flagged.join(' and ')+'; keep every marked retained photo. Expires '+new Date(caseCorrection.expires).toLocaleTimeString()+'. No additional daily allowance for a valid correction. Keep this page open.';
  btn.textContent='Submit One-Time Correction';
}
function clearReportPhotoUrls(){reportPhotoUrls.forEach(function(u){if(u)URL.revokeObjectURL(u)});reportPhotoUrls=[];}
window.addEventListener('boardSenseCaseReportReset',clearReportPhotoUrls);
function duplicatePreflightPairs(p, submittedCount){
  var d=p&&p.combined||{},g=d.same_board_verification||{},o=p&&p.photo_overlap_diagnostics||{};
  if(!p||p.status!=='success'||p.mode!=='multi_photo_identity_blocked'||p.credit_consumed!==false||
     p.photo_count!==submittedCount||!Array.isArray(p.views)||p.views.length!==0||
     d.status!=='case_identity_failed'||d.grade!=='UNRESOLVED'||g.status!=='DUPLICATE_PHOTOS_IN_CASE'||
     g.block_reconciliation!==true||o.status!=='duplicate_uploads_detected'||
     !Array.isArray(o.duplicate_photo_pairs)||!o.duplicate_photo_pairs.length)return null;
  if(!o.duplicate_photo_pairs.every(function(pair){return Array.isArray(pair)&&pair.length===2&&
      Number.isInteger(pair[0])&&Number.isInteger(pair[1])&&pair[0]>=1&&pair[0]<pair[1]&&pair[1]<=submittedCount}))return null;
  return o.duplicate_photo_pairs;
}
function verifiedPhotoCount(payload, submittedCount){
  var count=payload&&payload.photo_count;
  if(!Number.isInteger(count)||count!==submittedCount||!Array.isArray(payload.views)||payload.views.length!==count||!payload.combined||typeof payload.combined!=='object'){
    throw new Error('The server did not confirm all submitted photos. No combined report is shown. Please retry.');
  }
  return count;
}
var TARGET_KEY='scrapRadarInspectionTargetV1';
var HANDOFF_KEY='scrapRadarSpikeRecoveryPacketV1';
function E(id){return document.getElementById(id)}
function safe(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function num(id){var e=E(id),v=e&&e.value;if(v==null||v==='')return null;var n=Number(v);return isFinite(n)?n:null}
function addField(fd,n,v){if(v!=null)fd.append(n,String(v))}
function money(v){return v==null?'N/A':'$'+Number(v).toFixed(2)}
function upper(v){return String(v==null?'':v).trim().toUpperCase()}
function stagingBreakdownEnabled(){
  try{return window.parent!==window&&String(document.referrer||'').indexOf('board_sense_stageing.html')>=0}catch(_){return false}
}
function breakdownNote(item){
  var l=String(item&&item.label||'').toLowerCase();
  if(l.indexOf('ic')>=0||l.indexOf('logic')>=0)return 'Logic/control package. Confirm markings and package type before assigning recovery value.';
  if(l.indexOf('connector')>=0||l.indexOf('slot')>=0)return 'Connector/contact area. Useful for identity and recovery inspection.';
  if(l.indexOf('copper')>=0||l.indexOf('magnet')>=0||l.indexOf('transformer')>=0)return 'Copper-bearing or magnetic candidate. Inspect before assigning recoverable value.';
  if(l.indexOf('capacitor')>=0)return 'Power/passive component candidate. Recovery value depends on actual part family and board context.';
  if(l.indexOf('gold')>=0||l.indexOf('plated')>=0)return 'Contact/plating candidate. Confirm actual contact geometry before valuing.';
  return 'Board-defining component or region. Use the numbered blueprint marker to inspect it in context.';
}
function ensureBreakdownPanel(){
  if(!stagingBreakdownEnabled())return null;
  var existing=E('componentBreakdownBox');if(existing)return existing;
  var bp=E('blueprintBox');if(!bp)return null;
  var sec=bp.closest('section');if(!sec||!sec.parentNode)return null;
  var panel=document.createElement('section');
  panel.className='panel';
  panel.id='componentBreakdownPanel';
  panel.innerHTML='<h2>🔧 Close-Up Component Breakdown <small style="font-size:.48em;color:#ffd700">STAGING v18</small></h2><p class="muted">Numbered components from the selected safe blueprint view are broken out separately so the buyer can see what is actually present on the board.</p><div id="componentBreakdownBox"><p class="muted">Analyze a board to build the component breakdown.</p></div>';
  if(!E('componentBreakdownStyle')){var st=document.createElement('style');st.id='componentBreakdownStyle';st.textContent='.component-crop{height:150px;position:relative;overflow:hidden;border:1px solid #d6ff00;border-radius:9px;background:#050505;margin-bottom:9px}.component-crop img{position:absolute;max-width:none!important}.component-crop-note{color:#aaa;font-size:.78rem;margin-top:5px}';document.head.appendChild(st)}
  sec.parentNode.insertBefore(panel,sec.nextSibling);
  return E('componentBreakdownBox');
}
function selectBreakdownBlueprint(d,p){
  var combined=d&&d.board_blueprint||{};
  if(combined.available&&Array.isArray(combined.component_index)&&combined.component_index.length){
    return {blueprint:combined,sourceView:combined.case_blueprint_source_view||null};
  }
  var views=p&&Array.isArray(p.views)?p.views:[],best=null;
  views.forEach(function(view,i){
    var bp=view&&view.board_blueprint||{},items=Array.isArray(bp.component_index)?bp.component_index:[];
    if(!bp.available||!items.length)return;
    var quality=view.photo_quality||{},score=items.length*100+(quality.usable===false?0:25)+Number(quality.score||0);
    if(!best||score>best.score)best={blueprint:bp,sourceView:view.view_number||i+1,score:score};
  });
  return best||{blueprint:combined,sourceView:null};
}
function renderComponentBreakdown(d,p){
  var box=ensureBreakdownPanel();if(!box)return;
  var selected=selectBreakdownBlueprint(d,p),bp=selected.blueprint||{},items=Array.isArray(bp.component_index)?bp.component_index:[];
  if(!bp.available||!items.length){
    box.innerHTML='<div class="warning-box">Component breakdown unavailable: none of the verified same-board photos produced detector-supported component regions. Try one clear, straight-on component-side photo.</div>';
    return;
  }
  var src=selected.sourceView?'<p><b>Blueprint source:</b> Photo '+safe(selected.sourceView)+' (best safe component view)</p>':'';
  var sourceView=Number(selected.sourceView)||0,sourceResult=sourceView&&p&&Array.isArray(p.views)?p.views[sourceView-1]:null,sourceName=sourceResult&&sourceResult.board||'',previewUrls=window.__boardSenseStagingPreviewUrls||{};
  var imageUrl=sourceName&&previewUrls[sourceName]?previewUrls[sourceName]:(bp.image_url?(API+bp.image_url+'?t='+Date.now()):'');
  var h=src+'<div class="blueprint-index">';
  items.forEach(function(item){
    var q=item.box||{},crop=imageUrl?'<div class="component-crop" data-x="'+safe(q.x||0)+'" data-y="'+safe(q.y||0)+'" data-w="'+safe(q.w||1)+'" data-h="'+safe(q.h||1)+'"><img src="'+safe(imageUrl)+'" alt="Component '+safe(item.number||'?')+' close-up"></div>':'';
    h+='<div class="blueprint-item">'+crop+'<span class="blueprint-number">'+safe(item.number||'?')+'</span><span class="blueprint-title">'+safe(item.label||'Detected region')+'</span>'+
      (item.confidence!=null?'<span class="blueprint-confidence">Detector confidence: '+safe(item.confidence)+'%</span>':'')+
      '<span class="blueprint-tip">'+safe(breakdownNote(item))+'</span></div>';
  });
  h+='</div><p class="muted">This is a component-presence breakdown, not an assay. Missing parts and remaining pay dirt are evaluated separately.</p>';
  box.innerHTML=h;
  Array.prototype.forEach.call(box.querySelectorAll('.component-crop'),function(crop){
    var img=crop.querySelector('img');if(!img)return;
    img.onload=function(){
      var nw=img.naturalWidth||1,nh=img.naturalHeight||1,x=Number(crop.getAttribute('data-x'))||0,y=Number(crop.getAttribute('data-y'))||0,rw=Math.max(1,Number(crop.getAttribute('data-w'))||1),rh=Math.max(1,Number(crop.getAttribute('data-h'))||1);
      var pad=Math.max(20,Math.round(Math.max(rw,rh)*.45)),x0=Math.max(0,x-pad),y0=Math.max(0,y-pad),cw=Math.min(nw-x0,rw+pad*2),ch=Math.min(nh-y0,rh+pad*2),scale=Math.max(crop.clientWidth/cw,crop.clientHeight/ch);
      img.style.width=(nw*scale)+'px';img.style.height=(nh*scale)+'px';img.style.left=((crop.clientWidth-cw*scale)/2-x0*scale)+'px';img.style.top=((crop.clientHeight-ch*scale)/2-y0*scale)+'px';
    };
  });
}
function pcbGate(d){
  d=d||{};
  var t=d.three_answers||{},i=t.identity||{},r=t.recovery||{};
  var g=d.object_gate||d.input_gate||d.pcb_gate||(d.case_analysis||{}).object_gate||{};
  var type=upper(d.board_type||i.answer),grade=upper(d.grade||r.grade);
  var signals=[].concat(d.recovery_signals||[],g.reasons||[],d.warnings||[]).map(upper).join(' | ');
  var explicitBlock=g.block===true||g.block_downstream===true||g.confirmed_pcb===false||['REJECTED','BLOCKED','NON_PCB','NOT_A_PCB','UNKNOWN_OBJECT'].indexOf(upper(g.status))>=0;
  var unknownType=!type||type==='UNKNOWN'||type==='UNKNOWN OBJECT'||type.indexOf('NON-PCB')>=0||type.indexOf('NOT A BOARD')>=0;
  var insufficient=signals.indexOf('INSUFFICIENT BOARD EVIDENCE')>=0||signals.indexOf('NOT ENOUGH EVIDENCE')>=0;
  return {confirmed:!(explicitBlock||unknownType||insufficient),type:type,grade:grade};
}
function caseObjectBlock(d,p,identityBlocked){
  // An identity hold is not a verdict that the photographs are non-PCB.
  if(!identityBlocked)return !pcbGate(d).confirmed;
  var g=d.same_board_verification||{},views=Array.isArray(p.views)?p.views:[];
  if(upper(g.status)==='NON_BOARD_VIEW_REQUIRES_RETAKE')return true;
  return views.some(function(v){
    var gate=v&&v.object_gate||{};
    return ['component','unknown'].indexOf(String(gate.mode||'').toLowerCase())>=0||
      gate.block_downstream===true||gate.confirmed_pcb===false||
      ['REJECTED','BLOCKED','NON_PCB','NOT_A_PCB','UNKNOWN_OBJECT'].indexOf(upper(gate.status))>=0;
  });
}
function objectGateStopHTML(d,p,correctionAuthorized){
  var views=(p&&Array.isArray(p.views))?p.views:[];
  var identity=d&&d.same_board_verification||{};
  var flagged=Array.isArray(identity.unsupported_views)?identity.unsupported_views:[];
  var diagnostics=views.map(function(view,index){
    var gate=view&&view.object_gate||{},mode=String(gate.mode||'unknown').toLowerCase();
    var number=view&&view.view_number||index+1;
    var explicitlyFlagged=flagged.some(function(item){return item&&item.view===number});
    if(mode==='board'&&!explicitlyFlagged)return '';
    var score=gate.board_likelihood==null?NaN:Number(gate.board_likelihood);
    var fp=view&&view.physical_fingerprint||{};
    var hint=fp.quality==='low'?' Image quality needs review.': '';
    return '<li><b>Photo '+safe(number)+': '+safe(view.board||'unnamed')+'</b> — '+safe(gate.label||'Unclassified')+(Number.isFinite(score)?' (PCB evidence score '+safe(score)+')':'')+safe(hint)+'</li>';
  }).filter(Boolean);
  var diagnosticHTML=diagnostics.length?'<p><b>Photos needing PCB review:</b></p><ul>'+diagnostics.join('')+'</ul>':'<p>Photo-level data does not identify a rejected view. Review the case identity and object-gate details.</p>';
  return '<h3>📷 PHOTO REVIEW REQUIRED — PCB NOT CONFIRMED</h3><div class="decision-box"><b>SPIKE needs clearer evidence.</b> A screening hold does not establish that the object is not a circuit board.'+diagnosticHTML+'Board grading, recovery reasoning, economics, and Scrap Radar handoff were withheld.<br><br><b>How to help SPIKE:</b><ol><li>Keep the other useful photographs in the tray. Remove the flagged views.</li><li>Lay the same physical board on a plain, non-reflective surface. Photograph it from directly above, with the entire board and its edges visible.</li><li>Use even lighting, avoid glare, and keep the board in focus. Capture the reverse side separately if needed. Replace steep side angles with a clear top-down or moderately angled view.</li><li>Keep exactly one physical board in the frame. Use SPIKE Glass separately for small markings or component close-ups.</li></ol>'+(correctionAuthorized?'<b>Before retrying:</b> Your one-time correction was authorized. Keep retained photographs and replace flagged views before expiration.':'<b>Before retrying:</b> Check your remaining daily allowance. This screening hold does not guarantee a free retry.')+'</div>';
}
// Local-only inspection. Exact File identity, never filename or server calls.
var casePreviewUrls=new Map();
var caseMaterialBlueprints=new Map();
var caseNormalizationEvidence=new WeakMap();
var materialSymbols=['Au','Ag','Cu','Pd','Pt'];
function materialBlueprint(view){
  var b=view&&view.board_blueprint,g=view&&view.object_gate,s=b&&b.coordinate_space;
  if(!g||g.mode!=='board'||!b||b.available!==true||!b.frame_identity_gate||b.frame_identity_gate.block_analysis!==false||
    !s||s.kind!=='source_image_pixels'||![s.width,s.height,s.preview_width,s.preview_height].every(function(n){return Number.isInteger(n)&&n>0&&n<=32768})||
    s.preview_width>1200||s.preview_height>1200||Math.abs(s.preview_width/s.width-s.preview_height/s.height)>0.01||
    typeof b.image_url!=='string'||b.image_url.length>6000000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(b.image_url)||
    !Array.isArray(b.component_index)||b.component_index.length>250)return null;
  return b;
}
function materialRegions(b,symbol){
  if(!b||materialSymbols.indexOf(symbol)<0)return [];
  var s=b.coordinate_space,allowed={Au:['Gold finger / edge contact'],Ag:[],Cu:['Copper-wound magnetic candidate'],Pd:[],Pt:[]};
  return b.component_index.filter(function(r){
    var box=r&&r.box;
    return r&&allowed[symbol].indexOf(r.detector_label)>=0&&box&&
      [box.x,box.y,box.w,box.h].every(Number.isInteger)&&box.x>=0&&box.y>=0&&box.w>0&&box.h>0&&box.x+box.w<=s.width&&box.y+box.h<=s.height;
  });
}
// Separate educational inspection leads from detector-specific metal cues.
function goldInspectionLeads(b){
  if(!b||!b.coordinate_space||!Array.isArray(b.component_index))return [];
  var s=b.coordinate_space;
  var reasons={
    'Plated contact / keypad pad':'Possible plated contact. Verify the plating material; appearance alone is insufficient.',
    'Motherboard slot / socket bank':'Connector contacts may have gold plating. Inspect the actual contacts and verify material.',
    'Rear I/O / connector bank':'Connector contacts may have gold plating. Inspect the actual contacts and verify material.',
    'Board-edge connector bank':'Connector contacts may have gold plating. Inspect the actual contacts and verify material.',
    'IC-like package':'Some IC packages use gold bond wires, others use copper or aluminum or a different interconnect. Verify package construction.'
  };
  var numbered=b.component_index.filter(function(r){
    var a=r&&r.box;
    return r&&Object.prototype.hasOwnProperty.call(reasons,r.detector_label)&&a&&
      [a.x,a.y,a.w,a.h].every(Number.isInteger)&&a.x>=0&&a.y>=0&&a.w>0&&a.h>0&&a.x+a.w<=s.width&&a.y+a.h<=s.height;
  }).map(function(r){return {box:r.box,number:r.number,label:r.label,reason:reasons[r.detector_label]}});
  // P markers remain unscored package-face leads, not detector-specific gold.
  var packages=[],seen=new Set();
  var raw=Array.isArray(b.package_inspection_leads)?b.package_inspection_leads.slice(0,4):[];
  function overlaps(a,z){
    var i=Math.max(0,Math.min(a.x+a.w,z.x+z.w)-Math.max(a.x,z.x))*Math.max(0,Math.min(a.y+a.h,z.y+z.h)-Math.max(a.y,z.y));
    return i/Math.max(1,Math.min(a.w*a.h,z.w*z.h))>.65;
  }
  raw.forEach(function(r){
    if(!r||r.inspection_only!==true||r.type!=='Large package face / inspection candidate'||typeof r.marker!=='string'||!/^P[1-4]$/.test(r.marker)||seen.has(r.marker))return;
    var a={x:r.x,y:r.y,w:r.w,h:r.h};
    if(![a.x,a.y,a.w,a.h].every(Number.isInteger)||a.x<0||a.y<0||a.w<=0||a.h<=0||a.x+a.w>s.width||a.y+a.h>s.height)return;
    if(packages.some(function(p){return overlaps(a,p.box)}))return;
    seen.add(r.marker);
    packages.push({box:a,number:r.marker,label:'Possible package face',reason:'Possible package face. Inspect its markings and construction; gold, copper, aluminum or other interconnects are possible. Gold content and recoverable yield are unknown.'});
  });
  // Avoid displaying a second Au? marker for a numbered region contained in a P lead.
  return numbered.filter(function(r){return !packages.some(function(p){return overlaps(r.box,p.box)})}).concat(packages);
}

// Local evidence viewer: every validated marker is inspectable, without a new analysis.
function caseMarkerDetails(b){
  if(!b||!b.coordinate_space||!Array.isArray(b.component_index))return [];
  var s=b.coordinate_space,seen=new Set(),out=[];
  function put(id,a,label,confidence,reason){
    if(seen.has(id)||!a||![a.x,a.y,a.w,a.h].every(Number.isInteger)||a.x<0||a.y<0||a.w<=0||a.h<=0||a.x+a.w>s.width||a.y+a.h>s.height)return;
    seen.add(id);out.push({id:id,box:a,label:String(label||'Detected region').slice(0,180),confidence:typeof confidence==='number'&&Number.isFinite(confidence)&&confidence>=0&&confidence<=100?confidence:null,reason:reason});
  }
  b.component_index.slice(0,250).forEach(function(r){
    if(!r||!Number.isInteger(r.number)||r.number<1||r.number>250)return;
    var reason='Inspect the full component, its markings and board context before assigning a part identity or recovery value.';
    if(r.detector_label==='Copper-wound magnetic candidate')reason='Check for an actual winding and magnetic core. A row of IC pins alone is not evidence of a copper winding.';
    if(r.detector_label==='IC-like package')reason='Inspect the entire IC package and readable markings. Internal interconnect and metal composition are not established.';
    put(String(r.number),r.box,r.label,r.confidence,reason);
  });
  goldInspectionLeads(b).filter(function(r){return typeof r.number==='string'&&/^P[1-4]$/.test(r.number)}).forEach(function(r){put(r.number,r.box,r.label,null,r.reason)});
  return out;
}
function caseMarkerCrop(b,r){
  var s=b.coordinate_space,a=r.box,pad=Math.max(10,Math.round(Math.max(a.w,a.h)*.25));
  var x=Math.max(0,a.x-pad),y=Math.max(0,a.y-pad);
  return [x,y,Math.min(s.width,a.x+a.w+pad)-x,Math.min(s.height,a.y+a.h+pad)-y];
}
// Only use the exact local File, with matching decoded coordinate dimensions.
// Do not fall back to annotated pixels or guess a mismatched orientation.
function caseOriginalCropPlan(b,r,w,h,normalization){
  if(!b||!b.coordinate_space||![w,h].every(function(n){return Number.isInteger(n)&&n>0&&n<=32768})||w*h>32000000)return null;
  var s=b.coordinate_space,a=caseMarkerCrop(b,r);
  if(w!==s.width||h!==s.height){
    // Backend board_analysis_image uses EXIF-oriented full-frame thumbnail,
    // never a crop. Only accept its declared 1600px normalization contract.
    if(!normalization||normalization.normalized!==true||normalization.max_side!==1600||
      Math.max(w,h)<=1600||Math.max(s.width,s.height)!==1600||
      (w>=h)!==(s.width>=s.height))return null;
    var ratio=1600/Math.max(w,h);
    if(Math.abs(w*ratio-s.width)>1||Math.abs(h*ratio-s.height)>1)return null;
    var x0=Math.floor(a[0]*w/s.width),y0=Math.floor(a[1]*h/s.height);
    var x1=Math.min(w,Math.ceil((a[0]+a[2])*w/s.width)),y1=Math.min(h,Math.ceil((a[1]+a[3])*h/s.height));
    a=[x0,y0,x1-x0,y1-y0];
  }
  var scale=Math.min(1,1000/Math.max(a[2],a[3]));
  return {source:a,width:Math.max(1,Math.round(a[2]*scale)),height:Math.max(1,Math.round(a[3]*scale))};
}
function renderCaseMarkerDetail(file,b,r){
  var panel=E('caseMarkerDetail');
  if(!panel||caseMaterialBlueprints.get(file)!==b)return;
  panel.replaceChildren();
  var heading=document.createElement('h3');heading.textContent='Marker '+r.id+' • '+r.label;panel.appendChild(heading);
  var preview=document.createElement('div');preview.textContent='Preparing original-photo close-up…';panel.appendChild(preview);
  var url=casePreviewUrl(file);
  function current(){return heading.parentNode===panel&&caseMaterialBlueprints.get(file)===b}
  function unavailable(){if(current())preview.textContent='Clean close-up unavailable: original image could not be matched to the blueprint coordinates. Inspect the original photograph instead.'}
  if(url){
    var image=new Image();image.style.imageOrientation='from-image';
    image.onload=function(){
      if(!current())return;
      var plan=caseOriginalCropPlan(b,r,image.naturalWidth,image.naturalHeight,caseNormalizationEvidence.get(b));
      if(!plan){unavailable();return}
      try{
        var canvas=document.createElement('canvas'),a=plan.source;
        canvas.width=plan.width;canvas.height=plan.height;canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Original unmarked close-up of marker '+r.id);
        canvas.style.cssText='display:block;width:auto;max-width:100%;max-height:340px;height:auto;margin:0 auto;background:#050505';
        var ctx=canvas.getContext('2d');if(!ctx){unavailable();return}
        ctx.drawImage(image,a[0],a[1],a[2],a[3],0,0,plan.width,plan.height);
        preview.replaceChildren(canvas);
      }catch(_){unavailable()}
    };
    image.onerror=unavailable;image.src=url;
  }else unavailable();
  function line(t){var p=document.createElement('p');p.textContent=t;panel.appendChild(p)}
  line('When available, the close-up uses original photo pixels without numbered overlays. Enlargement cannot recover unreadable detail.');
  line(r.confidence===null?'Detector confidence: not supplied.':'Detector confidence: '+r.confidence+'% (region classification, not exact part identity).');
  line(r.reason);
  line('Manufacturer, model and component function: not verified for this marker. Material, recoverable grams and resale/scrap value remain unknown.');
  line('No new analysis or daily allowance used. Use a clear, straight-on photo of the markings if additional identification is needed.');
  Array.prototype.forEach.call(E('caseMarkerList').querySelectorAll('button'),function(btn){btn.setAttribute('aria-pressed',String(btn.textContent===r.id))});
  if(typeof panel.scrollIntoView==='function')panel.scrollIntoView({block:'nearest'});
}
function setupCaseMarkerDetails(file,b,svg,symbol,node){
  var list=E('caseMarkerList'),panel=E('caseMarkerDetail');
  if(!list||!panel)return;
  list.replaceChildren();panel.replaceChildren();
  if(!b)return;
  var markers=caseMarkerDetails(b),s=b.coordinate_space;
  if(!markers.length)return;
  var label=document.createElement('p');label.textContent='Inspect a marker: tap its outlined region or choose its number below.';list.appendChild(label);
  markers.forEach(function(r){
    var btn=document.createElement('button');btn.type='button';btn.textContent=r.id;btn.setAttribute('aria-label','Inspect marker '+r.id);btn.setAttribute('aria-pressed','false');btn.style.cssText='margin:3px;min-width:44px;min-height:44px';btn.onclick=function(){renderCaseMarkerDetail(file,b,r)};list.appendChild(btn);
    var a=r.box,g=node('g',{'role':'button','tabindex':0,'aria-label':'Inspect marker '+r.id}),size=Math.max(16,Math.min(s.width,s.height)*.028),x=Math.max(size,Math.min(s.width-size,a.x+a.w/2)),y=Math.max(size,Math.min(s.height-size,a.y+a.h/2));
    g.style.cursor='pointer';
    g.appendChild(node('rect',{x:a.x,y:a.y,width:a.w,height:a.h,fill:'transparent','pointer-events':'all'}));
    g.appendChild(node('circle',{cx:x,cy:y,r:size,fill:'transparent','pointer-events':'all'}));
    g.addEventListener('click',function(){renderCaseMarkerDetail(file,b,r)});
    g.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();renderCaseMarkerDetail(file,b,r)}});
    svg.appendChild(g);
  });
}

function setCaseMaterialBlueprints(p,files){
  caseMaterialBlueprints.clear();
  if(!p||!Array.isArray(p.views)||p.views.length!==files.length)return;
  p.views.forEach(function(v,i){if(v&&v.view_number===i+1){var b=materialBlueprint(v);if(b){caseMaterialBlueprints.set(files[i],b);if(v.analysis_image&&v.analysis_image.normalized===true&&v.analysis_image.max_side===1600)caseNormalizationEvidence.set(b,{normalized:true,max_side:1600})}}});
}
function drawCaseMaterial(file,symbol){
  var raw=E('casePhotoFull'),svg=E('casePhotoMaterial'),note=E('caseMaterialNote'),b=caseMaterialBlueprints.get(file);
  var markerList=E('caseMarkerList'),markerDetail=E('caseMarkerDetail');if(markerList)markerList.replaceChildren();if(markerDetail)markerDetail.replaceChildren();
  svg.replaceChildren();svg.hidden=true;svg.style.display='none';raw.hidden=false;raw.style.display='block';
  if(symbol==='original'){note.textContent='Original photograph. Choose a material layer to inspect detector-supported candidates.';return}
  if(!b){note.textContent='No validated per-photo blueprint is available. Material locations remain unknown.';return}
  var s=b.coordinate_space,ns='http://www.w3.org/2000/svg';
  function node(tag,attrs){var el=document.createElementNS(ns,tag);Object.keys(attrs).forEach(function(k){el.setAttribute(k,String(attrs[k]))});return el}
  svg.setAttribute('viewBox','0 0 '+s.width+' '+s.height);
  svg.appendChild(node('image',{href:b.image_url,x:0,y:0,width:s.width,height:s.height,preserveAspectRatio:'none'}));
  if(symbol==='blueprint'){raw.hidden=true;raw.style.display='none';svg.hidden=false;svg.style.display='block';note.textContent='Interactive blueprint • existing evidence only. Each marker is an inspection candidate.';setupCaseMarkerDetails(file,b,svg,symbol,node);return}
  var leads=symbol==='Au?'?goldInspectionLeads(b):[],regions=symbol==='Au?'?leads:materialRegions(b,symbol),size=Math.max(18,Math.min(s.width,s.height)*0.05),color=symbol==='Au'||symbol==='Au?'?'#ffd54a':symbol==='Cu'?'#f5a16a':'#eeeeee';
  regions.forEach(function(r){var a=r.box,x=Math.min(s.width-size,Math.max(size,a.x+a.w/2)),y=Math.min(s.height-size,Math.max(size,a.y+a.h/2));svg.appendChild(node('rect',{x:a.x,y:a.y,width:a.w,height:a.h,fill:'none',stroke:color,'stroke-width':Math.max(2,size/10),'stroke-dasharray':symbol==='Au?'?size/2+' '+size/3:'none'}));svg.appendChild(node('circle',{cx:x,cy:y,r:size,fill:'#111111',stroke:color,'stroke-width':Math.max(2,size/10)}));var t=node('text',{x:x,y:y+size*0.32,'font-size':size,'font-weight':'bold','text-anchor':'middle',fill:color});t.textContent=symbol;svg.appendChild(t)});
  raw.hidden=true;raw.style.display='none';svg.hidden=false;svg.style.display='block';
  setupCaseMarkerDetails(file,b,svg,symbol,node);
  if(symbol==='Au?'){note.textContent=leads.length?leads.length+' inspection lead(s), not gold detections. Au? means investigate package or contact construction; no composition or yield is established.':'No eligible gold inspection leads in this view. Presence remains unknown.';leads.forEach(function(r){var line=document.createElement('div');line.textContent='Marker '+String(r.number==null?'?':r.number)+' • '+r.reason;note.appendChild(line)});return}
  note.textContent=regions.length?regions.length+' '+symbol+' candidate region(s) in this photo. Possible material only; composition, grams and payout are unverified.': 'No detector-supported '+symbol+' locations in this view. Presence remains unknown, not absent.';
}

function syncCasePreviewUrls(){
  casePreviewUrls.forEach(function(url,file){if(caseFiles.indexOf(file)<0){URL.revokeObjectURL(url);casePreviewUrls.delete(file);caseMaterialBlueprints.delete(file)}});
}
function casePreviewUrl(file){
  if(!casePreviewUrls.has(file)){try{casePreviewUrls.set(file,URL.createObjectURL(file))}catch(_){return ''}}
  return casePreviewUrls.get(file);
}
function closeCasePhotoViewer(){
  var dialog=E('casePhotoViewer');if(dialog&&dialog.open)dialog.close();
}
function openCasePhoto(index){
  var file=caseFiles[index];if(!file)return;
  var url=casePreviewUrl(file);if(!url)return;
  var dialog=E('casePhotoViewer');
  if(!dialog){
    dialog=document.createElement('dialog');dialog.id='casePhotoViewer';
    dialog.style.cssText='width:min(95vw,1000px);max-height:94vh;box-sizing:border-box;background:#101510;color:#e1ffdd;border:2px solid #39ff14;border-radius:12px;padding:12px;overflow:auto';
    dialog.innerHTML='<h2 id="casePhotoViewerTitle"></h2><p>Original photograph • local inspection only. No additional analysis or daily allowance.</p><div style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" data-zoom="1">Fit</button><button type="button" data-zoom="2">2×</button><button type="button" data-zoom="3">3×</button><button type="button" id="closeCasePhotoViewer">Close</button></div><p><label>Material layer <select id="caseMaterialLayer"><option value="original">Original photo</option><option value="blueprint">Blueprint • inspect all markers</option><option>Au</option><option value="Au?">Au? — inspection leads</option><option>Ag</option><option>Cu</option><option>Pd</option><option>Pt</option></select></label></p><p id="caseMaterialNote" role="status"></p><div id="casePhotoViewport" style="overflow:auto;max-height:67vh;margin-top:10px;background:#050505"><img id="casePhotoFull" alt="" style="display:block;width:100%;height:auto;max-height:65vh;object-fit:contain"><svg id="casePhotoMaterial" xmlns="http://www.w3.org/2000/svg" style="display:none;width:100%;height:auto" role="group" aria-label="Candidate material blueprint"></svg></div><div id="caseMarkerList" aria-label="Component marker buttons"></div><section id="caseMarkerDetail" aria-live="polite" style="margin-top:12px"></section>';
    dialog.setAttribute('aria-labelledby','casePhotoViewerTitle');document.body.appendChild(dialog);
    E('closeCasePhotoViewer').onclick=closeCasePhotoViewer;
    Array.prototype.forEach.call(dialog.querySelectorAll('[data-zoom]'),function(btn){btn.onclick=function(){
      var z=Number(btn.getAttribute('data-zoom')),img=E('casePhotoFull');
      img.style.width=(z*100)+'%';img.style.maxWidth='none';img.style.maxHeight=z===1?'65vh':'none';E('casePhotoMaterial').style.width=(z*100)+'%';
      E('casePhotoViewport').scrollLeft=0;E('casePhotoViewport').scrollTop=0;
    }});
    dialog.addEventListener('close',function(){E('casePhotoFull').removeAttribute('src');E('casePhotoMaterial').replaceChildren();E('caseMarkerList').replaceChildren();E('caseMarkerDetail').replaceChildren()});
  }
  E('casePhotoViewerTitle').textContent='Photo '+(index+1)+' of '+caseFiles.length+' • '+file.name;
  var img=E('casePhotoFull');img.src=url;img.alt='Original photo '+(index+1)+': '+file.name;
  img.style.width='100%';img.style.maxHeight='65vh';
  E('casePhotoMaterial').style.width='100%';E('caseMaterialLayer').value=caseMaterialBlueprints.has(file)?'blueprint':'original';
  E('caseMaterialLayer').onchange=function(){drawCaseMaterial(file,this.value)};drawCaseMaterial(file,E('caseMaterialLayer').value);
  E('casePhotoViewport').scrollLeft=0;E('casePhotoViewport').scrollTop=0;
  if(!dialog.open)dialog.showModal();
}
function tray(){
  var b=E('caseTray');if(!b)return;
  showCorrection();syncCasePreviewUrls();
  if(!caseFiles.length){b.innerHTML='<span class="muted">Case tray empty. Add 2–6 photos of the same board.</span>';return}
  b.innerHTML='<b>'+caseFiles.length+'/6 photos loaded</b>'+caseFiles.map(function(f,i){return '<div class="blueprint-item"><button type="button" data-view="'+i+'" aria-label="Inspect photo '+(i+1)+'" style="display:inline-flex;align-items:center;gap:8px;max-width:100%;flex-wrap:wrap"><img src="'+safe(casePreviewUrl(f))+'" alt="" style="width:88px;height:66px;object-fit:cover;border:1px solid #39ff14;border-radius:8px"><span class="blueprint-number">'+(i+1)+'</span><span class="blueprint-title">'+safe(f.name)+'</span> 🔍 Inspect</button> '+(caseCorrectionCompleted?'<b>Completed case</b>':caseCorrection&&caseCorrection.retained.indexOf(f)>=0?'<b>Retained (keep)</b>':'<button type="button" data-rm="'+i+'">'+(caseCorrection&&caseCorrection.rejected.indexOf(f)>=0?'Remove flagged photo':'Remove')+'</button>')+'</div>'}).join('');
  Array.prototype.forEach.call(b.querySelectorAll('[data-view]'),function(x){x.onclick=function(){openCasePhoto(Number(x.getAttribute('data-view')))}});
  Array.prototype.forEach.call(b.querySelectorAll('[data-rm]'),function(x){x.onclick=function(){if(caseRunPending||caseCorrectionCompleted)return;var i=Number(x.getAttribute('data-rm'));if(caseCorrection&&caseCorrection.retained.indexOf(caseFiles[i])>=0)return;caseFiles.splice(i,1);tray()}})
}
// Mirror the server upload limits for fast feedback. The server remains
// authoritative and checks actual decoded image contents, not just the name.
var CASE_IMAGE_MAX_BYTES=10*1024*1024;
var CASE_IMAGE_EXTENSIONS=/\.(jpe?g|png|webp|bmp|tiff?)$/i;
function caseFileError(file){
  var name=String(file&&file.name||'');
  if(!CASE_IMAGE_EXTENSIONS.test(name))return name+': unsupported image format. Use JPEG, PNG, WebP, BMP, or TIFF. Convert HEIC photos to JPEG first.';
  if(!file||!Number.isFinite(file.size)||file.size<=0)return name+': image is empty or unreadable.';
  if(file.size>CASE_IMAGE_MAX_BYTES)return name+': larger than the 10 MB per-photo limit. Resize or export a smaller copy.';
  return '';
}
function addFiles(files){
  if(caseRunPending||caseCorrectionCompleted)return;
  var incoming=Array.prototype.slice.call(files||[]),room=(caseCorrection?caseCorrection.count:6)-caseFiles.length;if(!incoming.length)return;
  if(room<=0){E('uploadStatus').textContent='Case tray already has 6 photos.';return}
  var accepted=[],warnings=[],skipped=0;
  incoming.forEach(function(f){
    var error=caseFileError(f);
    if(error){warnings.push(error);return}
    if(accepted.length>=room){skipped++;return}
    accepted.push(f)
  });
  accepted.forEach(function(f){caseFiles.push(f)});
  var status=accepted.length+' photo'+(accepted.length===1?'':'s')+' added. '+caseFiles.length+'/6 loaded.';
  if(skipped)status+=' '+skipped+' extra skipped (six-photo limit).';
  if(warnings.length)status+=' '+warnings.join(' ');
  E('uploadStatus').textContent=status;tray()
}
function addSingle(){var i=E('casePhoto');if(i&&i.files&&i.files.length){addFiles(i.files);i.value=''}}
function addBatch(){var i=E('casePhotos');if(i&&i.files&&i.files.length){addFiles(i.files);i.value=''}}
function economicsPaths(e){
  var p=e&&e.paths;
  if(Array.isArray(p))return p;
  if(!p||typeof p!=='object')return [];
  return Object.keys(p).map(function(k){return p[k]}).filter(Boolean)
}
function pathByName(e,name){
  var wanted=String(name||'').toUpperCase();
  return economicsPaths(e).find(function(p){return String(p.path||'').toUpperCase()===wanted})||null
}
function economicsWinner(e){return e&&(e.recommended_path||e.winner)||null}
function economicsReady(e){return !!(e&&(e.status==='ready'||economicsWinner(e))) }
function economicsAnswerHTML(d,fallback){
  var re=d.recovery_economics||{};
  if(economicsReady(re)){
    var winner=economicsWinner(re),p=pathByName(re,winner),h='<b>Best Move:</b> '+safe(winner||'Verified path');
    if(p&&p.net_value!=null)h+='<br><b>Net:</b> '+money(p.net_value);
    if(p&&p.gain_over_sell_whole!=null)h+='<br><b>Difference vs whole:</b> '+(p.gain_over_sell_whole>=0?'+':'')+money(p.gain_over_sell_whole);
    if(p&&p.incremental_value_per_minute!=null)h+='<br><b>Incremental value of time:</b> '+money(p.incremental_value_per_minute)+'/min';
    if(p&&p.net_value_per_hour!=null)h+='<br><b>Path value/hour:</b> '+money(p.net_value_per_hour)+'/hr';
    h+='<br><span class="muted">Board Sense compares only the verified values entered here. Scrap Radar adds distance, fuel, buyer terms and target hourly rate.</span>';
    return h
  }
  return safe((fallback&&fallback.message)||(fallback&&fallback.reason)||'Verified dollar/time values are still needed.')
}
function renderEconomics(d){
  var box=E('economicsBox'),e=d.recovery_economics||{};if(!box)return;
  if(!economicsReady(e)){
    box.innerHTML='<b>SPIKE Recovery Economics:</b> More verified dollar/time values are needed. No value was invented from the photos.';
    return
  }
  var h='<b>SPIKE Recovery Economics</b><br><b>Sell value basis:</b> '+safe(e.sell_value_basis||'Not provided')+'<br>';
  economicsPaths(e).forEach(function(p){
    if(!p||p.status==='needs_value')return;
    h+='<div class="lab-card"><b>'+safe(p.path||'RECOVERY PATH')+'</b><br>Net: '+money(p.net_value);
    if(p.net_value_per_minute!=null)h+=' • '+money(p.net_value_per_minute)+'/min';
    if(p.net_value_per_hour!=null)h+=' • '+money(p.net_value_per_hour)+'/hr';
    if(p.gain_over_sell_whole!=null)h+='<br>Difference vs whole: '+(p.gain_over_sell_whole>=0?'+':'')+money(p.gain_over_sell_whole);
    h+='</div>'
  });
  if(economicsWinner(e))h+='<div class="decision-box"><b>BEST MOVE:</b> '+safe(economicsWinner(e))+'</div>';
  box.innerHTML=h
}
function identityBlockKind(g){
  var s=upper(g&&g.status);
  if(['MULTIPLE_BOARDS_SUSPECTED','MULTIPLE_BOARDS_IN_FRAME_SUSPECTED','MULTIPLE_BOARDS_OR_OVERLAP_SUSPECTED'].indexOf(s)>=0)return 'multiple';
  if(['IDENTITY_UNCERTAIN','IDENTITY_CLARIFICATION_NEEDED'].indexOf(s)>=0)return 'clarification';
  return 'blocked';
}
function identityHTML(d){
  var g=d.same_board_verification||(d.case_analysis||{}).identity_gate;if(!g)return '';
  var reasons=(g.reasons||[]).map(function(x){return '<div>• '+safe(x)+'</div>'}).join(''),next=g.identity_next_step?'<div><b>Next step:</b> '+safe(g.identity_next_step)+'</div>':'';
  if(g.block_reconciliation){
    if(identityBlockKind(g)==='multiple'){
      var mr=d.multi_board_material_report||{},ready=mr.status==='SEPARATE_REPORTS_READY';
      return '<div class="decision-box"><h3>⚠️ MULTIPLE BOARDS DETECTED</h3><b>SPIKE stopped the boards from being merged.</b><br>'+(ready?'He kept working and produced separate mini-reports for the cleanly separable PCB bodies below.':'Physical evidence indicates more than one board is present. SPIKE will not combine their identities or values; add spacing if individual bodies cannot be isolated cleanly.')+reasons+next+'</div>';
    }
    return '<div class="decision-box"><h3>🔎 IDENTITY EVIDENCE NEEDED</h3><b>SPIKE stopped the case before combining evidence.</b><br>These photos do not provide enough whole-board geometry to prove that every view shows the same physical board. No multiple-board verdict is being claimed.'+reasons+next+'</div>';
  }
  if(g.status==='OPERATOR_CONFIRMED_SAME_BOARD')return '<div class="decision-box"><b>Same board confirmed by you.</b> Automatic photo matching was uncertain. Identity confidence is limited to '+safe(g.confidence||60)+'%; This statement is not independent physical identity proof.'+reasons+'</div>';
  return '<div class="lab-card"><b>🔎 Same-Board Verification:</b> '+safe(g.status||'checked')+' ('+safe(g.confidence||0)+'%)'+(g.whole_view_count!=null?'<br><b>Whole-board views:</b> '+safe(g.whole_view_count):'')+reasons+next+'</div>'
}
function multiBoardReportHTML(d){
  var m=d&&d.multi_board_material_report||{};
  if(!m.status)return '';
  if(m.status!=='SEPARATE_REPORTS_READY'){
    return '<div class="decision-box"><h3>🧩 MULTI-BOARD SPLIT</h3><b>Multiple boards confirmed, but clean individual crops were not proven.</b><br>'+safe(m.message||'Add a little space between the pieces and retake.')+(m.next_step?'<br><b>Next step:</b> '+safe(m.next_step):'')+'</div>'
  }
  var boards=Array.isArray(m.boards)?m.boards:[];
  var h='<div class="decision-box"><h3>🧩 SPIKE: SEPARATE BOARD REPORTS</h3><b>'+safe(m.board_count||boards.length)+' physical PCB bodies analyzed independently.</b><br>No identity, grade, or value was combined across the boards.';
  boards.forEach(function(b){
    var targets=Array.isArray(b.remaining_recovery_targets)?b.remaining_recovery_targets:[];
    var crop=b.crop_url?'<img src="'+safe(API+b.crop_url)+'" alt="Separated board '+safe(b.board_index||'?')+'" style="display:block;width:100%;max-height:260px;object-fit:contain;background:#111;border:1px solid #d6ff00;border-radius:8px;margin:8px 0">':'';
    h+='<div class="lab-card"><b>BOARD '+safe(b.board_index||'?')+'</b>'+crop+
      '<br><b>Identity:</b> '+safe(b.identity||'Unresolved')+
      (b.confidence!=null?'<br><b>Confidence:</b> '+safe(b.confidence)+'%':'')+
      '<br><b>Grade:</b> '+safe(b.grade||'UNRESOLVED')+
      (b.recovery_score!=null?'<br><b>Observed-feature score:</b> '+safe(b.recovery_score):'')+
      (b.condition?'<br><b>Condition:</b> '+safe(b.condition):'')+
      (b.specimen_completeness?'<br><b>Completeness:</b> '+safe(b.specimen_completeness):'')+
      (b.remaining_value_verdict?'<br><b>Remaining Value:</b> '+safe(b.remaining_value_verdict):'')+
      '<br><b>Pay Dirt Still Present:</b> '+(b.pay_dirt_still_present?'YES':'NO / NOT PROVEN')+
      (targets.length?'<br><b>Visible recovery targets:</b> '+targets.map(safe).join(', '):'')+
      (b.buyer_message?'<br><br>'+safe(b.buyer_message):'')+
      '</div>'
  });
  h+='<div class="muted">'+safe(m.rule||'Stop the merge, not the investigation.')+'</div></div>';
  return h
}
function threeAnswersHTML(d){
  var t=d.three_answers||{},i=t.identity||{},r=t.recovery||{},e=t.economics||{};
  if(!t.identity&&!t.recovery&&!t.economics&&!d.recovery_economics)return '';
  return '<div class="decision-box"><h3>🧠 SPIKE: THREE DIFFERENT ANSWERS</h3>'+
    '<div class="lab-card"><b>1. IDENTITY - What is it?</b><br>'+safe(i.answer||d.board_type||'Unresolved')+(i.subtype?'<br><b>Subtype:</b> '+safe(i.subtype):'')+(i.confidence!=null?'<br><b>Confidence:</b> '+safe(i.confidence)+'%':'')+'</div>'+
    '<div class="lab-card"><b>2. RECOVERY - What value is physically supported?</b><br><b>Grade:</b> '+safe(r.grade||d.grade||'WITHHELD')+(r.score!=null?'<br><b>Observed-feature score:</b> '+safe(r.score):(d.score!=null?'<br><b>Observed-feature score:</b> '+safe(d.score):''))+(r.condition?'<br><b>Condition:</b> '+safe(r.condition):'')+(r.remaining_opportunity?'<br><b>Remaining Opportunity:</b> '+safe(r.remaining_opportunity):'')+'</div>'+
    '<div class="lab-card"><b>3. ECONOMICS - What should we do with it?</b><br>'+economicsAnswerHTML(d,e)+'</div>'+
    '<div class="muted">'+safe(t.separation_rule||'Identity, recovery, and economics are independent answers.')+'</div></div>'
}
function processorMarkingsHTML(d){
  var m=d.processor_markings||{},c=m.candidates||[],h='<div class="decision-box"><b>CPU lettering check:</b> '+safe(m.status||'unavailable');
  if(c.length)h+='<br><b>Family candidates:</b> '+c.map(safe).join(', ');
  (m.views||[]).forEach(function(v){if((v.observed_text||[]).length)h+='<div class="lab-card"><b>Lettering read in photo '+safe(v.view_number)+':</b><br>'+v.observed_text.map(safe).join('<br>')+'</div>'});
  h+='<p>'+safe(m.message||'No CPU family could be read. Add a straight-on close-up of the marked lid.')+'</p><small>Lettering candidates need your confirmation. Exact model, same-item identity, condition and metal content remain unverified.</small></div>';
  return h;
}
function reportHeading(processor){
  var box=E('predictionBox'),section=box&&box.closest('section'),heading=section&&section.querySelector('h2');
  if(heading)heading.textContent=processor?'🔍 Processor Inspection Report':'🔍 Board Investigation Report';
}
// Server response details are shown as text, never inserted as HTML.
// Only use clearly bounded, customer-safe messages for failed requests.
function caseUploadError(status,payload){
  var details=payload&&payload.detail;
  var supplied=payload&&typeof payload.message==='string'?payload.message:
    typeof details==='string'?details:'';
  if(status===429||payload&&payload.status==='limit_reached')
    return supplied||"Today's free board analysis has been used. Return tomorrow or sign in with your plan.";
  if(status===413)return 'Upload too large. Each image must be no larger than 10 MB. Reduce the photo size and try again.';
  if(status===415)return 'Image format not supported. Use JPEG, PNG, WebP, BMP, or TIFF. Convert HEIC first.';
  if(status===503||payload&&payload.status==='temporarily_unavailable')
    return supplied||'Board Sense is temporarily unavailable. Your case was not verified; try again later.';
  if(status===400||status===422)return supplied||'The server could not accept this case. Check the photos and try again.';
  if(status>=500)return 'Board Sense had a server problem. No verified report was produced. Try again later.';
  return supplied||'Case request failed (HTTP '+status+'). No verified report was produced.';
}
async function run(){
  if(caseRunPending||caseCorrectionCompleted)return;
  var correcting=caseCorrection;
  if(correcting){
    if(!correctionContext()||!correctionReady(correcting,caseFiles,Date.now())){
      E('uploadStatus').textContent='Keep the retained photographs, replace every flagged view, and submit before expiration.';return;
    }
    if((E('caseItemKind')&&E('caseItemKind').value!=='auto')||(E('sameBoardConfirmation')&&E('sameBoardConfirmation').checked)){
      E('uploadStatus').textContent='Use automatic board detection and leave the same-board confirmation unchecked for correction.';return;
    }
  }
  if(caseFiles.length<2){E('uploadStatus').textContent='Add at least 2 photos of the same board before analysis.';return}
  try{window.dispatchEvent(new CustomEvent('boardSenseCaseReportReset'))}catch(_){}
  caseMaterialBlueprints.clear();var submittedFiles=caseFiles.slice();caseRunPending=true;
  var btn=E('analyzeCaseBtn');btn.disabled=true;E('uploadStatus').textContent='SPIKE is verifying board identity before reconciling '+caseFiles.length+' views...';
  try{
    var fd=new FormData();submittedFiles.forEach(function(f){fd.append('files',f)});
    var itemKind=E('caseItemKind')?E('caseItemKind').value:'auto';
    fd.append('item_kind',itemKind);
    if(correcting)fd.append('correction_receipt',correcting.receipt);
    if(E('sameBoardConfirmation')&&E('sameBoardConfirmation').checked)fd.append('operator_same_board_confirmation','true');
    var sell=num('sellValue'),recovered=num('recoveredValue'),minutes=num('laborMinutes');
    if(sell!=null&&sell>0)addField(fd,'current_sell_whole_value',sell);
    if(recovered!=null&&recovered>0)addField(fd,'full_recovery_value',recovered);
    if(minutes!=null&&minutes>=0)addField(fd,'full_minutes',minutes);
    // Never put a receipt in the URL, storage, diagnostics or report events.
    var r=await fetch(API+'/analyze-case',{method:'POST',body:fd,cache:'no-store',redirect:'error'});
    if(correcting&&r.status!==400&&r.status!==422){clearCorrection();tray()}
    var p;
    try{p=await r.json()}catch(_){p=null}
    if(!r.ok)throw new Error(caseUploadError(r.status,p));
    if(!p||typeof p!=='object')throw new Error('The server returned an unreadable result. No board report was accepted.');
    if(p.status==='error'||p.status==='limit_reached'||p.status==='temporarily_unavailable')throw new Error(caseUploadError(r.status,p));
    var duplicatePairs=duplicatePreflightPairs(p,submittedFiles.length);
    if(duplicatePairs){
      if(correcting)throw new Error('Correction response was not confirmed. Check your remaining allowance.');
      clearMissionState();
      var suspected=p.photo_overlap_diagnostics.duplicate_photo_basis==='near_identical_jpeg';
      if(E('predictionBox'))E('predictionBox').textContent=(suspected?'Nearly identical photos: ':'Repeated photos: ')+duplicatePairs.map(function(pair){return 'Photo '+pair[0]+' and Photo '+pair[1]}).join('; ')+'. Replace repeated photos with distinct views of the same board. No combined report was generated.';
      if(E('economicsBox'))E('economicsBox').textContent='Withheld: duplicate photographs were rejected before analysis.';
      E('uploadStatus').textContent=(suspected?'Nearly identical photos detected. ':'Repeated photos detected. ')+'Your daily analysis has not been used. Replace the flagged views and retry.';
      try{window.dispatchEvent(new CustomEvent('boardSenseObjectGateBlocked',{detail:{reason:'duplicate_photos_preflight'}}))}catch(_){}
      return;
    }
    var confirmedPhotoCount=verifiedPhotoCount(p,submittedFiles.length);
    var serverOffered=!!(p.correction&&p.correction.status==='available');
    var inReviewContext=correctionContext();
    var offer=!correcting&&inReviewContext?correctionOffer(p,submittedFiles,Date.now()):null;
    var correctionUsed=!!(correcting&&p.correction&&p.correction.status==='used'&&p.free_usage&&p.free_usage.reason==='correction_redeemed'&&p.free_usage.used_today===1&&p.free_usage.remaining===0);
    if(p.correction)delete p.correction;
    if(correcting&&!correctionUsed)throw new Error('The server did not confirm correction use. No report was accepted.');
    if(offer){caseCorrection=offer;tray()}
    if(itemKind==='processor'&&(!p.combined||p.combined.status!=='component_inspection'))throw new Error('Processor mode was not confirmed by the server. Reload and retry; no board valuation is shown.');
    reportHeading(p.combined&&p.combined.status==='component_inspection');
    var d=p.combined||{},idg=d.same_board_verification||{},identityBlocked=d.status==='case_identity_failed'||d.status==='case_identity_clarification'||idg.block_reconciliation,objectBlocked=caseObjectBlock(d,p,identityBlocked),blocked=identityBlocked||objectBlocked;
    if(blocked){
      clearMissionState();
      try{window.dispatchEvent(new CustomEvent('boardSenseObjectGateBlocked',{detail:{reason:'case_review_required'}}))}catch(_){}
    }
    if(!blocked){reportPhotoUrls=submittedFiles.map(function(file){try{return URL.createObjectURL(file)}catch(_){return ''}});p.__localReportPhotos=reportPhotoUrls.slice();}
    try{window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{payload:p,blocked:blocked}}))}catch(_){}
    if(objectBlocked){
      try{localStorage.removeItem(HANDOFF_KEY)}catch(_){}
      clearMissionState();
      reportHeading(d.status==='component_inspection');
      if(E('predictionBox'))E('predictionBox').innerHTML=d.status==='component_inspection'?'<h3>Processor inspection</h3><div class="type-box"><b>'+safe(d.board_type)+'</b><br>Photos inspected: '+safe(confirmedPhotoCount)+'<br>Identity basis: your item selection; see the separate lettering check below.<br>'+safe(d.recommendation)+'</div>'+processorMarkingsHTML(d)+threeAnswersHTML(d):objectGateStopHTML(d,p,!!offer);
      if(E('economicsBox'))E('economicsBox').innerHTML=d.status==='component_inspection'?'<b>Processor value withheld:</b> Obtain a processor-specific buyer quote and verify its condition. Gold quantity remains unmeasured.':'<b>Economics withheld:</b> SPIKE did not confirm a circuit board.';
      E('uploadStatus').textContent=d.status==='component_inspection'?'Processor inspection complete. Board grades, board prices, and board handoff are disabled.':'Board screening needs review. A failed screening check is not proof of a non-board object.';
      try{window.dispatchEvent(new CustomEvent('boardSenseObjectGateBlocked',{detail:{reason:d.status==='component_inspection'?'processor_inspection':'pcb_not_confirmed'}}))}catch(_){}
    }else{
      if(typeof renderBoardData==='function'&&!blocked)renderBoardData(d);
      if(!blocked)renderComponentBreakdown(d,p);
      if(identityBlocked){
        try{localStorage.removeItem(HANDOFF_KEY)}catch(_){}
        if(E('economicsBox')){
          var mr=d.multi_board_material_report||{};
          E('economicsBox').innerHTML=mr.status==='SEPARATE_REPORTS_READY'
            ?'<b>Combined economics withheld:</b> These are separate physical boards. SPIKE reported each board independently above; enter or compare verified values per board rather than blending the lot.'
            :'<b>Economics withheld:</b> Board identity must be verified before value paths are compared.';
        }
      }else renderEconomics(d);
      if(E('predictionBox'))E('predictionBox').innerHTML=(identityBlocked?identityHTML(d)+multiBoardReportHTML(d):'<h3>📸 SPIKE MULTI-PHOTO BOARD CASE</h3>'+identityHTML(d)+'<div class="type-box"><div class="type-name">'+safe(d.board_type||'Unknown')+'</div><b>Photos compared:</b> '+safe(confirmedPhotoCount)+'<br><b>Grade:</b> '+safe(d.grade||'N/A')+'<br><b>Confidence:</b> '+safe(d.confidence||0)+'%<br><b>Observed-feature score:</b> '+safe(d.score||0)+'<br><b>Recommendation:</b> '+safe(d.recommendation||'Manual review required.')+'<br><b>Engine:</b> '+safe(d.model||'Board Sense')+'</div>')+threeAnswersHTML(d);
      var mr=d.multi_board_material_report||{};
      E('uploadStatus').textContent=identityBlocked?(identityBlockKind(idg)==='multiple'?(mr.status==='SEPARATE_REPORTS_READY'?'Case split: '+safe(mr.board_count)+' separate board reports ready. No identities or values were combined.':'Case stopped: evidence of separate boards in a frame or across views. Review the flagged photos.'):'Case paused: same-board identity is uncertain. No combined grade or economics was issued. Check your remaining allowance before starting another analysis.'):(idg.status==='OPERATOR_CONFIRMED_SAME_BOARD'?'User-confirmed same board. Analysis complete with limited identity confidence.':'Board identity checked. Three-answer board case complete.');
    }
    if(offer){
      E('uploadStatus').textContent='One correction authorized. Replace only the flagged photographs and submit before expiration.';
      if(E('predictionBox'))E('predictionBox').innerHTML+='<p><b>Correction authorized:</b> Keep the retained photos and replace the flagged views. Submit the one-time correction before the displayed expiration.</p>';
    }
    if(serverOffered&&!offer&&!correcting){
      // Diagnostic only: do not log, display, copy or persist the receipt.
      var cs=E('correctionStatus');
      if(cs)cs.textContent='Server offered a correction, but the browser could not accept it ('+
        (inReviewContext?'response validation':'staging context')+'). Do not submit another analysis.';
    }
    setCaseMaterialBlueprints(p,submittedFiles);
    if(correctionUsed){
      caseCorrectionCompleted=true;
      E('uploadStatus').textContent+=' Correction used; no second daily allowance charged.';
      tray();
    }
  }catch(e){
    // On an ambiguous network failure do not promise a still-valid receipt.
    // Explicit validation rejection keeps the local receipt for correction.
    if(correcting&&(!r||r.status!==400&&r.status!==422)){clearCorrection();tray()}
    try{localStorage.removeItem(HANDOFF_KEY);window.dispatchEvent(new CustomEvent('boardSenseObjectGateBlocked',{detail:{reason:'case_analysis_failed'}}))}catch(_){}
    if(E('predictionBox'))E('predictionBox').textContent='No verified combined report: '+e.message;
    ['recoveryBox','reasoningBox','lessonBox','blueprintBox','labBox','economicsBox'].forEach(function(id){if(E(id))E(id).textContent='Withheld: this case did not produce a verified combined report.'});
    E('uploadStatus').textContent='Case analysis failed: '+e.message}finally{caseRunPending=false;btn.disabled=caseCorrectionCompleted}
}
function clearMissionState(){
  reportHeading(false);
  try{window.dispatchEvent(new CustomEvent('boardSenseCaseReportReset'))}catch(_){}
  try{localStorage.removeItem(TARGET_KEY);localStorage.removeItem(HANDOFF_KEY)}catch(_){}
  try{window.ScrapRadarInspectionTarget=null}catch(_){}
  var panel=E('inspectionTargetPanel');if(panel)panel.remove();
  ['spikeImage','spikeImageCloseup'].forEach(function(id){var i=E(id);if(i)i.value=''});
  if(E('spikeStatus'))E('spikeStatus').textContent='Recognition mode ready. No inspection mission active.';
  if(E('spikeBox'))E('spikeBox').textContent='Spike Glass recognition candidates will appear here.';
  if(E('blueprintBox'))E('blueprintBox').innerHTML='<p class="muted">Analyze a board to generate its visual map.</p>';
  if(E('labBox'))E('labBox').textContent='Scan an item to route it into the right recovery labs.';
  if(E('reasoningBox'))E('reasoningBox').textContent='Weighted hypotheses will appear here.';
  if(E('recoveryBox'))E('recoveryBox').textContent='Recovery information will appear here.';
  if(E('lessonBox'))E('lessonBox').textContent='Reference-sheet guidance will appear here.';
  if(E('economicsBox'))E('economicsBox').textContent='Add values above to compare selling whole against recovery labor.';
  if(E('spikeScrapBridgeStatus'))E('spikeScrapBridgeStatus').textContent='No active inspection mission. New board/object ready.';
  if(E('sendSpikeToScrap'))E('sendSpikeToScrap').disabled=true;
  try{window.dispatchEvent(new CustomEvent('boardSenseNewObject',{detail:{clearedInspectionTarget:true}}))}catch(_){}
}
function reset(){
  if(caseRunPending){E('uploadStatus').textContent='Wait for this analysis to finish before starting a new case.';return}
  closeCasePhotoViewer();caseMaterialBlueprints.clear();caseCorrectionCompleted=false;clearCorrection();caseFiles=[];['casePhoto','casePhotos'].forEach(function(id){var i=E(id);if(i)i.value=''});tray();
  if(E('sameBoardConfirmation'))E('sameBoardConfirmation').checked=false;
  if(E('caseItemKind'))E('caseItemKind').value='auto';
  clearMissionState();
  if(E('sellValue'))E('sellValue').value='0';if(E('recoveredValue'))E('recoveredValue').value='0';if(E('laborMinutes'))E('laborMinutes').value='';
  E('uploadStatus').textContent='New board/object ready. Prior inspection mission cleared. Add 2–6 photos of one board.';
  if(E('predictionBox'))E('predictionBox').textContent='Waiting for scan...'
  if(E('componentBreakdownBox'))E('componentBreakdownBox').innerHTML='<p class="muted">Analyze a board to build the component breakdown.</p>';
}
function install(){
  var a=E('boardImageA');if(!a)return;var s=a.closest('section');if(!s)return;
  ensureBreakdownPanel();
  s.innerHTML='<h2>📷 SPIKE Multi-Photo Board Case</h2><p><b>One physical board, several views.</b> SPIKE verifies case identity first, then gives three separate answers: identity, recovery, and economics.</p><div class="side-box"><b>Fast batch:</b> Select 2–6 saved photos together.<br><input type="file" id="casePhotos" accept="image/*" multiple><button type="button" id="addCasePhotosBtn">＋ Add Selected Photos</button><br><br><b>Single-photo fallback:</b><br><input type="file" id="casePhoto" accept="image/*"><button type="button" id="addCasePhotoBtn">＋ Add One Photo</button><div id="caseTray" style="margin-top:12px"></div></div><p><label><input type="checkbox" id="sameBoardConfirmation"> I confirm every photo shows the same physical board (front, back, or close-up).</label><br><small>This records your statement only. It cannot independently verify physical identity or authorize a combined grade.</small></p><div class="scan-actions"><button type="button" id="analyzeCaseBtn">Verify & Analyze Board Case</button><button type="button" id="resetCaseBtn">Start New Board</button></div><p id="correctionStatus" role="status" aria-live="polite"></p><p id="uploadStatus">Ready. Add 2–6 photos of one board.</p>';
  var choice=document.createElement('p');choice.innerHTML='<label>Item being inspected <select id="caseItemKind"><option value="auto">Whole board / automatic detection</option><option value="processor">Loose processor / CPU (I identified it)</option></select></label><br><small>Use processor mode for opened or damaged CPU packages. This records your identification and withholds board pricing.</small>';s.insertBefore(choice,E('casePhotos').closest('.side-box'));
  E('addCasePhotosBtn').onclick=addBatch;E('addCasePhotoBtn').onclick=addSingle;E('analyzeCaseBtn').onclick=run;E('resetCaseBtn').onclick=reset;tray();
  var v=document.querySelector('.version-stamp');if(v)v.textContent='Harbor Rich Dashboard • SPIKE Case Tray v1.4 • Correction Review'
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
