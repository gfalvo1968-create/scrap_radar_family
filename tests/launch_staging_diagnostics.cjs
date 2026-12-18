/* No real requests: execute staging wrapper with a synthetic DOM and network. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('board_sense_stageing.html','utf8');
const script=html.match(/<script>([\s\S]+)<\/script>/)[1];
const nodes=new Map(),listeners=new Map();
function element(){return {style:{},innerHTML:'',textContent:'',remove(){nodes.delete(this.id)}}}
const d={defaultView:null,getElementById:id=>nodes.get(id)||null,createElement:element,body:{appendChild(n){if(n.id)nodes.set(n.id,n)},prepend(){}}};
nodes.set('uploadStatus',{textContent:'Case paused. No allowance deducted.'});
nodes.set('predictionBox',{innerHTML:'Authoritative case display'});
const w={URL,Headers,location:{href:'https://example.invalid/'},localStorage:{getItem(){return ''}},addEventListener(t,f){listeners.set(t,f)},fetch:async()=>({clone(){throw Error('Raw response must not be cloned')}})};
d.defaultView=w;
const c={document:{getElementById:()=>({addEventListener(){}})},setTimeout(){throw Error('Diagnostics must not schedule DOM writes')},console};
vm.createContext(c);
vm.runInContext(script.replace(/\}\)\(\);\s*$/,'globalThis.install=installTesterAccess;})();'),c);
c.install(d);
const emit=(t,payload)=>listeners.get(t)({detail:{payload}});
const received={combined:{same_board_verification:{status:'IDENTITY_CLARIFICATION_NEEDED',block_reconciliation:true,requested_photos:[{instruction:'Retake <whole> board'}],frame_blocks:[{view:1,metrics:{solidity:0.9,receipt:'synthetic-secret'}}]}}};
(async()=>{
 await w.fetch('https://boardsensestaging-staging.up.railway.app/analyze-case',{method:'POST'});
 assert.equal(nodes.has('stagingFrameDiagnostics'),false);
 emit('boardSenseStagingDiagnostics',received);
 const panel=nodes.get('stagingFrameDiagnostics');
 assert.ok(panel);
 assert.match(panel.innerHTML,/Retake &lt;whole&gt; board/);
 assert.match(panel.innerHTML,/solidity/);
 assert.doesNotMatch(panel.innerHTML,/receipt|synthetic-secret/);
 assert.equal(nodes.get('uploadStatus').textContent,'Case paused. No allowance deducted.');
 assert.equal(nodes.get('predictionBox').innerHTML,'Authoritative case display');
 emit('boardSenseCaseReportReset');assert.equal(nodes.has('stagingFrameDiagnostics'),false);
 emit('boardSenseStagingDiagnostics',received);emit('boardSenseNewObject');assert.equal(nodes.has('stagingFrameDiagnostics'),false);
 emit('boardSenseStagingDiagnostics',{combined:{same_board_verification:{status:'IDENTITY_CLARIFICATION_NEEDED',requested_photos:[null]}}});
 assert.equal(nodes.has('stagingFrameDiagnostics'),false);
 console.log('PASS staging diagnostics: only accepted case events, no raw response cloning, no deferred status writes, reset cleanup, malformed payload and receipt exclusion');
})().catch(e=>{console.error(e);process.exitCode=1});
