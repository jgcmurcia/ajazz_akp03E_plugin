const assert=require('node:assert/strict');
const plugin='../io.gendeck.genpc.sdPlugin/plugin/';
const WS=require(plugin+'vendor/ws');
const {connect,controller}=require(plugin+'index');
const cfg=require(plugin+'actions.json');
const out=[],calls=[],pending=new Map();
let now=0,timer=0;
const origSet=global.setTimeout,origClear=global.clearTimeout;
global.setTimeout=(fn,time)=>{pending.set(++timer,{fn,t:time+now});return timer};
global.clearTimeout=id=>pending.delete(id);
const tick=t=>{now+=t;for(const [k,v] of pending)if(v.t<=now){pending.delete(k);v.fn()}};
const dock=controller(m=>out.push(m),(id,n,ok)=>{calls.push([id,n]);ok(true)},()=>now);
const message=(name,event,payload={})=>({action:'io.gendeck.genpc.'+name,context:name,event,payload});
const emit=(...args)=>dock.receive(message(...args));
for(let i=1;i<=12;i++){
 const k='k'+i;emit(k,'willAppear');
 emit(k,'keyDown');tick(50);emit(k,'keyUp');emit(k,'keyUp');
 assert.deepEqual(calls.pop(),[2*i-1,1]);
 emit(k,'keyDown');emit(k,'keyDown');tick(cfg[k].ms+1);
 assert.equal(calls.length,0);
 emit(k,'keyUp');assert.deepEqual(calls.pop(),[2*i,1]);
}
emit('k6','keyDown');tick(1499);emit('k6','keyUp');assert.deepEqual(calls.pop(),[11,1]);
emit('k6','keyDown');tick(1550);emit('k6','willDisappear');emit('k6','keyUp');
emit('k6','willAppear');emit('k6','keyDown');tick(10001);emit('k6','keyUp');
emit('k6','keyDown');tick(1501);emit('k6','systemDidWakeUp');emit('k6','keyUp');
assert.equal(calls.length,0);
for(const k of ['zoom','pestanas','escritorios']){
 emit(k,'willAppear');
 emit(k,'dialRotate',{ticks:-1});tick(70);assert.deepEqual(calls.pop(),[cfg[k].left,1]);
 emit(k,'dialRotate',{ticks:15});tick(70);assert.deepEqual(calls.pop(),[cfg[k].right,3]);
 emit(k,'dialDown');emit(k,'keyDownCord');assert.deepEqual(calls.pop(),[cfg[k].tap,1]);assert.equal(calls.length,0);
}
dock.reset();global.setTimeout=origSet;global.clearTimeout=origClear;
console.log('PASS 24 gestures, sleep threshold, cancelled key-up, profile change, wake, 3 dials');
(async()=>{
 const server=new WS.Server({host:'127.0.0.1',port:0});await new Promise(fn=>server.once('listening',fn));
 let live=false,painted=false;
 server.on('connection',client=>{
  client.on('message',data=>{
    const packet=JSON.parse(data);
    if(packet.event==='registerPlugin'){
     assert.equal(packet.uuid,'test');live=true;
     for(const ev of ['willAppear','keyDown','keyUp'])client.send(JSON.stringify(message('k1',ev)));
    }else if(packet.event==='setImage'){painted=packet.payload.image.startsWith('data:image/png;base64,')}
  });
 });
 const peer=connect(server.address().port,'test','registerPlugin',(id,n,cb)=>{calls.push([id,n]);cb(true)});
 await new Promise(resolve=>setTimeout(resolve,300));
 assert.equal(live&&painted,true);assert.deepEqual(calls,[[1,1]]);
 peer.close();server.close();console.log('PASS simulated Stream Dock, WebSocket, registration, image and tap');
})().catch(err=>{console.error(err);process.exit(1)});
