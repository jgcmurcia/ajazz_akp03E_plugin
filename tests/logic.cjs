'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {EventEmitter}=require('node:events'),{PassThrough}=require('node:stream');
const get=n=>'../plugins/'+n+'/io.gendeck.'+n.toLowerCase()+'.sdPlugin/';
const market=get('GenMarkets')+'plugin/',server=get('GenServer')+'plugin/';
const m=require(market+'model'),s=require(server+'model'),{session}=require(market+'calendar');
const t=d=>Date.parse(d+'Z');
const fixture={schema:1,cpu:48,ram:68,raid:0,temp:52,disks:[{pct:33,gb:133}],ups:{state:'OL',load:30,battery:98},docker:{up:20,other:1,errors:0}};
assert.equal(session(t('2026-07-02T13:29')).clock,'00:01');
assert.equal(session(t('2026-07-02T13:30')).clock,'06:30');
assert.equal(session(t('2026-11-27T17:55')).clock,'00:05');
assert.equal(session(t('2026-12-24T18:00')).date,'2026-12-28');
assert.equal(session(t('2027-03-26T14:30')).date,'2027-03-29');
assert.equal(session(t('2028-07-03T17:00')).date,'2028-07-05');
assert.equal(session(t('2029-01-03T19:00')),null);
const now=t('2027-06-01T14:00');
const response={chart:{result:[{meta:{regularMarketTime:now/1000,symbol:'GC=F',currency:'USD',regularMarketPrice:105,chartPreviousClose:100},indicators:{quote:[{close:[101,null,103]}]}}]}};
const r=m.parse('GC=F',response,now);
assert.equal(m.view('GC=F',r,now).detail,'+5.00%');
assert.deepEqual(r.points,[101,103,105]);
assert.equal(m.view('GC=F',r,now+31*60000).old,true);
assert.throws(()=>m.parse('SI=F',response,now));
assert.throws(()=>m.parse('GC=F',response,now+9*86400000));
assert.equal(m.settings({items:['NYSE','NYSE','test']}).items.length,1);
assert.deepEqual(s.alerts(fixture),[]);
assert.equal(s.view({...fixture,ups:{voltage:25.6}},3).rows[1][1],'25.6V');
assert.equal(s.view({...fixture,ups:{}},3).rows[1][1],'—');
assert.equal(s.view(fixture,3).rows[1][1],'98%');
assert.deepEqual(m.settings().items,['NYSE']);
assert.deepEqual(m.settings({items:['UNKNOWN']}).items,['NYSE']);
assert.deepEqual(s.alerts({...fixture,raid:1,smart:{failed:2},temp:98,ups:{state:'OB'}}),['RAID','SMART','SAI','TEMP']);
assert.equal(s.view({...fixture,raid:null},5).rows[0][1],'—');
for(const host of ['host --bad','-X','user@host','server;ls','https://server','a\nb'])assert.equal(s.settings({host}).host,'');
const conf=fs.readFileSync('helpers/GenDock.html','utf8').split('<script>')[1].split('const get=id=>')[0];
const dock=vm.runInNewContext(conf+'\n;({generate,fields})',{URL});
assert.ok(dock.fields.every(field=>!field[3]));
const key='gendock_'+'b'.repeat(48);
const automation=dock.generate('https://home.local',key,{light:'light.example'});
assert.ok(automation.yaml.includes('local_only: true')&&automation.yaml.includes('brightness_step_pct'));
assert.throws(()=>dock.generate('https://example.org',key,{}));
assert.throws(()=>dock.generate('https://home.local',key,{light:'light.all'}));
console.log('PASS calendar, closed markets, quote parsing, alerts, sensor absence, host validation and private webhook generator');
async function exercise(){
 assert.deepEqual(await m.request('NYSE',null,()=>assert.fail('offline clock made network request')),{clock:true});
 for(const symbol of Object.keys(m.labels).filter(x=>x!=='NYSE')){
   const mock=structuredClone(response);
   Object.assign(mock.chart.result[0].meta,{symbol,regularMarketTime:Math.floor(Date.now()/1000)});
   const quote=await m.request(symbol,null,async (link,prefs)=>{
     assert.equal(new URL(link).hostname,'query1.finance.yahoo.com');
     assert.equal(decodeURIComponent(new URL(link).pathname.split('/').pop()),symbol);
     assert.equal(prefs.redirect,'error');
     return {ok:true,headers:new Map(),json:async()=>mock};
   });
   assert.equal(m.view(symbol,quote,Date.now()).title,m.labels[symbol]);
 }
 await assert.rejects(m.request('GC=F',null,async()=>({ok:false,status:429})),/LIMITE/);
 const collected=await s.sample('lab',undefined,(bin,args,opts)=>{
   assert.equal(opts.shell,false);assert.equal(args.at(-2),'lab');assert.ok(args.includes('-oStrictHostKeyChecking=yes'));
   const c=new EventEmitter();c.stdout=new PassThrough();c.stdin=new PassThrough();
   c.stdin.once('finish',()=>{c.stdout.write(JSON.stringify(fixture));c.emit('close',0)});
   return c;
 });
 assert.equal(collected.temp,52);
 for(const [dir,model] of [[market,m],[server,s]]){
  const events=[];let loads=0,ms=now;
  const {controller}=require(dir+'runtime');
  const act=require(dir+'../manifest.json').Actions[0].UUID;
  const a=controller(msg=>events.push(msg),p=>{
   const conf=model.create(p);
   conf.fetch=async key=>{loads++;return dir===market?(key==='NYSE'?{clock:true}:r):{...fixture,raid:1}};return conf;
  },()=>ms);
  const event=(ev,c='x')=>a.receive({event:ev,context:c,action:act,payload:{settings:{host:'lab',items:['GC=F','NYSE']}}});
  event('willAppear');event('willAppear','y');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(loads,1);
  assert.equal(Buffer.from(events.at(-1).payload.image.split(',')[1],'base64').readUInt32BE(16),144);
  assert.ok(events.length>=4);
  event('keyDown');ms+=820;event('keyUp');
  event('keyDown');ms+=120;event('keyUp');
  await new Promise(resolve=>setImmediate(resolve));
  if(dir===market)assert.equal(loads,2);
  event('willDisappear');event('willDisappear','y');a.stop();
 }
 console.log('PASS mocked SSH and rate limiting, 144 px PNGs, multi-key caching, short and long press, cleanup');
}
exercise().catch(e=>{console.error(e);process.exit(1)});
