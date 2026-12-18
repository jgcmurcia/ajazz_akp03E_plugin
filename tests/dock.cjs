'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const dir = path.join(__dirname, '../plugins/GenDock/io.gendeck.gendock.sdPlugin');
const read = file=>fs.readFileSync(path.join(dir,file),'utf8');
const {generate, fields, endpoint} = vm.runInNewContext(read('common.js')+'\n'+read('../generate.js')+
  '\n;({generate, fields, endpoint})',{URL});
const manifest = JSON.parse(read('manifest.json'));
const config = Object.fromEntries(fields.map(([id,,domain])=>[id,domain+'.demo_'+id]));
const secret = 'gendock_'+'d'.repeat(48);
const result = generate('https://home.local',secret,config);
const actions = manifest.Actions.map(a=>a.UUID.split('.').at(-1));
assert.deepEqual([...result.enabled].sort(), actions.filter(id=>id!=='flujo').sort());
assert.deepEqual([...generate('https://home.local',secret,{}).enabled],['prueba']);
const workflow='https://flow.local/webhook/'+'x'.repeat(24);
assert.equal(endpoint(result.url,'flujo'),'');
assert.equal(endpoint(workflow,'flujo'),workflow);
assert.equal(endpoint(workflow,'luces'),'');
assert.equal(endpoint(result.url+'?id=1','prueba'),'');
for(const id of ['speaker','media','light','robot','plug','ups','load','battery','notice'])
  assert.ok(result.yaml.includes(config[id]));
if (process.argv.includes('--yaml')) {
  process.stdout.write(result.yaml);
  process.exit(0);
}
const calls = [];
const app = vm.runInNewContext(read('common.js')+'\n'+read('main.js')+
  '\n;link={send(){}}; picture=()=>"";({receive})', {
  URL, URLSearchParams, AbortController, setTimeout, clearTimeout, window:{},
  fetch: async (url, opts)=>{
    calls.push({url,cmd:opts.body.get('cmd'),method:opts.method,redirect:opts.redirect});
    return {ok:true};
  }
});
const send=(event,key,values={})=>app.receive({event,context:key,action:'io.gendeck.gendock.'+key,
  payload:{settings:{url:key==='flujo'?workflow:result.url}, ...values}});
(async()=>{
  for(const key of actions){
    send('willAppear',key);
    assert.equal(calls.length,actions.indexOf(key));
    send('keyDown',key);send('keyDown',key);
    assert.deepEqual(calls.at(-1),{url:key==='flujo'?workflow:result.url,cmd:key,method:'POST',redirect:'error'});
  }
  assert.equal(calls.length,8);
  send('dialRotate','luces',{ticks:3});send('dialRotate','luces',{ticks:-1});
  await new Promise(resolve=>setTimeout(resolve,240));
  assert.equal(calls.at(-1).cmd,'subir2');
  send('dialRotate','luces',{ticks:2});
  for(const key of actions)send('willDisappear',key);
  await new Promise(resolve=>setTimeout(resolve,240));
  assert.equal(calls.length,9);
  console.log('PASS 8 GenDock actions, generated automation, local URL checks, mock POST and dial cancellation');
})().catch(err=>{console.error(err);process.exitCode=1;});
