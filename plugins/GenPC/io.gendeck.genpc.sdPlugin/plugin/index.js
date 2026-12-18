'use strict';
process.env.WS_NO_BUFFER_UTIL='1';
process.env.WS_NO_UTF_8_VALIDATE='1';
const WS=require('./vendor/ws');
const config=require('./actions.json');
const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
const {performance}=require('node:perf_hooks');
const images=new Map();
function picture(id){
 if(!images.has(id))images.set(id,'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'..','icons',id+'.png')).toString('base64'));
 return images.get(id);
}
function native(id,n,callback){
 const c=spawn(path.join(__dirname,'GenPCCore.exe'),[],{shell:false,windowsHide:true,stdio:['pipe','ignore','ignore']});
 let done=false;
 const finish=ok=>{if(!done){done=true;callback(ok)}};
 c.on('error',()=>finish(false));c.stdin.on('error',()=>finish(false));
 c.on('exit',code=>finish(code===0));
 c.stdin.end(Buffer.from([id,n]));
}
function controller(send,run=native,now=()=>performance.now()){
 const visible=new Map();
 function image(ctx,id){send({event:'setImage',context:ctx,payload:{target:0,image:picture(id)}})}
 function remove(ctx){
  const k=visible.get(ctx);
  if(k){clearTimeout(k.arm);clearTimeout(k.expire);clearTimeout(k.rotate);visible.delete(ctx)}
 }
 function invoke(ctx,k,id,count=1){
  if(k.busy||visible.get(ctx)!==k)return;
  k.busy=true;
  run(id,count,ok=>{
    k.busy=false;
    if(visible.get(ctx)!==k)return;
    if(!ok)send({event:'showAlert',context:ctx});
    if(k.delta && !k.rotate)flush(ctx,k);
  });
 }
 function flush(ctx,k){
  k.rotate=null;
  if(k.busy||!k.delta)return;
  const delta=k.delta;k.delta=0;
  invoke(ctx,k,delta>0?k.cfg.right:k.cfg.left,Math.min(3,Math.abs(delta)));
 }
 function reset(){
  for(const ctx of visible.keys())remove(ctx);
 }
 function receive(m){
  if(!m||typeof m!=='object')return;
  const {event:ev,context:ctx,action}=m;
  if(ev==='systemDidWakeUp'){
   for(const [c,k] of visible){clearTimeout(k.arm);clearTimeout(k.expire);clearTimeout(k.rotate);k.down=null;k.delta=0;k.rotate=null;image(c,k.id)}
   return;
  }
  if(typeof ctx!=='string'||!ctx)return;
  if(ev==='willDisappear'||ev==='deleteAction'){remove(ctx);return}
  if(ev==='willAppear'){
   if(typeof action!=='string'||!action.startsWith('io.gendeck.genpc.'))return;
   const id=action.slice('io.gendeck.genpc.'.length);
   if(!Object.hasOwn(config,id))return;
   remove(ctx);visible.set(ctx,{id,cfg:config[id],down:null,delta:0,last:-Infinity,busy:false});
   image(ctx,id);return;
  }
  const k=visible.get(ctx);
  if(!k || (action && action!=='io.gendeck.genpc.'+k.id))return;
  const t=now();
  if(k.cfg.wheel){
    if(ev==='dialRotate'){
     const d=Number(m.payload?.ticks);
     if(!Number.isInteger(d)||!d)return;
     k.delta=Math.max(-3,Math.min(3,k.delta+d));
     if(!k.rotate)k.rotate=setTimeout(()=>flush(ctx,k),65);
    }else if(['dialDown','keyDownCord','keyDown'].includes(ev)&&t-k.last>280){
     k.last=t;clearTimeout(k.rotate);k.rotate=null;k.delta=0;
     invoke(ctx,k,k.cfg.tap);
    }
    return;
  }
  if(ev==='keyDown'&&k.down===null&&!k.busy){
    k.down=t;k.armed=false;
    k.arm=setTimeout(()=>{
     if(k.down===null||visible.get(ctx)!==k)return;
     k.armed=true;image(ctx,k.id+'-hold');
    },k.cfg.ms);
    k.expire=setTimeout(()=>{
      if(k.down===null||visible.get(ctx)!==k)return;
      k.down=null;clearTimeout(k.arm);image(ctx,k.id);
    },10000);
  }else if(ev==='keyUp'&&k.down!==null){
    const elapsed=t-k.down;k.down=null;
    clearTimeout(k.arm);clearTimeout(k.expire);
    if(k.armed)image(ctx,k.id);
    if(elapsed<0||elapsed>=10000)return;
    // Sleep is only permitted after the timer and release of the same visible key.
    if(k.cfg.hold===12 && elapsed>=k.cfg.ms && !k.armed)return;
    invoke(ctx,k,elapsed>=k.cfg.ms?k.cfg.hold:k.cfg.tap);
  }
 }
 return {receive,reset};
}
function connect(port,uuid,event,run=native){
 if(!Number.isInteger(port)||port<1||port>65535||event!=='registerPlugin'||!uuid)throw Error('Abre GenPC desde AJAZZ');
 const ws=new WS('ws://127.0.0.1:'+port,{handshakeTimeout:6000,perMessageDeflate:false,maxPayload:2097152});
 const send=m=>{if(ws.readyState===1)ws.send(JSON.stringify(m))};
 const dock=controller(send,run);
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
