/* Printable Board Sense + Scrap Radar case sheet. A market benchmark is never a yield. */
(function(){
'use strict';
var KEY='scrapRadarYardQuotesV1',GRAMS_PER_LB=453.59237,active=null,market=null;
function E(id){return document.getElementById(id)}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function cash(v){return '$'+Number(v).toFixed(2)}
function number(v){var n=Number(v);return v!==''&&v!=null&&isFinite(n)&&n>=0?n:null}
function gradeId(grade,type){if(!['HIGH','LOW','MEDIUM','MID','VERY HIGH'].includes(String(grade||'').toUpperCase()))return null;if(/motherboard|computer mainboard/i.test(String(type||'')))return null;if(/cell\s*phone|smart\s*phone|\bGSM\b|\bLTE\b/i.test(String(type||'')))return 'cell_phone_boards';var s=String(grade||'').toUpperCase();return s==='HIGH'?'board_high':s==='LOW'?'board_low':s==='MEDIUM'||s==='MID'?'board_mid':null}
function buyerReference(id){return window.ScrapRadarBoardPriceReference&&window.ScrapRadarBoardPriceReference.get(id)}
var CATEGORIES=[['cell_phone_boards','Clean cell phone boards'],['board_high','High grade circuit boards'],['board_mid','Mid grade circuit boards'],['board_low','Low grade circuit boards']];
function quoteFor(id){try{var q=JSON.parse(localStorage.getItem(KEY)||'{}'),n=number(q[id]);return n}catch(_){return null}}
function priceNote(id){var q=quoteFor(id),r=buyerReference(id);if(q!=null)return 'Saved local buyer quote on this device. Confirm it is still current.';if(!r)return 'No board planning price available; enter a buyer quote. Metal spot prices are not board payouts.';return 'U.S. buyer-sample planning estimate dated '+esc(r.date)+(r.stale?' • reference is over 30 days old':'')+'. Sample rates: '+r.samples.map(function(x){return '<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.buyer)+' '+cash(x.price)+'/lb</a>'}).join(' and ')+'. Not a nationwide survey or guaranteed payout.'}
function refreshCategory(){var id=E('case-category').value,q=quoteFor(id),r=buyerReference(id),input=E('case-price');input.value=q!=null?q:r?r.price:'';input.dataset.edited='no';input.dataset.origin=q!=null?'saved local buyer quote':r?'dated U.S. buyer-sample planning estimate':'entered price';E('case-price-label').textContent='Planning price for '+(CATEGORIES.find(function(x){return x[0]===id})||['','selected board'])[1]+' ($/lb)';E('case-price-note').innerHTML=priceNote(id);refreshTotals()}
function sourceBlueprint(p){var d=p.combined||{},b=d.board_blueprint||{};if(b.available&&b.image_url)return b;var views=p.views||[];for(var i=0;i<views.length;i++){b=views[i]&&views[i].board_blueprint||{};if(b.available&&b.image_url)return b}return null}
// Preserve photo positions. A missing or unsafe detector map is not a reason to omit a view.
function blueprintUrl(b){
  if(!b||!b.available||typeof b.image_url!=='string')return null;
  var raw=b.image_url;
  if(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(raw))return raw;
  // Legacy maps are served from this API's Static directory, never an arbitrary URL.
  if(!/^\/(?:Static|blueprints)\/[A-Za-z0-9_./-]+\.(?:jpe?g|png|webp)$/i.test(raw)||raw.includes('..')||raw.includes('//'))return null;
  try{var origin=new URL(API);if(origin.protocol!=='https:'||origin.port||origin.username||origin.password||!['boardsense.scrapradarfamily.com','boardsense-stageing.up.railway.app','boardsensestaging-staging.up.railway.app'].includes(origin.hostname))return null;return new URL(raw,origin.origin).href}catch(_){return null}
}
// An outline failure may carry a server-generated, unmarked reference. It is
// not a blueprint, may never carry a component index, and has no external URL.
function referenceUrl(b){
  if(!b||b.available!==false||b.delivery_mode!=='inline_reference_no_store'||b.marker_count!==0||
    !Array.isArray(b.component_index)||b.component_index.length||!b.board_region_guard||b.board_region_guard.active!==true||
    typeof b.image_url!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(b.image_url))return null;
  var c=b.coordinate_space;
  if(!c||c.kind!=='source_image_pixels'||![c.width,c.height,c.preview_width,c.preview_height].every(function(n){return Number.isSafeInteger(n)&&n>0})||
    Math.max(c.width,c.height)>1600||Math.max(c.preview_width,c.preview_height)>1200||
    Math.abs(c.preview_width/c.width-c.preview_height/c.height)>Math.max(1/c.width,1/c.height))return null;
  return b.image_url;
}
function photoViews(p){
  var views=Array.isArray(p.views)?p.views:[];
  if(views.length)return views.slice(0,6).map(function(v,i){
    var b=v&&v.board_blueprint||{},map=blueprintUrl(b),reference=map?null:referenceUrl(b);
    return {label:'Photo '+(i+1),blueprint:b,url:map||reference,reference:!!reference,items:map&&Array.isArray(b.component_index)?b.component_index:[]};
  });
  var b=sourceBlueprint(p),url=blueprintUrl(b);
  return url?[{label:'Selected board view',blueprint:b,url:url,items:Array.isArray(b.component_index)?b.component_index:[]}]:[];
}
// Candidate locations come from detector-provided contact boxes, not metal color
// guesses made by the browser. Silver-colored solder is not evidence of Ag.
function auCandidates(v){
  var b=v&&v.blueprint||{},c=b.coordinate_space;
  if(!v||!v.url||v.reference||!c||c.kind!=='source_image_pixels'||![c.width,c.height,c.preview_width,c.preview_height].every(function(n){return Number.isSafeInteger(n)&&n>0}))return [];
  // The backend resizes the source proportionally (allow one preview pixel of rounding).
  if(Math.abs(c.preview_width/c.width-c.preview_height/c.height)>Math.max(1/c.width,1/c.height))return [];
  return (v.items||[]).filter(function(r){
    var k=r&&r.box;
    return r&&['Plated contact / keypad pad','Gold finger / edge contact'].includes(r.detector_label)&&
      Number.isSafeInteger(r.number)&&r.number>0&&k&&[k.x,k.y,k.w,k.h].every(Number.isSafeInteger)&&
      k.x>=0&&k.y>=0&&k.w>0&&k.h>0&&k.x+k.w<=c.width&&k.y+k.h<=c.height;
  }).map(function(r){
    var k=r.box;
    return {number:r.number,left:k.x/c.width*100,top:k.y/c.height*100,width:k.w/c.width*100,height:k.h/c.height*100};
  });
}
function auOverlay(v){
  return auCandidates(v).map(function(r){
    var pos='left:'+r.left.toFixed(4)+'%;top:'+r.top.toFixed(4)+'%;width:'+r.width.toFixed(4)+'%;height:'+r.height.toFixed(4)+'%';
    return '<span class="case-au-box" style="'+pos+'"><span class="case-au-label">Au? '+r.number+'</span></span>';
  }).join('');
}
function syncAuOverlay(image,overlay,v){
  if(!overlay)return;
  var c=v&&v.blueprint&&v.blueprint.coordinate_space;
  // Do not place a marker on an image different from the expected preview dimensions.
  overlay.hidden=!(c&&auCandidates(v).length&&image.complete&&image.naturalWidth===c.preview_width&&image.naturalHeight===c.preview_height);
}
// Read-only detector evidence. Never infer composition from a free-text label,
 // finish, color, grade, market price, or a withheld/untrusted photo.
function materialEvidence(p){
  var rows=[['Gold',['Plated contact / keypad pad','Gold finger / edge contact']],['Silver',[]],['Copper',['Copper-wound magnetic candidate']],['Platinum',[]],['Palladium',[]],['Tantalum',[]],['Iridium',[]]];
  var views=Array.isArray(p.views)?p.views:[];
  return rows.map(function(row){
    var hits=[];
    views.slice(0,6).forEach(function(v,i){
      var b=v&&v.board_blueprint,c=b&&b.coordinate_space,g=v&&v.object_gate;
      if(!v||v.view_number!==i+1||!g||g.mode!=='board'||!b||b.available!==true||
        !b.frame_identity_gate||b.frame_identity_gate.block_analysis!==false||
        !c||c.kind!=='source_image_pixels'||![c.width,c.height,c.preview_width,c.preview_height].every(function(n){return Number.isSafeInteger(n)&&n>0&&n<=32768})||
        c.preview_width>1200||c.preview_height>1200||Math.abs(c.preview_width/c.width-c.preview_height/c.height)>Math.max(1/c.width,1/c.height)||
        typeof b.image_url!=='string'||b.image_url.length>6000000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(b.image_url)||
        !Array.isArray(b.component_index)||b.component_index.length>250)return;
      b.component_index.forEach(function(r){
        var k=r&&r.box;
        if(!r||row[1].indexOf(r.detector_label)<0||!Number.isSafeInteger(r.number)||r.number<=0||
          b.component_index.filter(function(x){return x&&x.number===r.number}).length!==1||
          !k||![k.x,k.y,k.w,k.h].every(Number.isSafeInteger)||k.x<0||k.y<0||k.w<=0||k.h<=0||k.x+k.w>c.width||k.y+k.h>c.height)return;
        hits.push({photo:i+1,marker:r.number,label:r.detector_label});
      });
    });
    return {metal:row[0],hits:hits};
  });
}
function materialEvidenceHTML(p){
  return '<details class="case-inspection-only"><summary>Material inspection evidence</summary><p class="case-note">Read-only detector metadata from eligible photo maps; not verified composition. Observations across photos may describe the same part.</p><div class="case-grid">'+materialEvidence(p).map(function(m){
    return '<div class="case-card"><b>'+esc(m.metal)+'</b><br>'+(m.hits.length?m.hits.map(function(h){return 'Photo '+h.photo+' / marker '+h.marker+' • '+esc(h.label)+' (candidate only)'}).join('<br>'):'No supported material candidate supplied; presence unknown.')+'<br><span class="case-note">Recoverable grams: unmeasured. Composition not verified.</span></div>';
  }).join('')+'</div></details>';
}
function photoCard(v,i){
  var contactInspection=v.items.some(function(r){return r&&r.inspection_only===true&&r.detector_label==='Edge contact row candidate'});
  var unavailable='<p class="case-note case-map-unavailable"'+(v.url?' hidden':'')+'>'+esc(v.url?'Preview image could not be loaded.':v.blueprint.message||'No safe detector-supported blueprint for this photo.')+'</p>';
  return '<div class="case-card case-map-card"><b>'+esc(v.label)+(v.reference?' • Blueprint unavailable — unmarked reference':v.url?' • '+v.items.length+' numbered regions':' • Blueprint unavailable')+'</b><br>'+
    (v.url?'<button type="button" class="case-photo-button" data-view="'+i+'" aria-label="Enlarge '+esc(v.label)+'"><span class="case-map-wrap"><img class="case-photo" src="'+esc(v.url)+'" alt="'+esc(v.label)+(v.reference?' unmarked reference':' with numbered detected regions')+'"><span class="case-metal-overlay" aria-hidden="true" hidden>'+auOverlay(v)+'</span></span><span class="case-enlarge">Click to enlarge</span></button><p class="case-note case-metal-note">'+(v.reference?esc(v.blueprint.message||'PCB outline not verified.')+' No Au or Ag locations marked.':(auCandidates(v).length?'Au? '+auCandidates(v).length+' detector-supported contact candidate(s); composition unverified. Ag: not established by this photo.':(contactInspection?'Contact row marked for inspection. Plating and metal content are unverified.':'Au: no supported contact location to mark. Ag: not established by this photo.')))+'</p>':'')+unavailable+'</div>';
}
function closePhotoDialog(){var dialog=E('case-photo-dialog');if(dialog&&dialog.open)dialog.close()}
function wirePhotoMaps(box,views){
  var dialog=box.querySelector('#case-photo-dialog');
  if(!dialog)return;
  var image=dialog.querySelector('img'),title=dialog.querySelector('h3'),dialogOverlay=dialog.querySelector('.case-metal-overlay'),activeView=null;
  image.addEventListener('load',function(){syncAuOverlay(image,dialogOverlay,activeView)});
  image.addEventListener('error',function(){if(dialogOverlay)dialogOverlay.hidden=true});
  box.querySelectorAll('.case-photo-button').forEach(function(btn){
    var thumb=btn.querySelector('img'),missing=btn.parentNode.querySelector('.case-map-unavailable'),overlay=btn.querySelector('.case-metal-overlay'),view=views[Number(btn.dataset.view)];
    thumb.addEventListener('load',function(){syncAuOverlay(thumb,overlay,view)});syncAuOverlay(thumb,overlay,view);
    thumb.addEventListener('error',function(){btn.hidden=true;missing.hidden=false;if(overlay)overlay.hidden=true});
    if(thumb.complete&&!thumb.naturalWidth){btn.hidden=true;missing.hidden=false}
    btn.addEventListener('click',function(){
      var v=views[Number(btn.dataset.view)];if(!v||!v.url||btn.hidden)return;
      activeView=v;title.textContent=v.label+(v.reference?' • Unmarked reference (blueprint unavailable)':' • Numbered detector map');if(dialogOverlay){dialogOverlay.hidden=true;dialogOverlay.innerHTML=auOverlay(v)}image.src=v.url;image.alt=v.label+(v.reference?' enlarged unmarked reference':' enlarged detector map');syncAuOverlay(image,dialogOverlay,v);
      if(typeof dialog.showModal==='function'&&!dialog.open)dialog.showModal();
    });
  });
  dialog.querySelector('button').onclick=function(){if(dialog.open)dialog.close()};
  dialog.addEventListener('close',function(){activeView=null;if(dialogOverlay){dialogOverlay.hidden=true;dialogOverlay.innerHTML=''}image.removeAttribute('src');image.alt=''});
}
function style(){if(E('boardCaseReportStyle'))return;var s=document.createElement('style');s.id='boardCaseReportStyle';s.textContent=`
#boardCaseReport{background:#080b07;color:#f2f5e9;border:2px solid #bfe82a;border-radius:18px;padding:18px;margin:18px 0;box-shadow:0 0 22px #bbf52325}
#boardCaseReport *{box-sizing:border-box}#boardCaseReport h2{color:#d6ff00;margin:0 0 6px}#boardCaseReport h3{color:#d6ff00;margin:12px 0 8px}
#boardCaseReport .case-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid #637319;padding-bottom:12px}
#boardCaseReport .case-kicker{color:#d6ff00;font-size:.82rem;letter-spacing:.14em;font-weight:bold}#boardCaseReport .case-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin:14px 0}
#boardCaseReport .case-card{background:#10150c;border:1px solid #687b27;border-radius:11px;padding:12px;line-height:1.5}#boardCaseReport .case-card b{color:#e4ff72}
#boardCaseReport .case-map-wrap{display:inline-block;position:relative;max-width:100%;vertical-align:top;line-height:0;overflow:hidden;outline:1px solid #bfe82a;border-radius:9px}
#boardCaseReport .case-photo{display:block;width:auto;max-width:100%;height:auto;max-height:850px;object-fit:contain;background:#000}
#boardCaseReport .case-metal-overlay{position:absolute;inset:0;pointer-events:none;line-height:1}#boardCaseReport .case-metal-overlay[hidden]{display:none}
#boardCaseReport .case-au-box{position:absolute;border:2px dashed #ffd700;box-sizing:border-box;min-width:1px;min-height:1px}#boardCaseReport .case-au-label{position:absolute;top:0;left:0;white-space:nowrap;background:#171400;color:#ffdc00;padding:2px 4px;border-radius:3px;font:bold 12px sans-serif;text-shadow:none;line-height:1.15}
#boardCaseReport .case-photo-button{width:100%;padding:4px;background:transparent;text-align:center;display:block}#boardCaseReport .case-photo-button[hidden],#boardCaseReport .case-map-unavailable[hidden]{display:none}#boardCaseReport .case-enlarge{display:block;font-size:.85rem;padding:4px}
#case-photo-dialog{max-width:96vw;max-height:96vh;width:min(1000px,96vw);box-sizing:border-box;color:#f2f5e9;background:#10150c;border:1px solid #bfe82a;border-radius:12px;padding:12px;overflow:auto}#case-photo-dialog::backdrop{background:#000c}#case-photo-dialog .case-dialog-head{display:flex;gap:12px;justify-content:space-between;align-items:center}#case-photo-dialog img{width:auto;max-width:100%;height:auto;max-height:80vh;object-fit:contain;display:block}
#boardCaseReport .case-index{display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:8px}#boardCaseReport .case-index-item{background:#141914;border:1px solid #475525;border-radius:9px;padding:9px}
#boardCaseReport .case-number{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:#d6ff00;color:#090909;width:26px;height:26px;margin-right:7px;font-weight:bold}
#boardCaseReport .case-note{color:#c2c8b4;font-size:.89rem}#boardCaseReport label{display:block;color:#d6ff00;font-weight:600}#boardCaseReport input,#boardCaseReport select{width:100%;padding:9px;margin:5px 0;color:white;background:#0b0f0b;border:1px solid #829a36;border-radius:7px;font-size:1rem}
#boardCaseReport button{padding:9px 12px;border:1px solid #d6ff00;background:#141a10;color:#d6ff00;border-radius:8px;cursor:pointer}#boardCaseReport .case-total{font-size:1.35rem;color:#e7ff98;font-weight:bold}
/* Screen-only: keep long unbroken status identifiers inside their report cards.
   Leave the independently verified print pagination and image dimensions alone. */
@media screen{
#boardCaseReport .case-inspection-only{margin:16px 0;color:#f2f5e9}#boardCaseReport .case-inspection-only summary{cursor:pointer;color:#d6ff00;font-weight:bold}
#boardCaseReport .case-card,#boardCaseReport .case-index-item{min-width:0;max-width:100%;overflow-wrap:anywhere;word-wrap:break-word}
}
@media print{
#boardCaseReport .case-inspection-only{display:none!important}
@page{margin:.4in}
html,body{background:#fff!important;color:#111!important;margin:0!important}
body *{visibility:hidden!important}#boardCaseReport,#boardCaseReport *{visibility:visible!important}
body:has(#boardCaseReport:not([hidden]))> :not(#dashboard):not(#boardCaseReport),#dashboard:has(#boardCaseReport:not([hidden]))> :not(#boardCaseReport){display:none!important}
#dashboard:has(#boardCaseReport:not([hidden])){display:block!important;background:#fff!important;height:auto!important;overflow:visible!important}
#boardCaseReport{position:static;width:auto;margin:0;padding:0;color:#111;background:white;border:0;border-radius:0;box-shadow:none;overflow:visible}
#boardCaseReport .case-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:9px 0}
/* Print-only: WebKit may fragment grid items even with break-inside:avoid.
   Keep photo cards in block flow, use a paper-orientation-independent size, and
   bound the rendered image so its heading and note can travel with it. */
#boardCaseReport,#boardCaseReport .case-head>div,#boardCaseReport .case-card,#boardCaseReport .case-index-item{min-width:0;max-width:100%;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;white-space:normal}
#boardCaseReport .case-map-title,#boardCaseReport .case-value-title,#boardCaseReport .case-recovery-title,#boardCaseReport .case-market-title{break-before:page;page-break-before:always}
/* Separate the worksheet, recovery options and market sections in print so
   WebKit cannot leave a heading or a recovery card border on another page. */
#boardCaseReport .case-recovery-grid{display:block;margin:9px 0}
#boardCaseReport .case-recovery-grid>.case-card{display:block;width:100%;margin:0 0 9px;break-inside:avoid;page-break-inside:avoid;-webkit-column-break-inside:avoid}
#boardCaseReport .case-map-grid{display:block;margin:9px 0}
#boardCaseReport .case-map-card{display:block;width:100%;margin:0 0 9px;overflow:visible;break-inside:avoid;page-break-inside:avoid;-webkit-column-break-inside:avoid}
#boardCaseReport .case-map-card:nth-child(2n+3){break-before:page;page-break-before:always}
#boardCaseReport .case-map-card>b{display:block;break-after:avoid-page;page-break-after:avoid;margin-bottom:5px}
#boardCaseReport .case-map-card>b+br{display:none}
#boardCaseReport .case-map-card .case-photo-button:not([hidden]),#boardCaseReport .case-map-card .case-map-wrap{break-inside:avoid;page-break-inside:avoid;max-width:100%}
#boardCaseReport .case-map-card .case-metal-note{break-before:avoid-page;page-break-before:avoid;margin:5px 0 0}

#boardCaseReport .case-index{display:block;margin:9px 0;font-size:0}
#boardCaseReport .case-index-item{display:inline-block;vertical-align:top;width:calc(50% - 5px);margin:0 5px 5px 0;font-size:1rem;break-inside:avoid;page-break-inside:avoid;-webkit-column-break-inside:avoid}
#boardCaseReport #case-market .case-grid{display:block}
#boardCaseReport #case-market .case-card{display:inline-block;vertical-align:top;width:calc(50% - 5px);margin:0 5px 5px 0;break-inside:avoid;page-break-inside:avoid}
#boardCaseReport .case-card,#boardCaseReport .case-index-item{background:white;color:#111;border-color:#777;break-inside:avoid;page-break-inside:avoid;padding:9px}
#boardCaseReport .case-head{break-inside:avoid;page-break-inside:avoid}
#boardCaseReport h2,#boardCaseReport h3,#boardCaseReport b,#boardCaseReport label,#boardCaseReport .case-kicker{color:#111!important}
#boardCaseReport h3{break-after:avoid-page;page-break-after:avoid}
#boardCaseReport h3+.case-note{break-before:avoid-page;page-break-before:avoid;break-inside:avoid}
#boardCaseReport button{display:none}#boardCaseReport .case-photo-button:not([hidden]){display:block;border:0;padding:0;background:transparent}#boardCaseReport .case-enlarge,#case-photo-dialog{display:none!important}
#boardCaseReport .case-photo{max-height:1.65in;max-width:100%;width:auto;height:auto;object-fit:contain}#boardCaseReport .case-map-wrap{outline-color:#777}
#boardCaseReport .case-note{color:#333}#boardCaseReport .case-total{color:#111!important}
#boardCaseReport input,#boardCaseReport select{color:#111!important;background:#fff!important;border:1px solid #777}#boardCaseReport input::placeholder{color:#555!important;opacity:1}
#boardCaseReport .case-number{background:#fff;color:#111;border:1px solid #777}
}

`;document.head.appendChild(s)}
function ensure(){var box=E('boardCaseReport');if(box)return box;var anchor=E('blueprintBox');if(!anchor)return null;style();box=document.createElement('section');box.id='boardCaseReport';box.setAttribute('aria-live','polite');anchor.closest('section').insertAdjacentElement('afterend',box);box.hidden=true;return box}
function printCase(){
  var report=E('boardCaseReport'),parentWindow=window.parent;
  if(!report||report.hidden)return;
  if(parentWindow===window){window.print();return}
  try{
    var doc=parentWindow.document,copy=doc.importNode(report,true),sheet=doc.createElement('style');
    copy.querySelectorAll('input,select').forEach(function(field){var original=report.querySelector('#'+field.id);if(!original)return;if(field.tagName==='SELECT')Array.from(field.options).forEach(function(option,i){option.selected=i===original.selectedIndex});else field.setAttribute('value',original.value)});
    sheet.textContent=E('boardCaseReportStyle').textContent+'@media print{html,body{height:auto!important;overflow:visible!important}body>#boardCaseReport{display:block!important}body>iframe{display:none!important}}';
    copy.id='boardCaseReport';copy.hidden=false;doc.head.appendChild(sheet);doc.body.appendChild(copy);
    var cleanup=function(){copy.remove();sheet.remove();parentWindow.removeEventListener('afterprint',cleanup)};
    parentWindow.addEventListener('afterprint',cleanup);
    parentWindow.print();
  }catch(_){window.print()}
}
function marketHTML(d){var m=market||{},metals=m.metals||{},rows=[['gold','Gold'],['silver','Silver'],['platinum','Platinum'],['palladium','Palladium'],['iridium','Iridium']];return '<div class="case-grid">'+rows.map(function(row){var x=metals[row[0]]||{},ok=x.available&&number(x.price)>0;return '<div class="case-card"><b>'+row[1]+'</b><br>'+(ok?cash(x.price)+' / '+esc(x.unit||'unit'):'Market price unavailable')+'<br><span class="case-note">'+(ok?'Price date: '+esc(x.source_price_date||'unverified')+(x.stale?' • stale':''):'')+' • Recoverable quantity unmeasured</span></div>'}).join('')+'</div><p class="case-note">Scrap Radar market references are metal prices, not the amount in this board or a refiner payout. A yield or assay is required for metal-specific recovery dollars.</p>'}
function refreshTotals(){if(!active)return;var weight=number(E('case-weight').value),price=number(E('case-price').value),out=E('case-value');if(!out)return;var gross=weight!=null&&weight>0&&price!=null?weight/GRAMS_PER_LB*price:null;var total=gross!=null&&isFinite(gross)?cash(gross):gross!=null?'Estimate out of range':price!=null?'Enter board weight to calculate':'Enter a board-grade price';out.textContent=total;var sell=E('case-sell-whole-value');if(sell)sell.textContent=gross!=null&&isFinite(gross)?'Estimated gross sale: '+total+' (not guaranteed)':total;var basis=E('case-basis');if(basis)basis.textContent=weight!=null&&weight>0&&price!=null?weight+' g ÷ '+GRAMS_PER_LB+' g/lb × '+cash(price)+'/lb • '+(E('case-price').dataset.edited==='yes'?'entered price':E('case-price').dataset.origin||'entered price'):price!=null?cash(price)+'/lb • '+(E('case-price').dataset.origin||'planning estimate')+'. Add the scale weight for this board.':'No whole-board estimate until a board-grade price is available.';try{window.dispatchEvent(new CustomEvent('boardSensePlanningUpdated',{detail:{weightGrams:weight!=null&&weight>0?weight:null,gradeId:gradeId((active.combined||{}).grade,(active.combined||{}).board_type),buyerCategoryId:E('case-category').dataset.edited==='yes'?E('case-category').value:null}}))}catch(_){}}
async function loadMarket(){try{var r=await fetch(API+'/market-intelligence',{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);market=await r.json()}catch(_){market={status:'unavailable',metals:{}}}if(active&&E('case-market'))E('case-market').innerHTML=marketHTML(active.combined||{})}
function populationReviewHTML(d){
  var r=(d.recovery_evidence_guard||{}).population_review;
  if(!r||r.mode!=='inspection_only')return '';
  function metric(v){return typeof v==='number'&&isFinite(v)&&v>=0?esc(v):'Unavailable'}
  function pct(v){return typeof v==='number'&&isFinite(v)&&v>=0&&v<=1?esc((v*100).toFixed(2))+'%':'Unavailable'}
  return '<h3>Package evidence for human review</h3><div class="case-card case-population-review"><b>Inspection only</b><br>'+
    'Supported package candidates: '+metric(r.supported_package_candidates)+'<br>'+
    'Geometry candidates: '+metric(r.geometry_candidates)+'<br>'+
    'Outside board: '+metric(r.outside_board)+' • Body rejected: '+metric(r.body_rejected)+' • Pin rejected: '+metric(r.pin_rejected)+' • Face rejected: '+metric(r.face_rejected)+'<br>'+
    'Image box coverage: '+pct(r.image_relative_box_coverage)+'<br>'+
    'Estimated board-relative box coverage: '+pct(r.estimated_board_relative_box_coverage)+'<br>'+
    '<span class="case-note">Approximate evidence from the selected view. Inspect markings, condition and buyer criteria before assigning a grade. Metal content and payout remain unverified. This summary does not change the grade or Pay Dirt decision.</span></div>';
}
function cardReview(d){
  var s=d.equipment_subtype||{}, g=d.same_board_verification||{};
  return s.inspection_only===true && s.subtype==='Possible expansion card' &&
    g.same_board===true && !g.block_reconciliation &&
    (d.board_type==='General PCB'||d.board_type==='Dense Logic / Controller Board');
}
function render(p){var box=ensure();if(!box)return;closePhotoDialog();active=p;var d=p.combined||{},views=photoViews(p),items=views.reduce(function(all,v){return all.concat(v.items)},[]),subtype=((d.three_answers||{}).identity||{}).subtype||((d.equipment_subtype||{}).subtype)||'',boardId=gradeId(d.grade,(d.board_type||'')+' '+subtype),quote=boardId&&quoteFor(boardId),reference=buyerReference(boardId),price=quote!=null?quote:reference?reference.price:null,econ=d.recovery_economics||{},paths=econ.paths||{},pathRows=Array.isArray(paths)?paths:Object.keys(paths).map(function(k){return paths[k]});var title=d.board_type||'Board identity under review';
var image=views.length?views.map(photoCard).join(''):'<div class="case-card">No safe numbered blueprint available for these photos.</div>';
box.hidden=false;box.innerHTML='<div class="case-head"><div><div class="case-kicker">SCRAP RADAR FAMILY • BOARD SENSE CASE</div><h2>'+(cardReview(d)?'Possible expansion card (low confidence)':esc(title))+'</h2><span>Grade '+esc(d.grade||'unresolved')+(cardReview(d)?' • Family confidence ':' • Identity ')+esc(d.confidence==null?'unavailable':d.confidence+'%')+' • Observed-feature score '+esc(d.score==null?'unavailable':d.score)+'</span></div><button type="button" id="case-print">Print / Save PDF</button></div><p class="case-note"><b>Keep this report:</b> Save a PDF for your records. On this staging page, a completed report can also be reopened in the same browser tab after refresh when local storage is available.</p>'+
'<div class="case-grid"><div class="case-card"><b>Board identity</b><br>'+(cardReview(d)?'Possible expansion card (low confidence)<br>Inspect the edge connector and mounting bracket.<br>Board family: ':'')+esc(title)+'<br>Same-board check: '+esc((d.same_board_verification||{}).status||'not supplied')+'<br>Condition: '+esc((d.condition_and_harvest||{}).condition||'not assessed')+'<br><b>Pay Dirt inspection eligible:</b> '+(d.pay_dirt_ready===true?'YES':d.pay_dirt_ready===false?'NO':'NOT PROVEN')+'</div><div class="case-card"><b>What the photo shows</b><br>'+items.length+' numbered detector regions across the shown views<br>'+esc(Array.from(new Set(d.recovery_signals||[])).slice(0,5).join(' • ')||'No recovery signals supplied')+'</div><div class="case-card"><b>Suggested buyer category</b><br>'+esc(boardId||(/motherboard|computer mainboard/i.test(title)?'Motherboard buyer quote needed':'Choose a category below'))+'<br>Confirm or correct it in the value worksheet.</div></div>'+
populationReviewHTML(d)+
'<h3 class="case-map-title">Numbered board map</h3><p class="case-note">Each photo is a view of the same board. Markers are local to their photo; repeated parts are not counted twice for value. Au? labels locate detector-supported contact candidates only; they do not establish gold plating, silver (Ag), or measured metal content. A withheld map may show an unmarked reference photo for inspection; it is not a verified blueprint.</p><div class="case-grid case-map-grid">'+image+'</div><div class="case-index">'+views.map(function(v){return v.items.map(function(x){return '<div class="case-index-item"><span class="case-number">'+esc(x.number)+'</span><b>'+esc(v.label)+': '+esc(x.label)+'</b><br><span class="case-note">'+(x.inspection_only===true?'Inspection cue • ':x.confidence!=null?'Detector '+esc(x.confidence)+'% • ':'')+esc(x.context_guard||x.geometry_guard||'Visible component candidate; composition not assayed.')+'</span></div>'}).join('')}).join('')+'</div>'+
materialEvidenceHTML(p)+
'<h3 class="case-value-title">Whole-board value worksheet</h3><p class="case-note"><b>Estimated value — not an exact price.</b> Buyer payout depends on grade, weight, condition, location and the quote available at sale.</p><div class="case-grid"><div class="case-card"><label>Buyer board category<select id="case-category"><option value="">Choose buyer category</option>'+CATEGORIES.map(function(x){return '<option value="'+esc(x[0])+'"'+(x[0]===boardId?' selected':'')+'>'+esc(x[1])+'</option>'}).join('')+'</select></label><span class="case-note">Original make and model are optional. Choose the buyer category using the board and any known origin; buyer acceptance remains unconfirmed. SPIKE’s visual recovery grade is separate from this sale category.</span><label>Board weight (grams)<input id="case-weight" type="number" min="0" step="any" inputmode="decimal" placeholder="Enter scale weight"></label><span class="case-note">Weight may be added after the photo scan.</span></div><div class="case-card"><label><span id="case-price-label">Buyer price for '+esc(boardId||'selected board')+' ($/lb)</span><input id="case-price" type="number" min="0" step="any" inputmode="decimal" placeholder="Enter a price" value="'+(price==null?'':price)+'"></label><span class="case-note" id="case-price-note">'+priceNote(boardId)+'</span></div><div class="case-card"><b>Estimated gross sale whole — not an exact price</b><br><span class="case-total" id="case-value"></span><br><span class="case-note" id="case-basis"></span></div></div>'+
'<h3 class="case-recovery-title">Selective and deeper recovery</h3><div class="case-grid case-recovery-grid">'+(['SELL WHOLE','SELECTIVE HARVEST','DEEPER RECOVERY'].map(function(name){var x=pathRows.find(function(row){return row&&String(row.path||'').toUpperCase()===name});return '<div class="case-card"><b>'+name+' • ESTIMATED VALUE</b><br>'+(name==='SELL WHOLE'?'<span id="case-sell-whole-value"></span>'+(x&&x.status!=='needs_value'&&x.net_value!=null?'<br><span class="case-note">Separate entered-value comparison: '+cash(x.net_value)+'</span>':''):x&&x.status!=='needs_value'&&x.net_value!=null?'Entered-value comparison: '+cash(x.net_value):'No measured yield / buyer offer entered')+'<br><span class="case-note">'+(name==='SELL WHOLE'?'Board weight × board-grade buyer price.':name==='SELECTIVE HARVEST'?'Parts payout + remaining board payout − costs.':'Recovered payout + residual payout − costs; assay and refiner terms matter.')+'</span></div>'}).join(''))+'</div>'+
'<h3 class="case-market-title">Scrap Radar metal market context</h3><div id="case-market">Loading market data…</div><p class="case-note">This is a working board report. Detector markers identify areas to inspect. Quotes and measured weights support dollar totals; the recovery score is not a dollar amount. Save a PDF for a durable copy. This staging browser may keep a local report for reopening in the same tab; local storage can be cleared.</p>';
box.insertAdjacentHTML('beforeend','<dialog id="case-photo-dialog" aria-labelledby="case-photo-dialog-title"><div class="case-dialog-head"><h3 id="case-photo-dialog-title">Numbered detector map</h3><button type="button" aria-label="Close enlarged photo">Close</button></div><span class="case-map-wrap"><img alt=""><span class="case-metal-overlay" aria-hidden="true" hidden></span></span></dialog>');wirePhotoMaps(box,views);
var input=E('case-price');input.dataset.origin=quote!=null?'saved local buyer quote':reference?'dated U.S. buyer-sample planning estimate':'entered price';E('case-category').addEventListener('change',function(){this.dataset.edited='yes';refreshCategory()});['case-weight','case-price'].forEach(function(id){E(id).addEventListener('input',function(){if(id==='case-price')this.dataset.edited='yes';refreshTotals()})});E('case-print').onclick=printCase;window.dispatchEvent(new CustomEvent('boardSensePrintableReportReady'));refreshTotals();loadMarket()}
window.addEventListener('boardSenseCaseReport',function(ev){if(ev.detail&&ev.detail.blocked){closePhotoDialog();active=null;var b=E('boardCaseReport');if(b)b.hidden=true;return}if(ev.detail&&ev.detail.payload)render(ev.detail.payload)});
window.addEventListener('boardSenseCaseReportReset',function(){closePhotoDialog();active=null;var b=E('boardCaseReport');if(b)b.hidden=true});
})();



