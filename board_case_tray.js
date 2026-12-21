/* SPIKE Case Tray v1.2 - multi-board frames stop merging but can keep separate material reports alive. */
(function(){
var caseFiles=[];
var caseRunPending=false;
var duplicateViews=[];
// Only valid, explicitly non-deducting staging pauses can enable local correction.
// A corrected file set is a NEW reservation, never redemption of a charged case.
var correctionReview=null;
var pendingCaseId=null;
var testerPauseFiles=null;
function sameTesterFiles(){
  return protectedRecoveryEnabled() && testerPauseFiles &&
    testerPauseFiles.length===caseFiles.length &&
    testerPauseFiles.every(function(file,i){return file===caseFiles[i]});
}
// A bypassed tester has no reservation or recoverable report. Accept only
// a stop, never a completed result, from this alternate response shape.
function testerStop(p,gate,files){
  var u=p.free_usage;
  return protectedRecoveryEnabled() && p.status==='success' &&
    u && u.allowed===true && u.reason==='authorized_tester_bypass' &&
    u.limit===-1 && u.remaining===-1 && !('case_id' in p) &&
    !('allowance_consumed' in p) && gate && gate.block_reconciliation===true &&
    p.photo_count===files.length && Array.isArray(p.views) &&
    p.views.length===files.length && p.views.every(function(v,i){
      return v && v.view_number===i+1 && v.board===files[i].name;
    });
}
var caseRecoveryEpoch=0;
var protectedReceipt=null;
var protectedUncertain=false;
var recoveryInFlight=false;
var RECOVERY_STAGING_API='https://boardsensestaging-staging.up.railway.app';
function protectedRecoveryEnabled(){return window.__boardSenseProtectedRecoveryStaging===true&&API===RECOVERY_STAGING_API}
function stagingDiagnostics(p){if(protectedRecoveryEnabled()){try{window.dispatchEvent(new CustomEvent('boardSenseStagingDiagnostics',{detail:{payload:p}}))}catch(_){}}}
function newProtectedReceipt(count){
  if(!window.crypto||typeof window.crypto.getRandomValues!=='function')throw Error('Secure report recovery is unavailable in this browser. No analysis submitted.');
  var bytes=window.crypto.getRandomValues(new Uint8Array(32));
  return {value:Array.from(bytes,function(x){return x.toString(16).padStart(2,'0')}).join(''),count:count};
}
function recoveryButton(visible){var b=E('caseRecoverReportBtn');if(b){b.hidden=!visible;b.disabled=false;if(b.style)b.style.display=visible?'':'none'}}
function hideCaseRecovery(){caseRecoveryEpoch++;recoveryButton(false);var b=E('caseCheckAllowanceBtn');if(b){b.hidden=true;b.disabled=false;if(b.style)b.style.display='none'}}
function showCaseRecovery(){recoveryButton(!!(protectedReceipt&&protectedUncertain&&protectedRecoveryEnabled()));var b=E('caseCheckAllowanceBtn');if(b){b.hidden=false;b.disabled=false;if(b.style)b.style.display=''}}
function clearPendingCase(keepReceipt){if(correctionReview==='retake')correctionReview='editing';testerPauseFiles=null;pendingCaseId=null;hideCaseRecovery();if(keepReceipt!==true){protectedReceipt=null;protectedUncertain=false}if(E('sameBoardConfirmation'))E('sameBoardConfirmation').checked=false;}
function recoveryMessage(){return 'Connection or response interrupted. No verified report received. The server may still be processing or may have completed the case. Your photos are retained. '+(protectedReceipt&&protectedUncertain?'Use Recover completed report without resubmitting photos, or check your allowance.':'Check your allowance before retrying.')}
async function recoverCaseReport(){
  var button=E('caseRecoverReportBtn');
  if(caseRunPending||recoveryInFlight||!button||button.hidden||button.disabled||!protectedRecoveryEnabled()||!protectedReceipt||!protectedUncertain)return;
  var epoch=++caseRecoveryEpoch,receipt=protectedReceipt;
  var allowanceButton=E('caseCheckAllowanceBtn');if(allowanceButton)allowanceButton.disabled=false;
  var controller=typeof AbortController==='function'?new AbortController():null;
  var timer=controller?setTimeout(function(){controller.abort()},35000):null;
  recoveryInFlight=true;button.disabled=true;
  E('uploadStatus').textContent='Recovering the completed report without resubmitting photographs…';
  try{
    var options={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({receipt:receipt.value}),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',credentials:'omit'};
    if(controller)options.signal=controller.signal;
    var r=await fetch(RECOVERY_STAGING_API+'/recover-case',options);
    if(epoch!==caseRecoveryEpoch)return;
    if(!r.ok){
      E('uploadStatus').textContent=r.status===404?'No completed report is available yet. It may still be processing or the 15-minute recovery window may have expired. Do not resubmit automatically.':r.status===429?'Recovery request limit reached. Wait at least one minute and try Recover completed report again.':'Report recovery temporarily unavailable. Your photos and receipt are retained; try again when connected.';
      return;
    }
    var p=await r.json();
    if(epoch!==caseRecoveryEpoch)return;
    if(!p||p.status!=='success'||p.mode!=='same_board_multi_photo'||p.allowance_consumed!==true||!p.combined||p.combined.status==='case_identity_failed'||p.combined.status==='case_identity_clarification'||(p.combined.same_board_verification||{}).block_reconciliation)throw Error('Unverified recovery response');
    verifiedPhotoCount(p,receipt.count);
    if(p.views.some(function(v,i){return !v||v.view_number!==i+1}))throw Error('Invalid recovery view order');
    renderCompletedCase(p,'auto',receipt.count);
    clearPendingCase();
    E('uploadStatus').textContent='Completed report restored. No new analysis or additional allowance deduction. '+E('uploadStatus').textContent;
  }catch(_){if(epoch===caseRecoveryEpoch)E('uploadStatus').textContent='Unable to restore a verified report. Your photos and receipt are retained; check the connection and try recovery again.'}
  finally{if(timer!==null)clearTimeout(timer);recoveryInFlight=false;if(epoch===caseRecoveryEpoch)button.disabled=false;if(!protectedUncertain)tray()}
}
async function checkCaseAllowance(){
  var button=E('caseCheckAllowanceBtn');if(caseRunPending||recoveryInFlight||!button||button.hidden||button.disabled)return;
  var epoch=caseRecoveryEpoch,controller=typeof AbortController==='function'?new AbortController():null;
  var timer=controller?setTimeout(function(){controller.abort()},5000):null;
  button.disabled=true;E('uploadStatus').textContent='Checking current allowance without resubmitting photographs…';
  try{
    var options={cache:'no-store'};if(controller)options.signal=controller.signal;
    var r=await fetch(API+'/free-usage',options),p=await r.json(),u=p&&p.free_usage;
    if(!r.ok||!u)throw Error('Allowance unavailable');
    if(epoch!==caseRecoveryEpoch)return;
    var text;
    if(u.reason==='authorized_tester_bypass')text='Tester access is active. This does not establish the public allowance or whether the interrupted request finished. No report received.';
    else if(!Number.isSafeInteger(u.used_today)||!Number.isSafeInteger(u.limit)||!Number.isSafeInteger(u.remaining)||u.used_today<0||u.limit<0||u.remaining<0||u.remaining!==Math.max(0,u.limit-u.used_today))throw Error('Allowance unavailable');
    else if(u.remaining===0)text='The server currently reports '+u.used_today+' of '+u.limit+' used. No report received; do not submit again while your allowance is exhausted. '+(protectedReceipt&&protectedUncertain?'Use Recover completed report to try retrieving the original without another charge.':'Automatic recovery of a completed but undelivered report is not available.');
    else text='The server currently reports '+u.remaining+' of '+u.limit+' available. An interrupted request may still finish or reserve capacity for up to 15 minutes. '+(pendingCaseId?'The prior confirmation case is retained; after checking completion, explicitly confirm again only if these are the same photos of one physical board.':'Wait for the prior request to settle before starting another case.');
    E('uploadStatus').textContent=text;
  }catch(_){if(epoch===caseRecoveryEpoch)E('uploadStatus').textContent='Unable to verify your allowance. Do not assume no deduction. Your photos are retained; check again when the connection returns.'}
  finally{if(timer!==null)clearTimeout(timer);if(epoch===caseRecoveryEpoch)button.disabled=false}
}
function correctionEditLocked(){return caseRunPending||recoveryInFlight||protectedUncertain||correctionReview==='multiple'}
function correctionAllowed(index){return !correctionEditLocked()&&(duplicateViews.indexOf(index+1)>=0||correctionReview==='clarification'||correctionReview==='retake'||correctionReview==='editing')}
function replaceCasePhoto(index,file){
  if(!Number.isInteger(index)||index<0||index>=caseFiles.length||!correctionAllowed(index))return false;
  var error=caseFileError(file);
  if(error){E('uploadStatus').textContent=error;return false}
  if(caseFiles.indexOf(file)>=0){E('uploadStatus').textContent='Choose a distinct replacement photograph.';return false}
  closeCasePhotoViewer();clearCaseInspectionEvidence();caseFiles[index]=file;clearPendingCase();
  duplicateViews=duplicateViews.filter(function(n){return n!==index+1});
  clearMissionState();
  E('uploadStatus').textContent='Photo '+(index+1)+' replaced. Other photos retained. '+(duplicateViews.length?'Replace remaining flagged photos.':'Ready for a new verification request. No analysis submitted by this edit. A successful new analysis uses the normal allowance. A prior reservation may need to expire before a fresh request is accepted.');
  tray();return true;
}
function validCaseId(v){return typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);}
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
  var imageUrl=sourceName&&previewUrls[sourceName]?previewUrls[sourceName]:(bp.image_url?((/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(bp.image_url||'')?bp.image_url:API+bp.image_url+'?t='+Date.now())):'');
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
function objectGateStopHTML(d,p){
  var t=d&&d.three_answers||{},i=t.identity||{},confidence=d&&d.confidence!=null?d.confidence:i.confidence;
  var views=(p&&Array.isArray(p.views))?p.views:[];
  var diagnostics=views.map(function(view,index){
    var gate=view&&view.object_gate||{},mode=String(gate.mode||'unknown').toLowerCase();
    if(mode==='board')return '';
    var score=Number(gate.board_likelihood);
    return '<li><b>Photo '+safe(view.view_number||index+1)+': '+safe(view.board||'unnamed')+'</b> — '+safe(gate.label||'Unclassified')+(Number.isFinite(score)?' (PCB evidence score '+safe(score)+')':'')+'</li>';
  }).filter(Boolean);
  var diagnosticHTML=diagnostics.length?'<p><b>Photos needing PCB review:</b></p><ul>'+diagnostics.join('')+'</ul>':'<p>Photo-level data does not identify a rejected view. Review the case identity and object-gate details.</p>';
  return '<h3>🛑 ANALYSIS STOPPED — PCB NOT CONFIRMED</h3><div class="decision-box"><b>What SPIKE found:</b> '+safe(i.answer||d.board_type||'Unknown object')+(confidence!=null?' • '+safe(confidence)+'% confidence':'')+'<br>'+diagnosticHTML+'Board grading, recovery reasoning, economics, and Scrap Radar handoff were withheld.<br><br><b>Next step:</b> Each uploaded photo must visibly contain the same physical PCB. An empty laptop chassis after removal is useful disassembly context, but is not a board image for this case. Replace any no-board view with a clear component-side or back-side photo; never combine different boards.</div>';
}
// Local-only inspection. Exact File identity, never filename or server calls.
var casePreviewUrls=new Map();
var caseMaterialBlueprints=new Map();
var caseComparisonEvidence=null;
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
function caseOriginalCropPlan(b,r,w,h){
  if(!b||!b.coordinate_space||w!==b.coordinate_space.width||h!==b.coordinate_space.height)return null;
  var a=caseMarkerCrop(b,r),scale=Math.min(1,1000/Math.max(a[2],a[3]));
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
    var image=new Image();
    image.onload=function(){
      if(!current())return;
      var plan=caseOriginalCropPlan(b,r,image.naturalWidth,image.naturalHeight);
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
  line('Original-photo close-up, without numbered overlays. Enlargement cannot recover unreadable detail.');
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

function clearCaseInspectionEvidence(){caseMaterialBlueprints.clear();caseComparisonEvidence=null}
 // Only disclose metrics actually emitted by the current backend. These are
 // visual geometry diagnostics, never independent physical identity evidence.
function comparisonMetrics(m){
  if(!m||m.independent_physical_identity_verified!==false||!['overlapping_view_candidate','inconclusive','insufficient_image_features','duplicate_upload'].includes(m.status))return null;
  var out={status:m.status};
  for(var k of ['mutual_matches','geometric_inliers']){
    if(m[k]!=null){if(!Number.isSafeInteger(m[k])||m[k]<0||m[k]>10000)return null;out[k]=m[k]}
  }
  if(out.geometric_inliers!=null&&(out.mutual_matches==null||out.geometric_inliers>out.mutual_matches))return null;
  if(m.inlier_fraction!=null){if(typeof m.inlier_fraction!=='number'||!Number.isFinite(m.inlier_fraction)||m.inlier_fraction<0||m.inlier_fraction>1)return null;out.inlier_fraction=m.inlier_fraction}
  if(m.inlier_spread!=null){if(!Array.isArray(m.inlier_spread)||m.inlier_spread.length!==2||!m.inlier_spread.every(function(n){return typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1}))return null;out.inlier_spread=m.inlier_spread.slice()}
  if(out.status==='overlapping_view_candidate'&&(out.mutual_matches==null||out.geometric_inliers==null||out.inlier_fraction==null||!out.inlier_spread))return null;
  return out;
}
// Registration targets are normalized inspection hints from the exact accepted
// photo pair. They never establish physical identity or change any report data.
function inspectionLandmarks(g){
  if(!g||g.status!=='same_face_overlap_candidate'||g.inspection_only!==true||g.independent_physical_identity_verified!==false||
    !Number.isSafeInteger(g.mutual_matches)||!Number.isSafeInteger(g.inliers)||g.inliers<24||g.mutual_matches<g.inliers||g.mutual_matches>10000||
    typeof g.inlier_fraction!=='number'||!Number.isFinite(g.inlier_fraction)||g.inlier_fraction<.68||g.inlier_fraction>1||
    !Array.isArray(g.coverage)||g.coverage.length!==2||!g.coverage.every(function(n){return typeof n==='number'&&Number.isFinite(n)&&n>=.25&&n<=1})||
    !Array.isArray(g.inspection_targets)||g.inspection_targets.length>4)return [];
  function box(b){return Array.isArray(b)&&b.length===4&&b.every(function(x){return typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1})&&b[2]>b[0]&&b[3]>b[1]}
  return g.inspection_targets.filter(function(t){return t&&t.inspection_only===true&&box(t.view_a_box)&&box(t.view_b_box)}).map(function(t){return {a:t.view_a_box.slice(),b:t.view_b_box.slice()}});
}
function comparisonPairs(p,files){
  var x=p&&p.combined&&p.combined.photo_overlap_diagnostics;
  // Legacy inspection-only metadata was top-level. Accept it only in isolated staging.
  var staging=protectedRecoveryEnabled();
  if(!x&&staging)x=p&&p.photo_overlap_diagnostics;
  if(!p||p.status!=='success'||p.mode!=='same_board_multi_photo'||!x||x.independent_physical_identity_verified!==false||!['diagnostic_only','duplicate_uploads_detected'].includes(x.status)||!Array.isArray(x.pairs)||x.pairs.length>15||
    !Array.isArray(p.views)||p.views.length!==files.length||p.views.some(function(v,i){return !v||v.view_number!==i+1}))return null;
  var pairs=new Map(),seen=new Set();
  x.pairs.forEach(function(r){
    if(!r||!Array.isArray(r.views)||r.views.length!==2||!r.views.every(function(n){return Number.isSafeInteger(n)&&n>=1&&n<=files.length})||r.views[0]>=r.views[1])return;
    var key=r.views.join(':');if(seen.has(key)){pairs.delete(key);return}seen.add(key);
    var orb=comparisonMetrics(r);if(!orb)return;
    var sift=r.sift_registration&&comparisonMetrics(r.sift_registration);
    var pair={orb:orb,sift:sift||null};
    if(staging&&p.photo_count===files.length&&x.status==='diagnostic_only'&&r.status!=='duplicate_upload'&&r.exact_duplicate!==true&&r.visual_duplicate_candidate!==true)pair.landmarks=inspectionLandmarks(r.spike_glass_registration);
    pairs.set(key,pair);
  });
  return {files:files.slice(),pairs:pairs};
}
function selectedComparison(a,b){
  if(!Number.isInteger(a)||!Number.isInteger(b)||a===b||a<0||b<0||a>=caseFiles.length||b>=caseFiles.length||caseFiles[a]===caseFiles[b])return null;
  var evidence=caseComparisonEvidence,metrics=null;
  if(evidence&&evidence.files.length===caseFiles.length&&evidence.files.every(function(f,i){return f===caseFiles[i]}))metrics=evidence.pairs.get([Math.min(a,b)+1,Math.max(a,b)+1].join(':'))||null;
  return {left:caseFiles[a],right:caseFiles[b],metrics:metrics};
}
function comparisonText(m,label){
  if(!m)return '';
  var names={overlapping_view_candidate:'Possible visual overlap',inconclusive:'Inconclusive',insufficient_image_features:'Insufficient image features',duplicate_upload:'Repeated upload'};
  var parts=[label+': '+names[m.status]];
  if(m.mutual_matches!=null)parts.push('mutual matches '+m.mutual_matches);
  if(m.geometric_inliers!=null)parts.push('geometric inliers '+m.geometric_inliers);
  if(m.inlier_fraction!=null)parts.push('inlier fraction '+m.inlier_fraction.toFixed(3));
  if(m.inlier_spread)parts.push('feature spread '+m.inlier_spread.map(function(n){return n.toFixed(3)}).join(' × '));
  return parts.join(' • ');
}
function clearComparisonLandmarks(){var el=E('caseCompareLandmarks');if(el){el.replaceChildren();el.hidden=true}}
function displayComparisonLandmarks(pair,a,b){
  var el=E('caseCompareLandmarks');if(!el)return;clearComparisonLandmarks();
  var targets=pair&&pair.metrics&&pair.metrics.landmarks;
  if(!targets||!targets.length)return;
  el.hidden=false;var btn=document.createElement('button');btn.type='button';btn.textContent='Inspect matched regions';el.appendChild(btn);
  var output=document.createElement('div');output.setAttribute('role','status');el.appendChild(output);
  btn.onclick=async function(){
    btn.disabled=true;output.replaceChildren();
    var note=document.createElement('p');note.textContent='Approximate local crops of registered visual landmarks; not component identification or proof of physical identity. No new analysis.';output.appendChild(note);
    function current(){return btn.parentNode===el&&E('caseCompareDialog')&&E('caseCompareDialog').open&&Number(E('caseCompareSelectA').value)===a&&Number(E('caseCompareSelectB').value)===b&&selectedComparison(a,b)&&selectedComparison(a,b).metrics===pair.metrics}
    try{
      for(var i=0;i<targets.length;i++){
        if(!current())return;
        var title=document.createElement('p');title.textContent='Registered landmark '+(i+1);output.appendChild(title);
        var row=document.createElement('div');row.style.cssText='display:flex;gap:8px;flex-wrap:wrap';output.appendChild(row);
        for(var j=0;j<2;j++){
          var file=j===0?pair.left:pair.right,box=targets[i][(j===0)===(a<b)?'a':'b'];
          var bitmap=await window.createImageBitmap(file);
          try{
            if(!current())return;
            var x=box[0]*bitmap.width,y=box[1]*bitmap.height,w=(box[2]-box[0])*bitmap.width,h=(box[3]-box[1])*bitmap.height;
            if(w<1||h<1)throw Error('Invalid crop');
            var scale=Math.min(1,440/Math.max(w,h)),canvas=document.createElement('canvas');
            canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
            canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Photo '+((j===0?a:b)+1)+' registered landmark '+(i+1));
            canvas.style.cssText='max-width:100%;max-height:220px;width:auto;height:auto';
            var context=canvas.getContext('2d');if(!context)throw Error('Canvas unavailable');
            context.drawImage(bitmap,x,y,w,h,0,0,canvas.width,canvas.height);
            var col=document.createElement('div');col.style.cssText='flex:1;min-width:110px';var label=document.createElement('p');label.textContent='Photo '+((j===0?a:b)+1);col.appendChild(label);col.appendChild(canvas);row.appendChild(col);
          }finally{bitmap.close()}
        }
      }
    }catch(_){if(current()){output.replaceChildren();output.textContent='Local landmark preview unavailable. Inspect the original photographs instead.'}}
    finally{if(current())btn.disabled=false}
  };
}
function closeCaseComparison(){
  var d=E('caseCompareDialog');if(!d)return;
  if(d.open)d.close();
  ['caseCompareImageA','caseCompareImageB'].forEach(function(id){var img=E(id);if(img){img.removeAttribute('src');img.alt=''}});
}
function drawCaseComparison(){
  var a=Number(E('caseCompareSelectA').value),b=Number(E('caseCompareSelectB').value),pair=selectedComparison(a,b),note=E('caseCompareEvidence');
  clearComparisonLandmarks();
  ['A','B'].forEach(function(side){var img=E('caseCompareImage'+side),vp=E('caseCompareViewport'+side);img.removeAttribute('src');img.alt='';vp.scrollLeft=0;vp.scrollTop=0;E('caseCompareZoom'+side).value='1';img.style.width='100%';img.style.maxHeight='48vh'});
  if(!pair){note.textContent='Choose two distinct loaded photographs.';return}
  ['A','B'].forEach(function(side){var file=side==='A'?pair.left:pair.right,index=side==='A'?a:b,img=E('caseCompareImage'+side),url=casePreviewUrl(file);if(url){img.alt='Original photo '+(index+1)+': '+file.name;img.src=url}});
  note.textContent=pair.metrics?[comparisonText(pair.metrics.orb,'ORB'),comparisonText(pair.metrics.sift,'SIFT')].filter(Boolean).join(' | ')+'. Visual matches cannot establish physical identity or change grading.':'No validated server matching metrics for this pair. Manual visual comparison only.';
  displayComparisonLandmarks(pair,a,b);
}
function openCaseComparison(){
  if(caseFiles.length<2)return;
  closeCasePhotoViewer();
  var d=E('caseCompareDialog');
  if(!d){
    d=document.createElement('dialog');d.id='caseCompareDialog';d.setAttribute('aria-labelledby','caseCompareTitle');
    d.style.cssText='width:min(96vw,1200px);max-height:94vh;box-sizing:border-box;background:#101510;color:#e1ffdd;border:2px solid #39ff14;border-radius:12px;padding:12px;overflow:auto';
    function pane(side){return '<section style="min-width:0;flex:1 1 240px;padding:6px"><label>Photo <select id="caseCompareSelect'+side+'" aria-label="Select photo '+side+'"></select></label> <label>Zoom <select id="caseCompareZoom'+side+'" aria-label="Zoom photo '+side+'"><option value="1">Fit</option><option value="2">2×</option><option value="3">3×</option></select></label><div id="caseCompareViewport'+side+'" style="overflow:auto;max-height:50vh;margin-top:8px;background:#050505"><img id="caseCompareImage'+side+'" alt="" style="display:block;width:100%;height:auto;max-height:48vh;object-fit:contain"></div></section>'}
    d.innerHTML='<h2 id="caseCompareTitle">Compare original photos</h2><button type="button" id="caseCompareClose">Close</button><p>Local visual inspection only. Choose a board context view and a close-up to inspect markings. Zoom does not recover unreadable detail. Automatic marking recognition is unavailable. '+(protectedRecoveryEnabled()?'Registered landmark crops appear only when validated server evidence is supplied.':'Geometric registration is not available in this build.')+'</p><div style="display:flex;flex-wrap:wrap;gap:8px">'+pane('A')+pane('B')+'</div><p id="caseCompareEvidence" role="status"></p><div id="caseCompareLandmarks" hidden></div><p>Match visible package markings, orientation and component location manually. A matching layout is not proof of the same physical board, chip identity, composition, or value.</p>';
    document.body.appendChild(d);E('caseCompareClose').onclick=closeCaseComparison;
    ['A','B'].forEach(function(side){
      E('caseCompareSelect'+side).onchange=drawCaseComparison;
      E('caseCompareZoom'+side).onchange=function(){var z=Number(this.value);if(![1,2,3].includes(z))return;var img=E('caseCompareImage'+side);img.style.width=(z*100)+'%';img.style.maxWidth='none';img.style.maxHeight=z===1?'48vh':'none';E('caseCompareViewport'+side).scrollLeft=0;E('caseCompareViewport'+side).scrollTop=0};
    });
    d.addEventListener('close',function(){if(!d.open)closeCaseComparison()});
  }
  ['A','B'].forEach(function(side){var sel=E('caseCompareSelect'+side);sel.replaceChildren();caseFiles.forEach(function(file,i){var opt=document.createElement('option');opt.value=String(i);opt.textContent='Photo '+(i+1)+' • '+file.name;sel.appendChild(opt)});sel.value=side==='A'?'0':'1'});
  drawCaseComparison();if(!d.open)d.showModal();
}
function setCaseMaterialBlueprints(p,files){
  clearCaseInspectionEvidence();
  if(!p||!Array.isArray(p.views)||p.views.length!==files.length)return;
  caseComparisonEvidence=comparisonPairs(p,files);
  p.views.forEach(function(v,i){if(v&&v.view_number===i+1){var b=materialBlueprint(v);if(b)caseMaterialBlueprints.set(files[i],b)}});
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
  closeCaseComparison();
  var dialog=E('casePhotoViewer');if(dialog&&dialog.open)dialog.close();
}
function openCasePhoto(index){
  closeCaseComparison();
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
  syncCasePreviewUrls();
  if(!caseFiles.length){b.innerHTML='<span class="muted">Case tray empty. Add 2–6 photos of the same board.</span>';return}
  b.innerHTML='<b>'+caseFiles.length+'/6 photos loaded</b>'+(caseFiles.length>=2?'<div><button type="button" id="caseCompareOpen">Compare two original photos</button></div>':'')+caseFiles.map(function(f,i){var flagged=duplicateViews.indexOf(i+1)>=0,replaceable=correctionAllowed(i);return '<div class="blueprint-item"'+(flagged?' style="border:2px solid #ffd700"':'')+'><button type="button" data-view="'+i+'" aria-label="Inspect photo '+(i+1)+'" style="display:inline-flex;align-items:center;gap:8px;max-width:100%;flex-wrap:wrap">'+(casePreviewUrl(f)?'<img class="staging-file-preview" src="'+safe(casePreviewUrl(f))+'" alt="" style="width:88px;height:66px;object-fit:cover;border:1px solid #39ff14;border-radius:8px">':'')+'<span class="blueprint-number">'+(i+1)+'</span><span class="blueprint-title">'+safe(f.name)+'</span> Inspect</button> '+(replaceable?(flagged?'<b>Replacement requested</b> ':'')+'<label>Replace photo '+(i+1)+' <input type="file" accept="image/*" data-replace="'+i+'"></label>':'')+(correctionEditLocked()||duplicateViews.length?'':' <button type="button" data-rm="'+i+'">Remove</button>')+'</div>'}).join('');
  var compare=E('caseCompareOpen');if(compare)compare.onclick=openCaseComparison;
  Array.prototype.forEach.call(b.querySelectorAll('[data-view]'),function(x){x.onclick=function(){openCasePhoto(Number(x.getAttribute('data-view')))}});
  Array.prototype.forEach.call(b.querySelectorAll('[data-rm]'),function(x){x.onclick=function(){if(correctionEditLocked()||duplicateViews.length)return;closeCasePhotoViewer();clearCaseInspectionEvidence();caseFiles.splice(Number(x.getAttribute('data-rm')),1);clearPendingCase();duplicateViews=[];if(E('sameBoardConfirmation'))E('sameBoardConfirmation').checked=false;tray()}});
  Array.prototype.forEach.call(b.querySelectorAll('[data-replace]'),function(x){x.onchange=function(){
    if(!x.files||!x.files.length)return;
    var index=Number(x.getAttribute('data-replace'));
    if(!replaceCasePhoto(index,x.files[0]))x.value='';
  }});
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
  if(correctionEditLocked()||duplicateViews.length)return;
  var incoming=Array.prototype.slice.call(files||[]),room=6-caseFiles.length;if(!incoming.length)return;
  if(room<=0){E('uploadStatus').textContent='Case tray already has 6 photos.';return}
  var accepted=[],warnings=[],skipped=0;
  incoming.forEach(function(f){
    var error=caseFileError(f);
    if(error){warnings.push(error);return}
    if(accepted.length>=room){skipped++;return}
    accepted.push(f)
  });
  if(accepted.length){closeCasePhotoViewer();clearCaseInspectionEvidence();clearPendingCase();}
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
  if(g.status==='OPERATOR_CONFIRMED_SAME_BOARD')return '<div class="decision-box"><b>Same board confirmed by you.</b> Automatic photo matching was uncertain. Identity confidence is limited to '+safe(g.confidence||60)+'%; review the blueprint and estimates before using them.'+reasons+'</div>';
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
function cardReview(d){
  var s=d.equipment_subtype||{}, g=d.same_board_verification||{};
  return s.inspection_only===true && s.subtype==='Possible expansion card' &&
    g.same_board===true && !g.block_reconciliation &&
    (d.board_type==='General PCB'||d.board_type==='Dense Logic / Controller Board');
}
function threeAnswersHTML(d){
  var t=d.three_answers||{},i=t.identity||{},r=t.recovery||{},e=t.economics||{};
  if(!t.identity&&!t.recovery&&!t.economics&&!d.recovery_economics)return '';
  return '<div class="decision-box"><h3>🧠 SPIKE: THREE DIFFERENT ANSWERS</h3>'+
    '<div class="lab-card"><b>1. IDENTITY - What is it?</b><br>'+(cardReview(d)?'Possible expansion card (low confidence)<br>Inspect the edge connector and mounting bracket.<br>Board family: '+safe(d.board_type):safe(i.answer||d.board_type||'Unresolved'))+(!cardReview(d)&&i.subtype&&i.subtype!=='Possible expansion card'?'<br><b>Subtype:</b> '+safe(i.subtype):'')+(i.confidence!=null?'<br><b>'+(cardReview(d)?'Family confidence':'Confidence')+':</b> '+safe(i.confidence)+'%':'')+'</div>'+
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
  if(caseRunPending||recoveryInFlight)return;
  if(correctionReview==='retake')return;
  if(correctionReview==='multiple'){E('uploadStatus').textContent='Multiple boards detected. Start New Board and select photos of only one physical board.';return}
  if(protectedUncertain&&protectedReceipt){E('uploadStatus').textContent='Recover the previous report before starting another analysis. To deliberately abandon this receipt, choose Start New Board.';return}
  if(duplicateViews.length){E('uploadStatus').textContent='Replace flagged photos before retrying.';return}
  if(caseFiles.length<2){E('uploadStatus').textContent='Add at least 2 photos of the same board before analysis.';return}
  if((pendingCaseId||sameTesterFiles())&&(!E('sameBoardConfirmation')||!E('sameBoardConfirmation').checked)){E('uploadStatus').textContent='A prior confirmation case is linked to these photographs. Confirm only if they show the same physical board, or start a new case.';return}
  if(protectedRecoveryEnabled()&&(!E('caseItemKind')||E('caseItemKind').value==='auto')&&!pendingCaseId&&!sameTesterFiles()&&E('sameBoardConfirmation')&&E('sameBoardConfirmation').checked){
    E('uploadStatus').textContent='A new photo set must be verified first. Uncheck same-board confirmation and submit only when ready to use the normal allowance.';return;
  }
  correctionReview=null;
  hideCaseRecovery();closeCasePhotoViewer();clearCaseInspectionEvidence();
  try{window.dispatchEvent(new CustomEvent('boardSenseCaseReportReset'))}catch(_){}
  var submittedFiles=caseFiles.slice(),retryCaseId=pendingCaseId,outcomeUncertain=false,replyIssue='';caseRunPending=true;
  var btn=E('analyzeCaseBtn');btn.disabled=true;if(E('caseItemKind'))E('caseItemKind').disabled=true;if(E('sameBoardConfirmation'))E('sameBoardConfirmation').disabled=true;E('uploadStatus').textContent='SPIKE is verifying board identity before reconciling '+caseFiles.length+' views...';
  try{
    var fd=new FormData();submittedFiles.forEach(function(f){fd.append('files',f)});
    var itemKind=E('caseItemKind')?E('caseItemKind').value:'auto';
    fd.append('item_kind',itemKind);
    if(E('sameBoardConfirmation')&&E('sameBoardConfirmation').checked){fd.append('operator_same_board_confirmation','true');if(pendingCaseId)fd.append('case_id',pendingCaseId);}
    var sell=num('sellValue'),recovered=num('recoveredValue'),minutes=num('laborMinutes');
    if(sell!=null&&sell>0)addField(fd,'current_sell_whole_value',sell);
    if(recovered!=null&&recovered>0)addField(fd,'full_recovery_value',recovered);
    if(minutes!=null&&minutes>=0)addField(fd,'full_minutes',minutes);
    var options={method:'POST',body:fd};
    if(itemKind==='auto'&&protectedRecoveryEnabled()){
      // Never redeem a tester confirmation against the public allowance.
      // Without a receipt the protected endpoint rejects a lost tester key.
      if(!sameTesterFiles()){
        if(!protectedReceipt)protectedReceipt=newProtectedReceipt(submittedFiles.length);
        options.headers={'x-board-sense-recovery-receipt':protectedReceipt.value};
      }
      options.redirect='error';options.referrerPolicy='no-referrer';options.cache='no-store';
    }
    outcomeUncertain=true;
    var r=await fetch(API+'/analyze-case',options);
    var p;
    try{p=await r.json()}catch(_){p=null}
    if(r.ok)replyIssue='The server responded, but the page could not verify the result.';
    if(protectedRecoveryEnabled()&&p&&Object.prototype.hasOwnProperty.call(p,'correction'))throw new Error('Legacy correction response is not supported by protected recovery.');
    if(r.status===422&&p&&p.status==='duplicate_photos'&&p.allowance_consumed===false){
      if(!Array.isArray(p.replace_views)||!p.replace_views.length||!p.replace_views.every(function(n){return Number.isInteger(n)&&n>=1&&n<=submittedFiles.length}))throw new Error('Invalid duplicate correction response. No report accepted.');
      clearPendingCase();
      duplicateViews=Array.from(new Set(p.replace_views));
      if(duplicateViews.length){
        clearMissionState();
        if(E('sameBoardConfirmation'))E('sameBoardConfirmation').checked=false;
        if(E('predictionBox'))E('predictionBox').textContent='Case paused: duplicate photo correction required. No verified report.';
        if(E('componentBreakdownBox'))E('componentBreakdownBox').textContent='Withheld pending corrected photographs.';
        E('uploadStatus').textContent='Replace photo(s) '+duplicateViews.join(', ')+'. Other photos retained. No allowance deducted.';
        tray();return;
      }
    }
    if(!r.ok){if(r.status>=400&&r.status<500&&![408,425,499].includes(r.status)){outcomeUncertain=false;clearPendingCase()}throw new Error(caseUploadError(r.status,p));}
    duplicateViews=[];tray();
    if(!p||typeof p!=='object')throw new Error('The server returned an unreadable result. No board report was accepted.');
    if(p.status==='error'||p.status==='limit_reached'||p.status==='temporarily_unavailable')throw new Error(caseUploadError(r.status,p));
    if(p.mode==='multi_photo_identity_blocked'){
      replyIssue='The server paused board identification, but the page could not verify the pause details.';
      clearPendingCase(true);clearMissionState();
      var gate=p.combined&&p.combined.same_board_verification;
      if(itemKind==='auto' && !retryCaseId && testerStop(p,gate,submittedFiles)){
        clearPendingCase();
        if(['NON_BOARD_VIEW_REQUIRES_RETAKE','PCB_REVIEW_REQUIRES_RETAKE'].includes(gate.status)){
          correctionReview='retake';
          var numbers=p.views.filter(function(v){return ['component','unknown','pcb_review'].includes((v.object_gate||{}).mode)}).map(function(v){return v.view_number});
          var note='Replace or remove unconfirmed photos'+(numbers.length?' '+numbers.join(', '):'')+'. Use clear full-board views. Confirmation cannot clear this stop.';
          E('uploadStatus').textContent=note;
          if(E('predictionBox'))E('predictionBox').textContent=note;
          if(E('componentBreakdownBox'))E('componentBreakdownBox').textContent='No grade assigned.';
          return;
        }
        var kind=identityBlockKind(gate);
        if(kind==='clarification'){
          testerPauseFiles=submittedFiles;
          correctionReview='clarification';
        }else{
          correctionReview='multiple';
        }
        var message=kind==='clarification'
          ? 'Tester case paused; no completed report is available from this stop. If all photos show one physical board, check the confirmation box and tap Verify & Analyze Board Case to send a new request. Otherwise replace the photos.'
          : 'Tester case stopped. Board identity could not be verified. Choose Start New Board and use photos of one board.';
        E('uploadStatus').textContent=message;
        if(E('predictionBox'))E('predictionBox').textContent=message;
        if(E('componentBreakdownBox'))E('componentBreakdownBox').textContent='Withheld pending verified board identity.';
        return;
      }
      if((protectedRecoveryEnabled()&&p.status!=='success')||p.photo_count!==submittedFiles.length||p.allowance_consumed!==false||!Array.isArray(p.views)||p.views.length!==0||!gate||gate.block_reconciliation!==true)throw new Error('Invalid paused case response. No report accepted.');
      if(protectedRecoveryEnabled() && ['NON_BOARD_VIEW_REQUIRES_RETAKE','PCB_REVIEW_REQUIRES_RETAKE'].includes(gate.status)){
        if(p.case_id!=null&&!validCaseId(p.case_id))throw new Error('Invalid pause identifier.');
        clearPendingCase();
        correctionReview='retake';
        var retakeNote='Replace or remove unclear photos before retrying. Include the full component side in even light. Confirmation alone cannot resolve this. No allowance deducted.';
        E('uploadStatus').textContent=retakeNote;
        if(E('predictionBox'))E('predictionBox').textContent=retakeNote;
        if(E('componentBreakdownBox'))E('componentBreakdownBox').textContent='No grade assigned.';
        return;
      }
      if(identityBlockKind(gate)==='clarification'&&validCaseId(p.case_id)){pendingCaseId=p.case_id;protectedUncertain=false;if(protectedRecoveryEnabled())correctionReview='clarification'}else{protectedReceipt=null;protectedUncertain=false;if(protectedRecoveryEnabled()&&String(gate.status||'').startsWith('MULTIPLE_BOARDS'))correctionReview='multiple'}
      if(E('predictionBox'))E('predictionBox').innerHTML=identityHTML(p.combined);
      if(E('componentBreakdownBox'))E('componentBreakdownBox').textContent='Withheld pending verified board identity.';
      E('uploadStatus').textContent=pendingCaseId?'Case paused. No allowance deducted. Confirm only if every photo shows the same physical board, then analyze again.'+(correctionReview==='clarification'?' Or replace unclear photos; changed photos require a new verification request.':''):correctionReview==='multiple'?'Case stopped. No allowance deducted. Multiple boards detected: choose Start New Board and select photos of only one board.':'Case stopped. No allowance deducted. Start a new case or correct the photos.';
      stagingDiagnostics(p);
      return;
    }
    replyIssue='The server responded, but the page could not verify or display the report.';
    renderCompletedCase(p,itemKind,submittedFiles.length);
    clearPendingCase();
  }catch(e){
    clearPendingCase(outcomeUncertain);
    protectedUncertain=!!(outcomeUncertain&&protectedReceipt);
    if(outcomeUncertain&&validCaseId(retryCaseId))pendingCaseId=retryCaseId;
    try{localStorage.removeItem(HANDOFF_KEY);window.dispatchEvent(new CustomEvent('boardSenseObjectGateBlocked',{detail:{reason:'case_analysis_failed'}}))}catch(_){}
    try{window.dispatchEvent(new CustomEvent('boardSenseCaseReportReset'))}catch(_){}
    if(E('predictionBox'))E('predictionBox').textContent=outcomeUncertain?'No verified combined report received. Use the recovery controls before retrying.':'No verified combined report: '+e.message;
    ['recoveryBox','reasoningBox','lessonBox','blueprintBox','labBox','economicsBox'].forEach(function(id){if(E(id))E(id).textContent='Withheld: this case did not produce a verified combined report.'});
    E('uploadStatus').textContent=outcomeUncertain?(replyIssue?replyIssue+' No verified report received. Photos retained. Check allowance before retrying. Recovery can only retrieve a completed report.':recoveryMessage()):'Case analysis failed: '+e.message;
    if(outcomeUncertain)showCaseRecovery();
  }finally{caseRunPending=false;tray();btn.disabled=false;if(E('caseItemKind'))E('caseItemKind').disabled=false;if(E('sameBoardConfirmation'))E('sameBoardConfirmation').disabled=false}
}
function renderCompletedCase(p,itemKind,submittedCount){
    var confirmedPhotoCount=verifiedPhotoCount(p,submittedCount);
    if(itemKind==='processor'&&(!p.combined||p.combined.status!=='component_inspection'))throw new Error('Processor mode was not confirmed by the server. Reload and retry; no board valuation is shown.');
    reportHeading(p.combined&&p.combined.status==='component_inspection');
    var d=p.combined||{},idg=d.same_board_verification||{},identityBlocked=d.status==='case_identity_failed'||d.status==='case_identity_clarification'||idg.block_reconciliation,objectBlocked=!pcbGate(d).confirmed,blocked=identityBlocked||objectBlocked;
    if(!blocked&&caseFiles.length===submittedCount)setCaseMaterialBlueprints(p,caseFiles);
    try{window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{payload:p,blocked:blocked}}))}catch(_){}
    if(objectBlocked){
      try{localStorage.removeItem(HANDOFF_KEY)}catch(_){}
      clearMissionState();
      reportHeading(d.status==='component_inspection');
      if(E('predictionBox'))E('predictionBox').innerHTML=d.status==='component_inspection'?'<h3>Processor inspection</h3><div class="type-box"><b>'+safe(d.board_type)+'</b><br>Photos inspected: '+safe(confirmedPhotoCount)+'<br>Identity basis: your item selection; see the separate lettering check below.<br>'+safe(d.recommendation)+'</div>'+processorMarkingsHTML(d)+threeAnswersHTML(d):objectGateStopHTML(d,p);
      if(E('economicsBox'))E('economicsBox').innerHTML=d.status==='component_inspection'?'<b>Processor value withheld:</b> Obtain a processor-specific buyer quote and verify its condition. Gold quantity remains unmeasured.':'<b>Economics withheld:</b> SPIKE did not confirm a circuit board.';
      E('uploadStatus').textContent=d.status==='component_inspection'?'Processor inspection complete. Board grades, board prices, and board handoff are disabled.':'Analysis stopped: this item is not confirmed as a circuit board.';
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
      if(E('predictionBox'))E('predictionBox').innerHTML=(identityBlocked?identityHTML(d)+multiBoardReportHTML(d):'<h3>📸 SPIKE MULTI-PHOTO BOARD CASE</h3>'+identityHTML(d)+'<div class="type-box"><div class="type-name">'+(cardReview(d)?'Possible expansion card (low confidence)':safe(d.board_type||'Unknown'))+'</div>'+(cardReview(d)?'Board family: '+safe(d.board_type)+'<br>':'')+'<b>Photos compared:</b> '+safe(confirmedPhotoCount)+'<br><b>Grade:</b> '+safe(d.grade||'N/A')+'<br><b>'+(cardReview(d)?'Family confidence':'Confidence')+':</b> '+safe(d.confidence||0)+'%<br><b>Observed-feature score:</b> '+safe(d.score||0)+'<br><b>Recommendation:</b> '+safe(d.recommendation||'Manual review required.')+'<br><b>Engine:</b> '+safe(d.model||'Board Sense')+'</div>')+threeAnswersHTML(d);
      var mr=d.multi_board_material_report||{};
      E('uploadStatus').textContent=identityBlocked?(identityBlockKind(idg)==='multiple'?(mr.status==='SEPARATE_REPORTS_READY'?'Case split: '+safe(mr.board_count)+' separate board reports ready. No identities or values were combined.':'Case stopped: evidence of separate boards in a frame or across views. Review the flagged photos.'):'Case paused: same-board identity is uncertain. Confirm it above if every photo is the same physical board, then analyze again.'):(idg.status==='OPERATOR_CONFIRMED_SAME_BOARD'?'User-confirmed same board. Analysis complete with limited identity confidence.':'Board identity checked. Three-answer board case complete.');
    }
    if(!blocked)stagingDiagnostics(p);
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
  closeCasePhotoViewer();clearCaseInspectionEvidence();caseFiles=[];duplicateViews=[];correctionReview=null;clearPendingCase();['casePhoto','casePhotos'].forEach(function(id){var i=E(id);if(i)i.value=''});tray();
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
  s.innerHTML='<h2>📷 SPIKE Multi-Photo Board Case</h2><p><b>One physical board, several views.</b> SPIKE verifies case identity first, then gives three separate answers: identity, recovery, and economics.</p><div class="side-box"><b>Fast batch:</b> Select 2–6 saved photos together.<br><input type="file" id="casePhotos" accept="image/*" multiple><button type="button" id="addCasePhotosBtn">＋ Add Selected Photos</button><br><br><b>Single-photo fallback:</b><br><input type="file" id="casePhoto" accept="image/*"><button type="button" id="addCasePhotoBtn">＋ Add One Photo</button><div id="caseTray" style="margin-top:12px"></div></div><p><label><input type="checkbox" id="sameBoardConfirmation"> I confirm every photo shows the same physical board (front, back, or close-up).</label><br><small>Use this when SPIKE is uncertain. It cannot override clear evidence of separate boards; the result is marked user-confirmed.</small></p><div class="scan-actions"><button type="button" id="analyzeCaseBtn">Verify & Analyze Board Case</button><button type="button" id="resetCaseBtn">Start New Board</button></div><p id="uploadStatus" role="status">Ready. Add 2–6 photos of one board.</p><button type="button" id="caseCheckAllowanceBtn" hidden style="display:none">Check current allowance</button> <button type="button" id="caseRecoverReportBtn" hidden style="display:none">Recover completed report</button>';
  var choice=document.createElement('p');choice.innerHTML='<label>Item being inspected <select id="caseItemKind"><option value="auto">Whole board / automatic detection</option><option value="processor">Loose processor / CPU (I identified it)</option></select></label><br><small>Use processor mode for opened or damaged CPU packages. This records your identification and withholds board pricing.</small>';s.insertBefore(choice,E('casePhotos').closest('.side-box'));
  E('caseItemKind').onchange=function(){if(correctionEditLocked()){this.value='auto';return}correctionReview=null;closeCasePhotoViewer();clearCaseInspectionEvidence();clearPendingCase()};
  var printAction=document.createElement('span');
  printAction.innerHTML=' <button type="button" id="casePrintAction" disabled>Print report</button> <small id="casePrintHint">Available when a completed report is open.</small>';
  E('resetCaseBtn').insertAdjacentElement('afterend',printAction);
  E('casePrintAction').onclick=function(){var report=E('boardCaseReport'),button=E('case-print');if(report&&!report.hidden&&button)button.click()};
  window.addEventListener('boardSensePrintableReportReady',function(){E('casePrintAction').disabled=false;E('casePrintHint').textContent='Completed report ready to print.'});
  window.addEventListener('boardSenseCaseReportReset',function(){E('casePrintAction').disabled=true;E('casePrintHint').textContent='Available when a completed report is open.'});
  E('addCasePhotosBtn').onclick=addBatch;E('addCasePhotoBtn').onclick=addSingle;E('analyzeCaseBtn').onclick=run;E('resetCaseBtn').onclick=reset;E('caseCheckAllowanceBtn').onclick=checkCaseAllowance;E('caseRecoverReportBtn').onclick=recoverCaseReport;tray();
  var v=document.querySelector('.version-stamp');if(v)v.textContent='Harbor Rich Dashboard • SPIKE Case Tray v1.2 • Stop Merge / Keep Investigating'
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();

