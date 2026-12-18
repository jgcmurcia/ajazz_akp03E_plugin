'use strict';
process.env.WS_NO_BUFFER_UTIL='1';
process.env.WS_NO_UTF_8_VALIDATE='1';
const WS=require('./vendor/ws');
const {draw}=require('./draw');
const {create}=require('./model');
const meta=require('../manifest.json'),action=meta.Actions[0].UUID;
function controller(send,model=create,clock=Date.now){
 const active=new Map(),cache=new Map();
 let interval=null,nextHTTP=0;
 function current(k){return k.conf.key(k.page)}
 function clear(){
   for(const v of cache.values())v.abort?.abort();
   cache.clear();
   // A change of profile must not cancel the provider's 429 cooldown.
 }
 function discard(ctx){
   active.delete(ctx);
   if(!active.size){clearInterval(interval);interval=null;clear()}
   else if(meta.Name==='GenServer')prune(clock());
 }
 function stop(){for(const id of active.keys())discard(id)}
 function output(k,v){
   const image=JSON.stringify(v);
   if(k.previous===image)return;
   k.previous=image;
   send({event:'setImage',context:k.ctx,payload:{target:0,image:'data:image/png;base64,'+draw(v).toString('base64')}});
 }
 function load(k,entry,key){
   const abort=entry.abort=new AbortController();
   const ttl=setTimeout(()=>abort.abort(),15500);
   const started=clock();
   if(meta.Name==='GenMarkets'&&key!=='NYSE')nextHTTP=started+1500;
   Promise.resolve().then(()=>k.conf.fetch(key,abort.signal)).then(result=>{
     if(cache.get(key)!==entry)return;
     entry.data=result;entry.error=null;entry.at=clock();entry.retry=0;
   },err=>{
     if(cache.get(key)!==entry)return;
     entry.data=null;
     const msg=String(err?.message||'');
     entry.error=/^(?:SSH|PYTHON|TIEMPO|DATOS|ANTIGUO|LIMITE|HTTP \d{3}|AJUSTAR)$/.test(msg)?msg:'SIN RED';
     entry.at=clock();
     entry.retry=entry.error==='LIMITE'?300000:Math.min(k.conf.interval(),60000);
     if(entry.error==='LIMITE')nextHTTP=clock()+300000;
   }).finally(()=>{
     clearTimeout(ttl);entry.abort=null;
     if(cache.get(key)===entry)tick();
   });
 }
 function render(k,now){
   const key=current(k),title=k.conf.title?.(k.page)||meta.Name.slice(3).toUpperCase();
   if(k.conf.error){output(k,{title,error:k.conf.error,footer:'EN AJAZZ'});return}
   if(!cache.has(key))cache.set(key,{at:-Infinity});
   const v=cache.get(key);
   const due=now<v.at||now-v.at>=(v.retry||k.conf.interval());
   const canFetch=meta.Name!=='GenMarkets'||key==='NYSE'||now>=nextHTTP;
   if(due&&!v.abort&&canFetch)load(k,v,key);
   if(v.data){
     const out=k.conf.render(v.data,k.page,now);
     if(out.alarm&&out.alarm!==k.lastAlarm&&!k.fixed&&k.down===null){
       k.page=5;k.lastAlarm=out.alarm;k.back=Infinity;return render(k,now);
     }
     if(!out.alarm)k.lastAlarm='';
     output(k,{...out,page:k.page,fixed:k.fixed});
   }else{
     output(k,{title,error:v.error||(!canFetch&&!v.abort&&nextHTTP-now>3000?'LIMITE':'CARGA'),footer:v.error?'REINTENTO':'—'});
   }
 }
 function advance(k,steps,t){
   k.page=(k.page+steps+k.conf.count)%k.conf.count;
   k.next=t+(k.conf.cycle||0)*1000;
   k.back=t+10000;
 }
 function tick(){
   const now=clock();
   for(const k of active.values()){
     if(k.down!==null&&now-k.down>=10000)k.down=null;
     if(!k.fixed&&k.down===null){
       if(k.conf.cycle&&now>=k.next)advance(k,1,now);
       else if(meta.Name==='GenServer'&&now>=k.back)k.page=k.conf.home;
     }
     render(k,now);
   }
   prune(now);
 }
 function prune(now){
   for(const [key,v] of cache){
     if(Array.from(active.values()).some(k=>current(k)===key))continue;
     // Changing a server alias or clearing the field stops that SSH request immediately.
     if(meta.Name==='GenServer'||(!v.abort&&now-v.at>700000)){
       v.abort?.abort();
       cache.delete(key);
     }
   }
 }
 function receive(m){
   if(!m)return;
   const {context:ctx,event,action:id,payload}=m;
   if(event==='systemDidWakeUp'){
     clear();
     for(const k of active.values()){k.previous=null;k.down=null;k.lastAlarm=''}
     tick();return;
   }
   if(!ctx||(id&&id!==action))return;
   if(event==='willDisappear'||event==='deleteAction'){discard(ctx);return}
   if((event==='willAppear'&&id===action)||(event==='didReceiveSettings'&&active.has(ctx))){
     const conf=model(payload?.settings||{});
     const k={ctx,conf,page:conf.home,fixed:false,down:null,back:Infinity,next:clock()+(conf.cycle||0)*1000};
     active.set(ctx,k);
     if(!interval)interval=setInterval(tick,1000);
     tick();return;
   }
   const k=active.get(ctx);if(!k)return;
   const t=clock();
   if(event==='keyDown'&&k.down===null)k.down=t;
   if(event==='keyUp'&&k.down!==null){
     const elapsed=t-k.down;k.down=null;
     if(elapsed<0||elapsed>=10000)return;
     if(elapsed>=800){k.fixed=!k.fixed;advance(k,0,t)}
     else advance(k,1,t);
     tick();
   }
 }
 return {receive,stop,tick};
}
function connect(port,uuid,event){
 if(!Number.isInteger(port)||port<1||port>65535||event!=='registerPlugin'||!uuid)throw Error('Abre el plugin desde Stream Dock');
 const ws=new WS('ws://127.0.0.1:'+port,{handshakeTimeout:6000,perMessageDeflate:false,maxPayload:2097152});
 const send=m=>{if(ws.readyState===1)ws.send(JSON.stringify(m))};
 const dock=controller(send);
 ws.once('open',()=>send({uuid,event}));
 ws.on('message',raw=>{
   let m;try{m=JSON.parse(raw.toString())}catch{return}
   if(m?.event==='exitApp'){dock.stop();ws.close();return}
   dock.receive(m);
 });
 ws.on('error',dock.stop);ws.on('close',dock.stop);
 return ws;
}
module.exports={controller,connect};
if(require.main===module){
 const a=process.argv;
 const arg=(k,n)=>a.indexOf(k)>=2?a[a.indexOf(k)+1]:a[n];
 connect(Number(arg('-port',3)),arg('-pluginUUID',5),arg('-registerEvent',7));
}
