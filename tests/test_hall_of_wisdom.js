'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.resolve(__dirname,fs.existsSync(path.join(__dirname,'hall_of_wisdom.html'))?'hall_of_wisdom.html':'../hall_of_wisdom.html'),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function element(){return {style:{},children:[],listeners:{},hidden:false,clientWidth:1024,clientHeight:620,width:1,height:1,appendChild(e){this.children.push(e)},append(...es){this.children.push(...es)},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},addEventListener(k,fn){this.listeners[k]=fn},setPointerCapture(){},focus(){},showModal(){this.open=true},close(){this.open=false},classList:{toggle(){},contains(){return false}}}}
let nodes=new Map(),faces=0,ctx={setTransform(){},fillRect(){},beginPath(){},lineTo(x,y){assert(Number.isFinite(x)&&Number.isFinite(y))},moveTo(x,y){assert(Number.isFinite(x)&&Number.isFinite(y))},closePath(){},fill(){faces++},stroke(){}};
const doc={querySelector(k){if(!nodes.has(k))nodes.set(k,element());return nodes.get(k)},createElement:element,addEventListener(){},activeElement:element()};
doc.querySelector('#view').getContext=()=>ctx;
const C={document:doc,window:{addEventListener(){}},devicePixelRatio:1,ResizeObserver:class{observe(){}},console};vm.createContext(C);vm.runInContext(code,C);
const value=()=>nodes.get('#compass').textContent;assert(value().startsWith('000'));assert(faces>250);assert.equal(nodes.get('#cards').children.length,6);
const seen=new Set();for(let i=0;i<8;i++){nodes.get('#plaques').children.forEach((x,j)=>{if(!x.hidden)seen.add(j)});nodes.get('#right').onclick();assert(value().startsWith(String(((i+1)*45)%360).padStart(3,'0')))}
assert.equal(seen.size,6);nodes.get('#left').onclick();assert(value().startsWith('315'));nodes.get('#reset').onclick();assert(value().startsWith('000'));
nodes.get('#cards').children[0].onclick();assert.equal(nodes.get('#story-title').textContent,'Integrity');assert(nodes.get('#story').open);nodes.get('#close').onclick();assert(!nodes.get('#story').open);
const can=nodes.get('#view');can.listeners.pointerdown({button:0,pointerId:1,clientX:500,clientY:350});can.listeners.pointermove({pointerId:1,clientX:400,clientY:350});can.listeners.pointerup();assert(!value().startsWith('000'));
nodes.get('#reset').onclick();can.listeners.keydown({key:'ArrowRight',preventDefault(){}});assert(!value().startsWith('000'));
for(const w of [390,768,1366]){can.clientWidth=w;vm.runInContext('resize()',C);assert(can.width>=w)}
assert(!/\bfetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|<script[^>]+src=/.test(html),'room must remain self contained and read-only');
console.log('Hall of Wisdom: 360 rotation, all 6 plaque visibility, canvas geometry, dialog, mouse/touch pointer, keyboard, resize and no network/persistence passed (simulated DOM).');
