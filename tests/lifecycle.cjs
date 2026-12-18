'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const flush = () => new Promise(resolve => setImmediate(resolve));
function harness(name, fetch) {
  const dir = path.join(__dirname, '../plugins', name, 'io.gendeck.'+name.toLowerCase()+'.sdPlugin');
  const {controller} = require(dir+'/plugin/runtime');
  const {create} = require(dir+'/plugin/model');
  const action = require(dir+'/manifest.json').Actions[0].UUID;
  const images = [];
  let now = Date.parse('2027-01-05T16:00:00Z');
  const dock = controller(m => images.push(m), prefs => ({...create(prefs), fetch}), () => now);
  return {
    send:(event,context,settings) => dock.receive({event,context,action,payload:{settings}}),
    advance:ms=>{ now+=ms; dock.tick(); },
    stop:dock.stop, images
  };
}
async function check() {
  const signals = new Map();
  const server = harness('GenServer', (host, signal) => new Promise((resolve,reject)=>{
    signals.set(host,signal);
    signal.addEventListener('abort',()=>reject(Error('SSH')), {once:true});
  }));
  try {
    server.send('willAppear','a',{host:'alpha'});
    server.send('willAppear','b',{host:'alpha'});
    await flush();
    server.send('didReceiveSettings','a',{host:'beta'});
    await flush();
    assert.equal(signals.get('alpha').aborted,false);
    server.send('willDisappear','b');
    assert.equal(signals.get('alpha').aborted,true);
    server.send('didReceiveSettings','a',{host:''});
    assert.equal(signals.get('beta').aborted,true);
    assert.equal(signals.size,2);
  } finally {server.stop();}
  const requests = [];
  const market = harness('GenMarkets',async symbol=>{
    if(symbol==='NYSE')return {clock:true};
    requests.push(symbol);
    throw Error('LIMITE');
  });
  try {
    market.send('willAppear','a',{items:['GC=F']});
    await flush();
    market.send('willDisappear','a');
    market.send('willAppear','b',{items:['SI=F']});
    market.send('willAppear','c',{});
    await flush();
    assert.ok(market.images.some(m=>m.context==='c' && m.payload.image.startsWith('data:image/png;base64,')));
    market.advance(299999);await flush();
    assert.deepEqual(requests,['GC=F']);
    market.advance(1);await flush();
    assert.deepEqual(requests,['GC=F','SI=F']);
  } finally {market.stop();}
  console.log('PASS per-host SSH cancellation, offline NYSE clock and HTTP 429 cooldown across profiles');
}
check().catch(err=>{console.error(err);process.exitCode=1;});
