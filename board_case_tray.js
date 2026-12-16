/* SPIKE Case Tray v1.2 - multi-board frames stop merging but can keep separate material reports alive. */
(function(){
var caseFiles=[];
var caseRunPending=false;
var duplicateViews=[];
var pendingCaseId=null;
var caseRecoveryEpoch=0;
var protectedReceipt=null;
var protectedUncertain=false;
var recoveryInFlight=false;
var RECOVERY_STAGING_API='https://boardsensestaging-staging.up.railway.app';
function protectedRecoveryEnabled(){return window.__boardSenseProtectedRecoveryStaging===true&&API===RECOVERY_STAGING_API}
function newProtectedReceipt(count){
  if(!window.crypto||typeof window.crypto.getRandomValues!=='function')throw Error('Secure report recovery is unavailable in this browser. No analysis submitted.');
  var bytes=window.crypto.getRandomValues(new Uint8Array(32));
  return {value:Array.from(bytes,function(x){return x.toString(16).padStart(2,'0')}).join(''),count:count};
}
function recoveryButton(visible){var b=E('caseRecoverReportBtn');if(b){b.hidden=!visible;b.disabled=false;if(b.style)b.style.display=visible?'':'none'}}
function hideCaseRecovery(){caseRecoveryEpoch++;recoveryButton(false);var b=E('caseCheckAllowanceBtn');if(b){b.hidden=true;b.disabled=false;if(b.style)b.style.display='none'}}
function showCaseRecovery(){recoveryButton(!!(protectedReceipt&&protectedUncertain&&protectedRecoveryEnabled()));var b=E('caseCheckAllowanceBtn');if(b){b.hidden=false;b.disabled=false;if(b.style)b.style.display=''}}
function clearPendingCase(keepReceipt){pendingCaseId=null;hideCaseRecovery();if(keepReceipt!==true){protectedReceipt=null;protectedUncertain=false}if(E('sameBoardConfirmation'))E('sameBoardConfirmation').checked=false;}
function recoveryMessage(){return 'Connection or response interrupted. No verified report received. The server may still be processing or may have completed the case. Your photos are retained. '+(protectedReceipt&&protectedUncertain?'Use Recover completed report without resubmitting photos, or check your allowance.':'Check your allowance before retrying.')}
async function recoverCaseReport(){
  var button=E('caseRecoverReportBtn');
  if(caseRunPending||recoveryInFlight||!button||button.hidden||button.disabled||!protectedRecoveryEnabled()||!protectedReceipt||!protectedUncertain)return;
  var epoch=++caseRecoveryEpoch,receipt=protectedReceipt;
  var allowanceButton=E('caseCheckAllowanceBtn');if(allowanceButton)allowanceButton.disabled=false;
  var controller=typeof AbortController==='function'?new AbortController():null;
  var timer=controller?setTimeout(function(){controller.abort()},15000):null;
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
  finally{if(timer!==null)clearTimeout(timer);recoveryInFlight=false;if(epoch===caseRecoveryEpoch)button.disabled=false}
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
function tray(){
  var b=E('caseTray');if(!b)return;
  if(!caseFiles.length){b.innerHTML='<span class="muted">Case tray empty. Add 2–6 photos of the same board.</span>';return}
  b.innerHTML='<b>'+caseFiles.length+'/6 photos loaded</b>'+caseFiles.map(function(f,i){var flagged=duplicateViews.indexOf(i+1)>=0;return '<div class="blueprint-item"'+(flagged?' style="border:2px solid #ffd700"':'')+'><span class="blueprint-number">'+(i+1)+'</span><span class="blueprint-title">'+safe(f.name)+'</span> '+(flagged?'<b>Replacement requested</b> <label>Replace photo '+(i+1)+' <input type="file" accept="image/*" data-replace="'+i+'"></label>':'')+' <button type="button" data-rm="'+i+'">Remove</button></div>'}).join('');
  Array.prototype.forEach.call(b.querySelectorAll('[data-rm]'),function(x){x.onclick=function(){if(caseRunPending)return;caseFiles.splice(Number(x.getAttribute('data-rm')),1);clearPendingCase();duplicateViews=[];if(E('sameBoardConfirmation'))E('sameBoardConfirmation').checked=false;tray()}});
  Array.prototype.forEach.call(b.querySelectorAll('[data-replace]'),function(x){x.onchange=function(){
    if(caseRunPending||!x.files||!x.files.length)return;
    var i=Number(x.getAttribute('data-replace')),f=x.files[0],error=caseFileError(f);
    if(error){E('uploadStatus').textContent=error;x.value='';return}
    if(i<0||i>=caseFiles.length||duplicateViews.indexOf(i+1)<0)return;
    caseFiles[i]=f;clearPendingCase();duplicateViews=duplicateViews.filter(function(n){return n!==i+1});
    if(E('sameBoardConfirmation'))E('sameBoardConfirmation').checked=false;
    E('uploadStatus').textContent='Photo '+(i+1)+' replaced. Other photos retained. '+(duplicateViews.length?'Replace remaining flagged photos.':'Ready to verify again.');
    tray();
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
  if(caseRunPending)return;
  var incoming=Array.prototype.slice.call(files||[]),room=6-caseFiles.length;if(!incoming.length)return;
  if(room<=0){E('uploadStatus').textContent='Case tray already has 6 photos.';return}
  var accepted=[],warnings=[],skipped=0;
  incoming.forEach(function(f){
    var error=caseFileError(f);
    if(error){warnings.push(error);return}
    if(accepted.length>=room){skipped++;return}
    accepted.push(f)
  });
  if(accepted.length)clearPendingCase();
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
  if(caseRunPending||recoveryInFlight)return;
  if(protectedUncertain&&protectedReceipt){E('uploadStatus').textContent='Recover the previous report before starting another analysis. To deliberately abandon this receipt, choose Start New Board.';return}
  if(duplicateViews.length){E('uploadStatus').textContent='Replace flagged photos before retrying.';return}
  if(caseFiles.length<2){E('uploadStatus').textContent='Add at least 2 photos of the same board before analysis.';return}
  if(pendingCaseId&&(!E('sameBoardConfirmation')||!E('sameBoardConfirmation').checked)){E('uploadStatus').textContent='A prior confirmation case is linked to these photographs. Confirm only if they show the same physical board, or start a new case.';return}
  hideCaseRecovery();
  try{window.dispatchEvent(new CustomEvent('boardSenseCaseReportReset'))}catch(_){}
  var submittedFiles=caseFiles.slice(),retryCaseId=pendingCaseId,outcomeUncertain=false;caseRunPending=true;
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
      if(!protectedReceipt)protectedReceipt=newProtectedReceipt(submittedFiles.length);
      options.headers={'x-board-sense-recovery-receipt':protectedReceipt.value};
      options.redirect='error';options.referrerPolicy='no-referrer';options.cache='no-store';
    }
    outcomeUncertain=true;
    var r=await fetch(API+'/analyze-case',options);
    var p;
    try{p=await r.json()}catch(_){p=null}
    if(r.status===422&&p&&p.status==='duplicate_photos'&&p.allowance_consumed===false&&Array.isArray(p.replace_views)){
      clearPendingCase();
      duplicateViews=Array.from(new Set(p.replace_views.filter(function(n){return Number.isInteger(n)&&n>=1&&n<=submittedFiles.length})));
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
      clearPendingCase(true);clearMissionState();
      var gate=p.combined&&p.combined.same_board_verification;
      if(p.photo_count!==submittedFiles.length||p.allowance_consumed!==false||!Array.isArray(p.views)||p.views.length!==0||!gate||gate.block_reconciliation!==true)throw new Error('Invalid paused case response. No report accepted.');
      if(identityBlockKind(gate)==='clarification'&&validCaseId(p.case_id)){pendingCaseId=p.case_id;protectedUncertain=false}else{protectedReceipt=null;protectedUncertain=false}
      if(E('predictionBox'))E('predictionBox').innerHTML=identityHTML(p.combined);
      if(E('componentBreakdownBox'))E('componentBreakdownBox').textContent='Withheld pending verified board identity.';
      E('uploadStatus').textContent=pendingCaseId?'Case paused. No allowance deducted. Confirm only if every photo shows the same physical board, then analyze again.':'Case stopped. No allowance deducted. Start a new case or correct the photos.';
      return;
    }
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
    E('uploadStatus').textContent=outcomeUncertain?recoveryMessage():'Case analysis failed: '+e.message;
    if(outcomeUncertain)showCaseRecovery();
  }finally{caseRunPending=false;btn.disabled=false;if(E('caseItemKind'))E('caseItemKind').disabled=false;if(E('sameBoardConfirmation'))E('sameBoardConfirmation').disabled=false}
}
function renderCompletedCase(p,itemKind,submittedCount){
    var confirmedPhotoCount=verifiedPhotoCount(p,submittedCount);
    if(itemKind==='processor'&&(!p.combined||p.combined.status!=='component_inspection'))throw new Error('Processor mode was not confirmed by the server. Reload and retry; no board valuation is shown.');
    reportHeading(p.combined&&p.combined.status==='component_inspection');
    var d=p.combined||{},idg=d.same_board_verification||{},identityBlocked=d.status==='case_identity_failed'||d.status==='case_identity_clarification'||idg.block_reconciliation,objectBlocked=!pcbGate(d).confirmed,blocked=identityBlocked||objectBlocked;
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
      if(E('predictionBox'))E('predictionBox').innerHTML=(identityBlocked?identityHTML(d)+multiBoardReportHTML(d):'<h3>📸 SPIKE MULTI-PHOTO BOARD CASE</h3>'+identityHTML(d)+'<div class="type-box"><div class="type-name">'+safe(d.board_type||'Unknown')+'</div><b>Photos compared:</b> '+safe(confirmedPhotoCount)+'<br><b>Grade:</b> '+safe(d.grade||'N/A')+'<br><b>Confidence:</b> '+safe(d.confidence||0)+'%<br><b>Observed-feature score:</b> '+safe(d.score||0)+'<br><b>Recommendation:</b> '+safe(d.recommendation||'Manual review required.')+'<br><b>Engine:</b> '+safe(d.model||'Board Sense')+'</div>')+threeAnswersHTML(d);
      var mr=d.multi_board_material_report||{};
      E('uploadStatus').textContent=identityBlocked?(identityBlockKind(idg)==='multiple'?(mr.status==='SEPARATE_REPORTS_READY'?'Case split: '+safe(mr.board_count)+' separate board reports ready. No identities or values were combined.':'Case stopped: evidence of separate boards in a frame or across views. Review the flagged photos.'):'Case paused: same-board identity is uncertain. Confirm it above if every photo is the same physical board, then analyze again.'):(idg.status==='OPERATOR_CONFIRMED_SAME_BOARD'?'User-confirmed same board. Analysis complete with limited identity confidence.':'Board identity checked. Three-answer board case complete.');
    }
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
  caseFiles=[];duplicateViews=[];clearPendingCase();['casePhoto','casePhotos'].forEach(function(id){var i=E(id);if(i)i.value=''});tray();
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
  E('caseItemKind').onchange=clearPendingCase;
  E('addCasePhotosBtn').onclick=addBatch;E('addCasePhotoBtn').onclick=addSingle;E('analyzeCaseBtn').onclick=run;E('resetCaseBtn').onclick=reset;E('caseCheckAllowanceBtn').onclick=checkCaseAllowance;E('caseRecoverReportBtn').onclick=recoverCaseReport;tray();
  var v=document.querySelector('.version-stamp');if(v)v.textContent='Harbor Rich Dashboard • SPIKE Case Tray v1.2 • Stop Merge / Keep Investigating'
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();

