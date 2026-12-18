'use strict';
const targets=['altavoz','diadema','auxiliar'];
function settings(s={}){
 const ids=targets.map((k,i)=>typeof s.ids?.[i]==='string'?s.ids[i]:'');
 const cap=Number(s.cap);
 return {ids,cap:Number.isInteger(cap)&&cap>=1&&cap<=99?cap:0,comms:s.comms!==false,step:[1,2,3,5].includes(s.step)?s.step:2};
}
function classify(e) {
 const a=(e.name+' '+e.iface).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 if(/\b(in ear|earbuds|iem|usb dac|aux)\b/.test(a))return 2;
 if(/\b(headset|auriculares|cascos|headphones)\b/.test(a))return 1;
 if(/\b(altavoces|speakers|altavoz)\b/.test(a)&&!/\b(hdmi|digital|display|virtual|streaming|nvidia|amd)\b/.test(a))return 0;
 return -1;
}
function mapped(snapshot,s){
 const used=s.ids.filter(Boolean);
 return s.ids.map((id,i)=>{
   const hits=snapshot.items.filter(e=>id?e.id===id:!used.includes(e.id)&&classify(e)===i);
   if(hits.length>1 || (id && used.indexOf(id)!==used.lastIndexOf(id)))return {idx:i,state:'amb'};
   if(!hits.length)return {idx:i,state:'gone'};
   const dev=hits[0];return {idx:i,state:dev.id===snapshot.defaults[0]?'on':'off',dev};
 });
}
class Levels{
 constructor(){this.recent=new Map()}
 update(items,now){
   const ids=new Set(items.map(x=>x.id));
   for(const id of this.recent.keys())if(!ids.has(id))this.recent.delete(id);
   for(const e of items){
     if(e.mute===1||e.vol===0||e.peak<0){this.recent.delete(e.id);continue;}
     if(e.peak>=12){
       const level=Math.min(6,Math.max(1,Math.floor(1+1.35*Math.log10(e.peak/12))));
       this.recent.set(e.id,{level,time:now});
     }
   }
 }
 get(e,now){
   if(e.mute===1||e.vol===0)return 0;
   const hit=this.recent.get(e.id);
   if(!hit || now-hit.time>=600)return e.peak<0?-1:0;
   return now-hit.time>=300?1:hit.level;
 }
}
function view(action,snapshot,s,levels,now){
 if(!snapshot)return {message:'wait'};
 if(snapshot.status==='audio')return {message:'audio'};
 if(snapshot.status==='fail')return {message:'fail'};
 const all=mapped(snapshot,s);
 let rows=all;
 if(action==='volumen'){
   const def=snapshot.items.find(d=>d.id===snapshot.defaults[0]);
   if(!def)return {message:'empty'};
   rows=[all.find(r=>r.state==='on')||{idx:3,dev:def,state:'on'}];
 }else if(targets.includes(action))rows=[all[targets.indexOf(action)]];
 return {rows:rows.map(({idx,state,dev})=>({idx,state,value:dev?.mute===1?-2:dev?.vol,signal:dev?levels.get(dev,now):0}))};
}
function choose(action,snapshot,s,ticks=null){
 if(!snapshot||['audio','fail'].includes(snapshot.status))return {error:'audio'};
 const all=mapped(snapshot,s),def=snapshot.defaults[0];
 if(action==='volumen'){
  if(!def||!snapshot.items.some(e=>e.id===def))return {error:'empty'};
  if(ticks===null)return {op:'M',id:def,value:0};
  if(!Number.isInteger(ticks)||!ticks)return null;
  return {op:ticks>0?'+':'-',id:def,value:Math.min(10,Math.abs(ticks)*s.step)};
 }
 if(ticks!==null)return null;
 let row;
 if(action==='panel'){
  const ready=all.filter(r=>r.dev);
  if(!ready.length)return {error:all.some(r=>r.state==='amb')?'amb':'missing'};
  const i=ready.findIndex(r=>r.dev.id===def);
  row=ready[(i+1)%ready.length];
 }else row=all[targets.indexOf(action)];
 if(!row?.dev)return {error:row?.state==='amb'?'amb':'missing'};
 const roles=s.comms?3:2;
 if(snapshot.defaults.slice(0,roles).every(d=>d===row.dev.id))return null;
 return {op:s.comms?'C':'S',value:row.idx===2?s.cap:0,id:row.dev.id};
}
function wire(cmd){
 if(!cmd || !'SCM+-'.includes(cmd.op)||cmd.op.length!==1||!Number.isInteger(cmd.value)||cmd.value<0||cmd.value>99||!cmd.id||cmd.id.length>511)throw Error('Orden no admitida');
 return cmd.op+String(cmd.value).padStart(2,'0')+Buffer.from(cmd.id,'utf16le').toString('hex');
}
module.exports={targets,settings,classify,mapped,Levels,view,choose,wire};
