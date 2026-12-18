'use strict';
process.env.WS_NO_BUFFER_UTIL='1';
process.env.WS_NO_UTF_8_VALIDATE='1';
const WS=require('./vendor/ws');
const L=require('./logic');
const {draw}=require('./display');
const Sampler=require('./sampler');
const {performance}=require('node:perf_hooks');
const ACTION='io.gendeck.genmonitor.panel';
function controller(send,Source=Sampler,clock=()=>performance.now()){
 const keys=new Map(),history=[];
 let snap=null,available=false;
 function paint(context,k){
   const view=L.renderView(k,snap,history);
   const id=JSON.stringify(view);
   if(k.previous===id)return;
   k.previous=id;
   send({event:'setImage',context,payload:{image:'data:image/png;base64,'+draw(view).toString('base64'),target:0}});
 }
 function inspect(context,k){
   if(!k.inspect)return;
   const card=snap&&L.select(snap.cards,k.prefs.gpu);
   send({event:'sendToPropertyInspector',action:ACTION,context,
     payload:{type:'monitor',prefs:k.prefs,available,selected:card?.id,snap}});
 }
 const sampler=new Source((s,ready)=>{
   if(!keys.size)return;
   snap=s;available=ready;
   L.track(history,s,Date.now());
   for(const [ctx,k] of keys){paint(ctx,k);inspect(ctx,k)}
 });
 function clear(){
   sampler.stop();snap=null;history.length=0;available=false;
 }
 function remove(ctx){
   const k=keys.get(ctx);
   if(!k)return;
   clearTimeout(k.ret);clearTimeout(k.stuck);keys.delete(ctx);
   if(!keys.size)clear();
 }
 function reset(){for(const ctx of keys.keys())remove(ctx)}
 function schedule(ctx,k){
   clearTimeout(k.ret);
   if(!k.fixed&&k.page!==k.prefs.home&&k.prefs.back){
     k.ret=setTimeout(()=>{k.page=k.prefs.home;paint(ctx,k)},k.prefs.back*1000);
   }
 }
 function update(ctx,k,prefs){
   const next=L.settings(prefs);
   if(JSON.stringify(next)!==JSON.stringify(k.prefs)){
     k.prefs=next;k.page=next.home;k.fixed=false;k.down=null;
     clearTimeout(k.stuck);clearTimeout(k.ret);paint(ctx,k);
   }
   inspect(ctx,k);
 }
 function receive(m){
   if(!m||typeof m!=='object')return;
   const {context:ctx,event,action,payload}=m;
   if(event==='systemDidWakeUp'){
     clear();
     for(const [c,k] of keys){
       k.previous=undefined;k.down=null;clearTimeout(k.stuck);schedule(c,k);paint(c,k);
     }
     if(keys.size)sampler.start();
     return;
   }
   if(!ctx||typeof ctx!=='string'||(action&&action!==ACTION))return;
   if(event==='willDisappear'||event==='deleteAction'){remove(ctx);return}
   if(event==='willAppear'&&action===ACTION){
     const old=keys.get(ctx);
     if(old){clearTimeout(old.ret);clearTimeout(old.stuck)}
     const prefs=L.settings(payload?.settings);
     const k={prefs,down:null,fixed:false,page:prefs.home,inspect:!!old?.inspect};
     keys.set(ctx,k);paint(ctx,k);inspect(ctx,k);
     if(!old&&keys.size===1)sampler.start();
     return;
   }
   const k=keys.get(ctx);
   if(!k)return;
   if(event==='propertyInspectorDidAppear'){k.inspect=true;inspect(ctx,k)}
   if(event==='propertyInspectorDidDisappear')k.inspect=false;
   if(event==='didReceiveSettings')update(ctx,k,payload?.settings);
   if(event==='sendToPlugin'){
     k.inspect=true;
     if(payload?.type==='query')inspect(ctx,k);
     if(payload?.type==='update'&&payload?.prefs){
       const prefs=L.settings(payload.prefs);
       send({event:'setSettings',context:ctx,payload:prefs});update(ctx,k,prefs);
     }
   }
   if(event==='keyDown'&&k.down===null){
     k.down=clock();clearTimeout(k.ret);
     k.stuck=setTimeout(()=>{k.down=null;schedule(ctx,k)},10000);
   }else if(event==='keyUp'&&k.down!==null){
     const elapsed=clock()-k.down;k.down=null;clearTimeout(k.stuck);
     if(elapsed>=1000&&elapsed<10000)k.fixed=!k.fixed;
     else if(elapsed>=0&&elapsed<1000)k.page=(k.page+1)%3;
     schedule(ctx,k);paint(ctx,k);
   }
 }
 return {receive,reset};
}
function connect(port,uuid,event,Source=Sampler){
 if(!Number.isInteger(port)||port<1||port>65535||event!=='registerPlugin'||!uuid)throw Error('Abre GenMonitor desde AJAZZ');
 const ws=new WS('ws://127.0.0.1:'+port,{handshakeTimeout:6000,perMessageDeflate:false,maxPayload:2097152});
 const send=m=>{if(ws.readyState===1)ws.send(JSON.stringify(m))};
 const dock=controller(send,Source);
 ws.once('open',()=>send({uuid,event}));
 ws.on('message',raw=>{
   let m;try{m=JSON.parse(raw.toString())}catch{return}
   if(m?.event==='exitApp'){dock.reset();ws.close();return}
   dock.receive(m);
 });
 ws.on('error',dock.reset);ws.on('close',dock.reset);
 return ws;
}
module.exports={controller,connect};
if(require.main===module){
 const a=process.argv;
 const arg=(k,n)=>a.indexOf(k)>=2?a[a.indexOf(k)+1]:a[n];
 connect(Number(arg('-port',3)),arg('-pluginUUID',5),arg('-registerEvent',7));
}
