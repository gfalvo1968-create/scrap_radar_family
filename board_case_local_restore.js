/* Staging-only, browser-local printable report checkpoint. Never sends a request. */
(function(){
'use strict';
if(window.__boardSenseProtectedRecoveryStaging!==true ||
   window.API!=='https://boardsensestaging-staging.up.railway.app')return;
var DB='boardSenseStagingReportV1', STORE='reports', TAB='boardSenseReportTabV1', key=null;
var generation=0, saved=false, button, note;
function openDB(){return new Promise(function(resolve,reject){
  if(!window.indexedDB){reject(Error('Local storage unavailable'));return}
  var r=indexedDB.open(DB,1);
  r.onupgradeneeded=function(){r.result.createObjectStore(STORE)};
  r.onsuccess=function(){resolve(r.result)};r.onerror=function(){reject(r.error)};
})}
async function operation(mode,value){var db=await openDB();return new Promise(function(resolve,reject){
  var tx=db.transaction(STORE,mode==='get'?'readonly':'readwrite');
  var request=mode==='put'?tx.objectStore(STORE).put(value,key):tx.objectStore(STORE)[mode](key);
  var result;request.onsuccess=function(){result=request.result};
  tx.oncomplete=function(){db.close();resolve(result)};
  tx.onerror=function(){db.close();reject(tx.error)};
  tx.onabort=function(){db.close();reject(tx.error||Error('Local storage aborted'))};
})}
function label(message){if(note)note.textContent=message}
function valid(p){return p&&p.status==='success'&&p.mode==='same_board_multi_photo'&&
  Number.isInteger(p.photo_count)&&p.photo_count>=2&&p.photo_count<=6&&
  Array.isArray(p.views)&&p.views.length===p.photo_count&&p.views.every(function(v,i){return v&&v.view_number===i+1})&&
  p.combined&&typeof p.combined==='object'&&
  !['case_identity_failed','case_identity_clarification'].includes(p.combined.status)&&
  !(p.combined.same_board_verification||{}).block_reconciliation}
function update(){if(button)button.disabled=!saved}
async function clear(){generation++;saved=false;update();try{await operation('delete')}catch(_){}label('No saved report in this tab.')}
async function save(p){if(!valid(p))return;var epoch=++generation;
  try{
    // Only report fields. Never retain the tester key, request headers or recovery receipt.
    var record={status:'success',mode:'same_board_multi_photo',photo_count:p.photo_count,views:p.views.map(function(v){return {
      view_number:v.view_number,object_gate:v.object_gate,board_blueprint:v.board_blueprint
    }}),combined:p.combined,savedAt:Date.now()};
    await operation('put',record);
    if(epoch!==generation){await operation('delete');return}
    saved=true;update();label('Completed report saved in this browser tab. Reopen after refresh without another analysis.');
  }catch(_){label('Local report save failed. Print before leaving this page.')} }
async function reopen(){if(!saved||!button)return;button.disabled=true;
  try{var p=await operation('get');if(!valid(p))throw Error('Saved report invalid');
    window.dispatchEvent(new CustomEvent('boardSenseCaseReport',{detail:{payload:p,blocked:false}}));
    var report=document.getElementById('boardCaseReport');if(!report||report.hidden)throw Error('Report renderer unavailable');
    label('Saved report reopened locally. No new analysis or allowance used.');
  }catch(_){saved=false;label('Saved report could not be reopened. No analysis submitted.')}
  update()}
function install(){var original=document.getElementById('casePrintAction');if(!original)return;
  button=document.createElement('button');button.type='button';button.id='caseReopenSavedReport';button.textContent='Reopen saved report';button.disabled=true;
  note=document.createElement('small');note.id='caseSavedReportNote';note.textContent='No saved report in this tab.';
  original.insertAdjacentElement('afterend',button);button.insertAdjacentElement('afterend',note);button.onclick=reopen;
  try{
    key=sessionStorage.getItem(TAB);
    if(!key){key='tab-'+crypto.randomUUID();sessionStorage.setItem(TAB,key)}
    operation('get').then(function(p){saved=valid(p);update();if(saved)label('Saved report available in this tab. Tap Reopen saved report.');}).catch(function(){});
  }catch(_){label('Local report saving is unavailable in this browser.')} }
window.addEventListener('boardSenseCaseReport',function(ev){if(ev.detail&&ev.detail.blocked){clear();return}if(ev.detail&&ev.detail.payload&&!ev.detail.payload.savedAt)save(ev.detail.payload)});
window.addEventListener('boardSenseCaseReportReset',clear);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
