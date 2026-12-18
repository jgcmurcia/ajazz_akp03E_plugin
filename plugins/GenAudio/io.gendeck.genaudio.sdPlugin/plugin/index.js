'use strict';
// Mirabox Stream Dock SDK 3, Node 20. Connection is always to the local host.
process.env.WS_NO_BUFFER_UTIL='1';
process.env.WS_NO_UTF_8_VALIDATE='1';
const WS=require('./vendor/ws');
const {settings,targets,Levels,choose,view,mapped}=require('./logic');
const {draw}=require('./display');
const {Bridge}=require('./bridge');
const root='io.gendeck.genaudio.';
const allowed=['panel',...targets,'volumen'];
function connect(port,uuid,event,Audio=Bridge){
 if(!Number.isInteger(port)||port<1||port>65535||!uuid||event!=='registerPlugin')throw Error('Abre GenAudio desde Stream Dock');
 const ws=new WS('ws://127.0.0.1:'+port,{perMessageDeflate:false,handshakeTimeout:5000,maxPayload:2097152});
 const send=obj=>{if(ws.readyState===WS.OPEN)ws.send(JSON.stringify(obj))};
 let prefs=settings(),snapshot=null,inspector=null,levels=new Levels(),pending=null,seen=0,piHash='',closing=false;
 const keys=new Map(),audio=new Audio(reading);
 function describe(){
   if(!inspector)return;
   const payload={type:'devices',prefs,items:(snapshot?.items||[]).map(({id,name,iface})=>({id,name,iface})),
      matches:snapshot?mapped(snapshot,prefs).map(r=>r.dev?.id||r.state):[],status:snapshot?.status||'wait',defaults:snapshot?.defaults||[]};
   const hash=JSON.stringify(payload);if(hash===piHash)return;
   piHash=hash;
   send({action:inspector.action,context:inspector.context,event:'sendToPropertyInspector',payload});
 }
 function render(){
  const now=Date.now();
  if(ws.bufferedAmount>300000)return;
  for(const [context,k] of keys) {
    const screen=k.until>now?{message:k.message}:view(k.name,snapshot,prefs,levels,now);
    const hash=JSON.stringify(screen);if(k.previous===hash)continue;
    k.previous=hash;
    send({event:'setImage',context,payload:{target:0,image:'data:image/png;base64,'+draw(screen).toString('base64')}});
  }
 }
 function warn(ctx,code){
   const k=keys.get(ctx);if(!k)return;
   if(!['fail','volume','policy','missing','amb','audio','empty','cap','stale'].includes(code))code='invalid';
   k.until=Date.now()+1250;k.message=code;render();
 }
 function reading(s,request){
   snapshot=s;seen=Date.now();levels.update(s.items,seen);
   if(s.status==='fail')pending=null;
   if(request?.cmd) {
     if(s.status!=='ok'){pending=null;warn(request.ctx,s.status)}
     else if(['S','C'].includes(request.cmd.op))pending={ctx:request.ctx,cmd:request.cmd,by:seen+1200};
   }
   if(pending){
    const roles=pending.cmd.op==='C'?3:2;
    if(s.defaults.slice(0,roles).every(d=>d===pending.cmd.id))pending=null;
    else if(seen>pending.by){warn(pending.ctx,'policy');pending=null}
   }
   render();describe();
 }
 function ensure(){
   clearTimeout(stopLater);
   audio.start();render();
 }
 function closeHidden(){
   if(keys.size||inspector)return;
   clearTimeout(stopLater);
   stopLater=setTimeout(()=>{
     if(!keys.size&&!inspector){
       audio.stop();snapshot=null;pending=null;levels=new Levels();seen=0;
     }
   },1200);
 }
 let stopLater;
 function apply(ctx,ticks=null){
   const k=keys.get(ctx);if(!k)return;
   if(snapshot?.status==='fail'){snapshot=null;ensure();return}
   if(!snapshot||Date.now()-seen>1500){warn(ctx,'audio');return}
   const cmd=choose(k.name,snapshot,prefs,ticks);
   if(!cmd)return;
   if(cmd.error){warn(ctx,cmd.error);return}
   k.until=0;
   if(!audio.command(cmd,ctx))warn(ctx,'audio');
 }
 function receive(m){
   if(!m||typeof m!=='object')return;
   const {context:ctx,event:ev,action,payload:p}=m;
   if(ev==='exitApp'){ws.close();return}
   if(ev==='didReceiveGlobalSettings'){
     prefs=settings(p?.settings||{});render();describe();return;
   }
   if(!ctx||typeof ctx!=='string')return;
   const name=typeof action==='string'&&action.startsWith(root)?action.slice(root.length):keys.get(ctx)?.name;
   if(ev==='willDisappear'||ev==='deleteAction'){
      clearTimeout(keys.get(ctx)?.turn);keys.delete(ctx);
      if(inspector?.context===ctx)inspector=null;closeHidden();return;
   }
   if(ev==='propertyInspectorDidDisappear'){inspector=null;closeHidden();return}
   if(ev==='sendToPlugin'&&inspector){
     if(p?.type==='update'){
       const proposal=settings(p.prefs);
       const ids=proposal.ids.filter(Boolean);
       if(new Set(ids).size!==ids.length || ids.some(id=>!prefs.ids.includes(id)&&!snapshot?.items.some(e=>e.id===id)))return;
       prefs=proposal;send({event:'setGlobalSettings',context:uuid,payload:prefs});render();
     }
     piHash='';describe();return;
   }
   if(!allowed.includes(name))return;
   if(ev==='propertyInspectorDidAppear'){
     inspector={context:ctx,action:root+name};piHash='';ensure();describe();return;
   }
   if(ev==='willAppear'){
     clearTimeout(keys.get(ctx)?.turn);keys.set(ctx,{name,last:0,delta:0,until:0});ensure();return;
   }
   if(!keys.has(ctx))return;
   const k=keys.get(ctx);
   if(ev==='dialRotate'&&name==='volumen'){
     const n=Number(p?.ticks);
     if(!Number.isInteger(n)||!n)return;
     k.delta=Math.max(-10,Math.min(10,k.delta+n));
     if(!k.turn)k.turn=setTimeout(()=>{
       k.turn=null;const d=k.delta;k.delta=0;if(d)apply(ctx,d);
     },65);
   }
   if(['keyDown','dialDown','keyDownCord'].includes(ev)){
     const now=Date.now();if(now-k.last<310)return;k.last=now;
     clearTimeout(k.turn);k.turn=null;k.delta=0;
     apply(ctx);
   }
 }
 function finish(){
   if(closing)return;
   closing=true;clearTimeout(stopLater);
   for(const k of keys.values())clearTimeout(k.turn);
   audio.stop();
 }
 ws.on('open',()=>{send({event,uuid});send({event:'getGlobalSettings',context:uuid})});
 ws.on('message',raw=>{let ev;try{ev=JSON.parse(raw.toString())}catch{return}receive(ev)});
 ws.on('close',finish);ws.on('error',finish);
 return ws;
}
module.exports={connect};
if(require.main===module){
 const a=process.argv;
 const arg=(k,pos)=>a.indexOf(k)>=2?a[a.indexOf(k)+1]:a[pos];
 connect(Number(arg('-port',3)),arg('-pluginUUID',5),arg('-registerEvent',7));
}
