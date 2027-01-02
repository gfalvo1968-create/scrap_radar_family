/* Per-photo inspection notes. Local, manual candidates only; no composition or value inference. */
(function(root){
'use strict';
function point(x,y){return Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=1&&y>=0&&y<=1?{x:x,y:y}:null}
var metals=['Au — Gold','Ag — Silver','Cu — Copper','Pt — Platinum','Pd — Palladium','Ta — Tantalum','Other / unknown'];
if(typeof module==='object'&&module.exports){module.exports={point:point,metals:metals};return}
var files=[],urls=[],marks=[],index=0,zoom=1,panel=null,printBox=null,chosen=metals[0],observation='';
function node(tag,txt){var e=document.createElement(tag);if(txt!=null)e.textContent=txt;return e}
function button(txt,fn){var b=node('button',txt);b.type='button';b.onclick=fn;return b}
function clear(){urls.forEach(function(u){URL.revokeObjectURL(u)});files=[];urls=[];marks=[];index=0;zoom=1;chosen=metals[0];observation='';if(panel)panel.remove();if(printBox)printBox.remove();panel=null;printBox=null}
function marker(m,i){
 var s=node('span',String(i+1)+' '+m.metal.split(' — ')[0]);
 s.style.cssText='position:absolute;left:'+(m.x*100)+'%;top:'+(m.y*100)+'%;transform:translate(-50%,-50%);background:#d6ff00;color:#101400;border:1px solid #111;border-radius:5px;padding:2px 5px;font:bold 12px Arial;white-space:nowrap;pointer-events:none;z-index:1';
 return s;
}
function printSheet(){
 if(!printBox)return;printBox.replaceChildren(node('h3','Manual material inspection notes'));
 printBox.appendChild(node('p','User-marked candidates only. Material composition and recoverable quantity are unverified.'));
 urls.forEach(function(url,i){
  if(!marks[i].length)return;
  var fig=node('figure');fig.style.cssText='margin:12px 0;break-inside:avoid;page-break-inside:avoid';
  fig.appendChild(node('figcaption','Photo '+(i+1)));
  var area=node('div');area.style.cssText='position:relative;max-width:100%;width:480px;margin:6px auto';
  var img=node('img');img.src=url;img.alt='Photo '+(i+1);img.style.cssText='display:block;width:100%;height:auto;max-height:none';
  area.appendChild(img);marks[i].forEach(function(m,j){area.appendChild(marker(m,j))});fig.appendChild(area);
  marks[i].forEach(function(m,j){fig.appendChild(node('p',(j+1)+'. '+m.metal+' — '+(m.note||'Inspection candidate')))});
  printBox.appendChild(fig);
 });
}
function draw(){
 panel.replaceChildren(node('h3','Individual photo inspection'));
 panel.appendChild(node('p','Select a photo, zoom in, then tap the image to mark a material candidate. Marks stay in this open case. Photos cannot confirm composition.'));
 var controls=node('div');controls.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center';
 files.forEach(function(_,i){var b=button('Photo '+(i+1),function(){index=i;zoom=1;draw()});b.setAttribute('aria-pressed',String(i===index));controls.appendChild(b)});
 controls.appendChild(button('− Zoom',function(){zoom=Math.max(1,zoom-1);draw()}));
 controls.appendChild(node('span',zoom+'×'));
 controls.appendChild(button('+ Zoom',function(){zoom=Math.min(4,zoom+1);draw()}));
 panel.appendChild(controls);
 var label=node('label','Material candidate '),select=node('select');metals.forEach(function(m){select.appendChild(node('option',m))});select.value=chosen;select.onchange=function(){chosen=select.value};label.appendChild(select);panel.appendChild(label);
 var note=node('input');note.placeholder='Optional observation';note.maxLength=200;note.value=observation;note.oninput=function(){observation=note.value};note.setAttribute('aria-label','Observation');panel.appendChild(note);
 var scroll=node('div');scroll.setAttribute('data-inspection-scroll','');scroll.style.cssText='overflow:auto;max-height:65vh;border:1px solid #71852a;margin:10px 0';
 var area=node('div');area.style.cssText='position:relative;width:'+(zoom*100)+'%;line-height:0;cursor:crosshair';
 var img=node('img');img.src=urls[index];img.alt='Original Photo '+(index+1);img.style.cssText='display:block;width:100%;height:auto;max-height:none';
 area.appendChild(img);marks[index].forEach(function(m,i){area.appendChild(marker(m,i))});
 area.addEventListener('click',function(e){
  var r=img.getBoundingClientRect();if(!r.width||!r.height)return;
  var p=point((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);if(!p)return;
  marks[index].push({x:p.x,y:p.y,metal:select.value,note:note.value.trim()});var left=scroll.scrollLeft,top=scroll.scrollTop;printSheet();draw();var next=panel.querySelector('[data-inspection-scroll]');if(next){next.scrollLeft=left;next.scrollTop=top}
 });
 scroll.appendChild(area);panel.appendChild(scroll);
 panel.appendChild(button('Mark image center',function(){marks[index].push({x:.5,y:.5,metal:select.value,note:note.value.trim()});printSheet();draw()}));
 var list=node('div');list.appendChild(node('h4','Photo '+(index+1)+' marks'));
 if(!marks[index].length)list.appendChild(node('p','No marks yet.'));
 marks[index].forEach(function(m,i){var row=node('p',(i+1)+'. '+m.metal+(m.note?' — '+m.note:''));row.appendChild(button(' Remove',function(){marks[index].splice(i,1);printSheet();draw()}));list.appendChild(row)});
 panel.appendChild(list);
}
window.addEventListener('boardSenseCaseReportReset',clear);
window.addEventListener('boardSenseCaseReport',function(ev){
 clear();var d=ev.detail||{};if(d.blocked||!Array.isArray(d.localFiles)||!d.localFiles.length)return;
 files=d.localFiles.slice(0,6);urls=files.map(function(f){return URL.createObjectURL(f)});marks=files.map(function(){return []});
 var report=document.getElementById('boardCaseReport');if(!report){clear();return}
 panel=node('section');panel.id='photoInspectionPanel';panel.style.cssText='border:1px solid #bfe82a;border-radius:12px;padding:14px;margin:14px 0;background:#10150c;color:#f2f5e9';
 report.insertAdjacentElement('afterend',panel);
 printBox=node('section');printBox.hidden=true;printBox.setAttribute('data-photo-inspection-print','');report.appendChild(printBox);
 printSheet();draw();
});
})(typeof globalThis!=='undefined'?globalThis:this);
