'use strict';
function controller(H,uuid,send,image,clock=()=>performance.now()){
 const keys=new Map();
 let config=H.clean(null),loaded=false,which=0,back=null,pi=null,closed=false,lastOpen=-Infinity;
 function current(){const a=H.visible(config);return a[which]||a[0]}
 function paint(k){
   if(k.kind==='dial')return;
   const direct=k.kind==='direct';
   const first=direct?H.resolve(config,k.choice.short):current();
   const second=direct&&k.choice.hold?H.resolve(config,k.choice.hold):null;
   const item=k.armed?k.target:first;
   const view={row:item||{name:'Ajustar'},second:k.armed?null:(second||null),direct,
     missing:!item,armed:k.armed&&!!item,total:H.visible(config).length,position:which+1};
   const next=JSON.stringify(view);
   if(next===k.drawn)return;
   k.drawn=next;send({event:'setImage',context:k.ctx,payload:{target:0,image:image(view)}});
 }
 function refresh(){for(const k of keys.values())paint(k)}
 function tell(ack=false){
   if(!pi)return;
   send({action:H.prefix+pi.kind,context:pi.ctx,event:'sendToPropertyInspector',
     payload:{type:'state',config,choice:keys.get(pi.ctx)?.choice||pi.choice,loaded,ack,current:current().name}});
 }
 function cancel(k){
   clearTimeout(k.hold);clearTimeout(k.stale);k.down=null;k.armed=false;k.target=null;
 }
 function timer(){
   clearTimeout(back);
   if(config.back&&which>0)back=setTimeout(()=>{
     for(const k of keys.values())if(k.kind==='selector')cancel(k);
     which=0;refresh();tell();
   },12000);
 }
 function move(step){
   const count=H.visible(config).length;
   for(const k of keys.values())if(k.kind==='selector')cancel(k);
   which=((which+step)%count+count)%count;
   timer();refresh();tell();
 }
 function remove(ctx){
   const k=keys.get(ctx);
   if(k){cancel(k);keys.delete(ctx)}
   if(pi?.ctx===ctx)pi=null;
   if(!Array.from(keys.values()).some(k=>k.kind!=='direct')){clearTimeout(back);which=0}
 }
 function reset(){
   clearTimeout(back);which=0;
   for(const k of keys.values()){cancel(k);k.drawn=null}
   refresh();
 }
 function close(){
   closed=true;clearTimeout(back);
   for(const k of keys.values())cancel(k);
   keys.clear();pi=null;
 }
 function open(ctx,item){
   const link=H.url(item?.url);
   if(!link){send({event:'showAlert',context:ctx});return}
   const t=clock();
   if(t-lastOpen<400)return;
   lastOpen=t;send({event:'openUrl',payload:{url:link}});
 }
 function receive(m){
   if(closed||!m)return;
   const {context:ctx,action,event:ev}=m,p=m.payload||{};
   if(ev==='exitApp'){close();return}
   if(ev==='systemDidWakeUp'){reset();lastOpen=-Infinity;send({event:'getGlobalSettings',context:uuid});return}
   if(ev==='didReceiveGlobalSettings'){
     const next=H.clean(p.settings);
     loaded=true;
     if(JSON.stringify(next)!==JSON.stringify(config)){config=next;reset()}
     tell();return;
   }
   if(!ctx||typeof ctx!=='string')return;
   const type=H.kind(action)||(!action&&keys.get(ctx)?.kind);
   if(ev==='willDisappear'||ev==='deleteAction'){remove(ctx);return}
   if(ev==='propertyInspectorDidDisappear'){if(pi?.ctx===ctx)pi=null;return}
   if(ev==='propertyInspectorDidAppear'&&type){
     pi={ctx,kind:type,choice:H.choice(p.settings)};tell();return;
   }
   if(ev==='sendToPlugin'){
     if(!pi&&type&&keys.has(ctx))pi={ctx,kind:type,choice:keys.get(ctx).choice};
     if(!pi||(type&&pi.kind!==type))return;
     if(p.type==='query'){tell();return}
     if(p.type!=='save'||!H.url(p.config?.panel)||!Array.isArray(p.config.items))return;
     const next=H.clean(p.config);
     if(next.items.length!==p.config.items.length)return;
     const choice=H.choice(p.choice);
     if(pi.kind==='direct'&&(!H.resolve(next,choice.short)||(choice.hold&&!H.resolve(next,choice.hold))))return;
     config=next;loaded=true;
     send({event:'setGlobalSettings',context:uuid,payload:config});
     if(pi.kind==='direct'){
       pi.choice=choice;
       if(keys.has(pi.ctx))keys.get(pi.ctx).choice=choice;
       send({event:'setSettings',context:pi.ctx,payload:choice});
     }
     reset();tell(true);return;
   }
   if(!type)return;
   if(ev==='willAppear'){
     const old=keys.get(ctx);if(old)cancel(old);
     const k={ctx,kind:type,choice:H.choice(p.settings),down:null,armed:false};
     keys.set(ctx,k);paint(k);if(pi?.ctx===ctx)tell();return;
   }
   const k=keys.get(ctx);
   if(!k||type!==k.kind)return;
   if(ev==='didReceiveSettings'){
     cancel(k);k.choice=H.choice(p.settings);paint(k);if(pi?.ctx===ctx)tell();return;
   }
   if(k.kind==='dial'){
     if(ev==='dialRotate'&&Number.isSafeInteger(Number(p.ticks))&&Number(p.ticks)){
       move(Number(p.ticks)%H.visible(config).length);
     }
     if(['dialDown','keyDownCord','keyDown'].includes(ev)){open(ctx,current());timer()}
     return;
   }
   if(ev==='keyDown'&&k.down===null){
     if(type==='selector')clearTimeout(back);
     k.down=clock();
     k.target=type==='selector'?current():H.resolve(config,k.choice.hold||k.choice.short);
     k.hold=setTimeout(()=>{k.armed=true;paint(k)},650);
     k.stale=setTimeout(()=>{cancel(k);paint(k);timer()},10000);
     return;
   }
   if(ev==='keyUp'&&k.down!==null){
     const ms=clock()-k.down,held=ms>=650,chosen=k.target;
     cancel(k);
     if(ms>=0&&ms<10000){
       if(held)open(ctx,chosen);
       else if(type==='direct')open(ctx,H.resolve(config,k.choice.short));
       else if(H.visible(config).length===1)open(ctx,current());
       else move(1);
     }
     paint(k);if(type==='selector')timer();
   }
 }
 return {receive,close};
}
if(typeof module!=='undefined')module.exports=controller;
