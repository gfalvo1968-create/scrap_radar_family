const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const cases = [
 ['board_sense.html','b','API'],
 ['board_case_tray.js','bp','API'],
 ['board_sense_stageing.html','b','(w.API||STAGING_API)']
];
for (const [file, variable, prefix] of cases) {
 const source=fs.readFileSync(file,'utf8');
 const start=source.indexOf('(/^data:image');
 assert.ok(start>=0,file);
 const end=source.indexOf("Date.now())",start)+"Date.now())".length;
 const expression=source.slice(start,end);
 const run=(url)=>vm.runInNewContext(expression,{[variable]:{image_url:url},API:'https://example.test',w:{API:'https://example.test'},STAGING_API:'https://example.test',Date:{now:()=>123}});
 assert.equal(run('data:image/jpeg;base64,YQ=='),'data:image/jpeg;base64,YQ==');
 assert.equal(run('/blueprints/example.png'),'https://example.test/blueprints/example.png?t=123');
 console.log(file+' passed');
}
