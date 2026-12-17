// Offline real-render regression: no live API calls, no browser receipt, no detector changes.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements={};
function E(id){return elements[id]??={value:'',dataset:{},innerHTML:'',textContent:'',hidden:false,addEventListener(){},querySelector(){return null},insertAdjacentHTML(){}}}
let prints=0,fetches=0;
const context={API:'https://boardsensestaging-staging.up.railway.app',URL,window:{addEventListener(){},dispatchEvent(){},print(){prints++}},document:{getElementById:E,addEventListener(){}},localStorage:{getItem(){return null}},CustomEvent:function(){},fetch:async(url,options)=>{assert.match(url,/\/market-intelligence$/);assert.ok(!options?.method||options.method==='GET');fetches++;return {ok:true,json:async()=>({status:'unavailable',metals:{}})}}};
vm.createContext(context);
const dashboard=fs.readFileSync('board_sense.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(dashboard,context);
const report=fs.readFileSync('board_case_report.js','utf8');
vm.runInContext(report.replace(/\}\)\(\);\s*$/,'globalThis.audit={render};})();'),context);
const view=i=>({view_number:i,board_blueprint:{available:true,image_url:'data:image/jpeg;base64,YQ==',component_index:[]}});
const cases=[
 ['true',true,'YES'],['false',false,'NO'],['missing',undefined,'NOT PROVEN'],
 ['null',null,'NOT PROVEN'],['string false','false','NOT PROVEN'],['string true','true','NOT PROVEN'],
 ['zero',0,'NOT PROVEN'],['one',1,'NOT PROVEN'],['empty','', 'NOT PROVEN'],['object',{},'NOT PROVEN'],
 ['array',[],'NOT PROVEN']
];
for(const [name,value,status] of cases){
 const combined={board_type:'Synthetic UI fixture',grade:'MANUAL REVIEW',score:3,same_board_verification:{status:'OPERATOR_CONFIRMED_SAME_BOARD'}};
 if(name!=='missing')combined.pay_dirt_ready=value;
 const expected='<b>Pay Dirt inspection eligible:</b> '+status;
 const dashboardHTML=context.renderRecovery(combined);
 assert.ok(dashboardHTML.includes(expected+'<'),name+' dashboard');
 context.audit.render({photo_count:6,views:Array.from({length:6},(_,i)=>view(i+1)),combined});
 const html=E('boardCaseReport').innerHTML;
 assert.ok(html.includes(expected+'</div>'),name+' printable report');
 assert.equal((html.match(/Pay Dirt inspection eligible:/g)||[]).length,1);
 assert.equal((html.match(/class="case-photo"/g)||[]).length,6);
 assert.match(html,/Grade MANUAL REVIEW/);
 E('case-print').onclick();
}
assert.equal(prints,cases.length);
assert.equal(fetches,cases.length);
assert.match(report,/@media print\{[\s\S]*?body \*\{visibility:hidden!important\}#boardCaseReport,#boardCaseReport \*\{visibility:visible!important\}/);
console.log('PASS: 11 strict Pay Dirt inputs render identical dashboard and printable report labels; six images, grade, print callback, and no live API calls.');
