'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:wait}=require('node:timers/promises');
const folder=path.resolve(__dirname,'../io.gendeck.genmonitor.sdPlugin');
const base=folder+'/plugin/';
const L=require(base+'logic'),{draw}=require(base+'display'),Sampler=require(base+'sampler');
const {controller,connect}=require(base+'index'),{WebSocketServer}=require(base+'vendor/ws');
const action=require(folder+'/manifest.json').Actions[0].UUID;
const run=path.join(__dirname,'mock');
const lines=execFileSync(run,{input:'?ignore'+'?'.repeat(61)}).toString().trim().split('\n').map(s=>JSON.parse(s));
const [first,next]=lines;
assert.equal(lines.length,62);
assert.deepEqual(next,lines.at(-1));
assert.equal(first.cards[0].load,-1);
assert.equal(first.rx,-1);
assert.equal(next.cards.length,2);
assert.equal(next.cards[0].load,9);assert.equal(next.cards[1].load,72);
assert.equal(next.cards[0].temp,-1);assert.equal(next.cards[1].temp,678);
assert.equal(next.cpuTemp,635);assert.equal(next.cards[1].fan,1234);
const now=1780000000000;
const G=2**30,host={cpu:81,ramUsed:16.6*G,ramTotal:32*G,free:2*G,total:300*G,drive:'C:',model:'CPU'};
const sample=L.collect(host,next,now),h=[];
const v=(page,s=sample,prefs={})=>L.renderView({page,prefs},s,h).rows;
assert.equal(L.utilization(null,{}),null);
const prev=L.time([{times:{idle:1,user:1,nice:0,sys:0,irq:0}}]);
assert.equal(L.utilization(prev,L.time([{times:{idle:31,user:51,nice:0,sys:20,irq:5}}])),70);
assert.equal(L.utilization(prev,prev),null);
assert.equal(v(0)[0].warn,1);assert.equal(v(2)[2].warn,2);
assert.deepEqual(v(0).map(x=>x.value),['81%','52%','72%']);
assert.deepEqual(v(1).map(x=>x.value),['64°C','8G','68°C']);
assert.deepEqual(v(2).map(x=>x.value),['100M','2M','2G']);
const cold=L.collect(host,next,now+30000);
assert.equal(v(1,cold)[0].value,'16.6G');
assert.equal(v(0,sample,{gpu:sample.cards[0].id})[2].value,'9%');
assert.equal(v(0,sample,{gpu:'disconnected'})[2].value,'—');
assert.equal(v(0,L.collect(host,null,now))[2].value,'—');
assert.equal(v(0,{...sample,cpu:0})[0].value,'0%');
assert.equal(v(2,{...sample,rx:.101})[0].value,'101K');
assert.equal(L.select([{name:'One',total:33},...sample.cards,{name:'Biggest',total:2*G}]).load,72);
assert.equal(L.select([{name:'A',total:32},{name:'B',total:63}]).name,'B');
assert.deepEqual(L.settings({home:-1,gpu:2,back:100}),{home:0,gpu:'',back:8});
for(let i=0;i<80;i++)L.track(h,{...sample,cpu:i===0?99:i===40?97:50},now+1000*i);
assert.equal(h.length,60);assert.equal(v(0)[0].peak,.97);
for(const s of [sample,cold,L.collect(host,null,now),L.collect({cpu:null,drive:'C:',free:null,total:null},null,now)]){
 for(const page of [0,1,2]){
  const pic=draw({rows:v(page,s),fixed:true});
  assert.equal(pic.readUInt32BE(16),144);assert.equal(pic.readUInt32BE(20),144);
 }
}
console.log('PASS 62 native samples, two adapters, power-up, stale/missing data, units, peaks and PNGs');
const messages=[];let source,opens=0,stops=0,t=0;
class Fake{
 constructor(report){source=this;this.report=report}
 start(){opens++;this.report(sample,true)}
 stop(){stops++}
}
const dock=controller(m=>messages.push(m),Fake,()=>t);
function event(event,context='a',payload={}){return {action,event,context,payload}}
const send=(...args)=>dock.receive(event(...args));
const tap=(ms=180)=>{send('keyDown');t+=ms;send('keyUp')};
const last=()=>messages.filter(m=>m.event==='setImage'&&m.context==='a').at(-1).payload.image;
const pic=(page,fixed=false)=>'data:image/png;base64,'+draw(L.renderView({page,prefs:{},fixed},sample,[single])).toString('base64');
const hist=[];L.track(hist,sample,Date.now());const single=hist[0];
send('willAppear');send('willAppear','b');assert.equal(opens,1);assert.equal(last(),pic(0));
tap();assert.equal(last(),pic(1));tap(1010);assert.equal(last(),pic(1,true));
tap(1200);assert.equal(last(),pic(1));tap();assert.equal(last(),pic(2));tap();assert.equal(last(),pic(0));
send('sendToPlugin','a',{type:'update',prefs:{home:2,gpu:'',back:5}});
assert.equal(messages.at(-1).payload.prefs.back,5);
assert.ok(messages.some(m=>m.event==='setSettings'));assert.equal(last(),pic(2));
send('willDisappear','b');assert.equal(stops,0);
tap();assert.equal(last(),pic(0));
async function exercise(){
 const real=new Sampler((s,available)=>{
   assert.equal(available,true);assert.equal(s.cards.length,2);assert.ok(s.ram>0);
   if(s.cards[1].load===72){assert.ok(L.valid(s.cpu));real.stop();good=true}
 },()=>spawn(run,[],{stdio:['pipe','pipe','ignore']}));
 let good=false;real.start();
 let fallback=false;
 const missing=new Sampler((s,ok)=>{fallback=!ok&&s.cards.length===0&&s.ram>0},()=>{throw Error('Missing')});
 missing.start();missing.stop();assert.ok(fallback);
 const server=new WebSocketServer({host:'127.0.0.1',port:0});
 await once(server,'listening');
 const arrived=once(server,'connection');
 const client=connect(server.address().port,'io.gendeck.genmonitor','registerPlugin',Fake);
 const [socket]=await arrived;
 let images=0,report=false;
 const closed=once(client,'close');
 socket.on('message',buf=>{
   const m=JSON.parse(buf.toString());
   if(m.event==='registerPlugin'){
     assert.equal(m.uuid,'io.gendeck.genmonitor');
     for(const e of [event('willAppear'),event('sendToPlugin','a',{type:'query'}),event('keyDown'),event('keyUp'),event('willDisappear'),{event:'exitApp'}])
       socket.send(JSON.stringify(e));
   }
   if(m.event==='setImage')images++;
   if(m.event==='sendToPropertyInspector')report=m.payload.snap.cards[1].load===72;
 });
 await closed;server.close();assert.ok(images>=3&&report);
 console.log('PASS controller, short and long press, settings, multiple keys, loopback WebSocket');
 await wait(5200);assert.ok(good);assert.equal(last(),pic(2));
 send('systemDidWakeUp');send('willDisappear');dock.reset();
 assert.equal(opens,stops);
 console.log('PASS timed return, wake, cleanup, child process protocol, missing executable');
}
const timeout=setTimeout(()=>{console.error('timeout');process.exit(1)},12000);
exercise().then(()=>clearTimeout(timeout)).catch(e=>{console.error(e);process.exit(1)});
