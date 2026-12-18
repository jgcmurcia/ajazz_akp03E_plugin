'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const fs=require('node:fs'),vm=require('node:vm');
const {once}=require('node:events');
const {setTimeout:wait}=require('node:timers/promises');
const root=path.resolve(__dirname,'../io.gendeck.genmonitor.sdPlugin/');
const {controller}=require(root+'/plugin/index');
const {WebSocketServer}=require(root+'/plugin/vendor/ws');
const L=require(root+'/plugin/logic');
const action=require(root+'/manifest.json').Actions[0].UUID;
(async()=>{
 const server=new WebSocketServer({host:'127.0.0.1',port:0});await once(server,'listening');
 const dom={};
 const html=fs.readFileSync(root+'/settings.html','utf8');
 for(const m of html.matchAll(/id="(\w+)"/g)){
  dom[m[1]]={value:'',options:[],set textContent(v){this.text=v;this.options=[]},get textContent(){return this.text||''},add(o){this.options.push(o)}};
 }
 const ctx={document:{getElementById:id=>dom[id]},window:{},Option:class{constructor(text,value){this.text=text;this.value=value}},WebSocket:require(root+'/plugin/vendor/ws')};
 vm.runInNewContext(fs.readFileSync(root+'/settings.js','utf8'),ctx);
 async function until(fn){for(let i=0;i<60;i++){if(fn())return;await wait(30)}throw Error('timeout')}
 let saved,trigger;
 const G=2**30;
 const current=L.collect({cpu:37,ramUsed:16.6*G,ramTotal:32*G,drive:'C:',free:348*G,total:930*G,model:'Simulated CPU'},
    {cards:[{name:'Display (TM)',vendor:4098,device:2,load:9,temp:-1,used:10,total:512*2**20},
    {name:'Display Pro',vendor:4098,device:3,load:72,temp:640,used:7.8*G,total:16*G,fan:1250}],
     rx:14750000,tx:712500},Date.now());
 server.on('connection',ws=>{
   class Fake{constructor(cb){trigger=()=>cb(current,true)}start(){trigger()}stop(){}}
   const host=controller(m=>{
     if(m.event==='sendToPropertyInspector')ws.send(JSON.stringify(m));
     if(m.event==='setSettings')saved=m.payload;
   },Fake);
   ws.on('message',raw=>{
    const m=JSON.parse(raw);
    if(m.event==='registerPropertyInspector'){
      host.receive({action,event:'willAppear',context:m.uuid});
      host.receive({action,event:'propertyInspectorDidAppear',context:m.uuid});
    }else host.receive(m);
   });
   ws.on('close',host.reset);
 });
 try{
   ctx.window.connectMiraBoxSDSocket(server.address().port,'keyx','registerPropertyInspector','{}',JSON.stringify({action}));
   await until(()=>dom.gpu.textContent.includes('Display Pro'));
   assert.equal(dom.card.options.length,3);
   dom.home.value='2';dom.back.value='15';dom.card.value=current.cards[0].id;
   dom.config.onchange();trigger();await wait(100);
   assert.equal(dom.back.value,'15');
   dom.config.onsubmit({preventDefault(){}});
   await until(()=>dom.gpu.textContent.includes('(TM)'));
   assert.deepEqual(saved,{gpu:current.cards[0].id,home:2,back:15});

   console.log('PASS editor, adapter preference, timer, settings and live update while editing');
 }finally{for(const c of server.clients)c.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
