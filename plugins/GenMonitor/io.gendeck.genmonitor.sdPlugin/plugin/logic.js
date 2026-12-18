'use strict';
const GIB=2**30;
const valid=v=>Number.isFinite(v)&&v>=0;
const cap=(n,m=100)=>Math.max(0,Math.min(m,n));
const pct=n=>valid(n)?Math.round(cap(n))+'%':'—';
const fraction=(used,total)=>valid(used)&&valid(total)&&total>0?cap(used/total,1):null;
function compact(n,unit){
 if(!valid(n))return '—';
 if(unit==='M'&&n>0&&n<1)return Math.max(1,Math.round(n*1000))+'K';
 const decimal=(unit==='G'&&n<100)||(unit==='M'&&n<10);
 return (decimal?String(Number(n.toFixed(1))):String(Math.round(n)))+unit;
}
function settings(s){
 s=s||{};
 return {gpu:typeof s.gpu==='string'&&s.gpu.length<240?s.gpu:'',home:[0,1,2].includes(s.home)?s.home:0,back:[0,5,8,15,30].includes(s.back)?s.back:8};
}
function time(cpus){
 let sum=0,idle=0;
 for(const {times:t} of cpus){sum+=t.user+t.sys+t.nice+t.idle;idle+=t.idle}
 return {sum,idle,n:cpus.length};
}
function utilization(a,b){
 if(!a||!b||a.n!==b.n||b.sum<=a.sum||b.idle<a.idle)return null;
 return Math.round(cap(100*(1-(b.idle-a.idle)/(b.sum-a.sum))));
}
function identify(cards){
 const counts=new Map();
 return cards.map(c=>{
   const base=c.vendor+'-'+c.device+'-'+c.name.trim();
   const k=counts.get(base)||0;counts.set(base,k+1);
   return {...c,id:base+'-'+k};
 });
}
function select(cards,id){
 if(id)return cards.find(g=>g.id===id);
 return [...cards].sort((a,b)=>b.total-a.total)[0];
}
function collect(host,native,now){
 const stamp=native?.stamp*1000;
 const cpuTemp=valid(native?.cpuTemp)&&Math.abs(now-stamp)<20000?native.cpuTemp/10:null;
 return {cpu:host.cpu,ram:fraction(host.ramUsed,host.ramTotal),ramUsed:host.ramUsed,ramTotal:host.ramTotal,
  diskFree:host.free,diskTotal:host.total,drive:host.drive,cpuTemp,model:host.model,
  cards:identify(native?.cards||[]),rx:valid(native?.rx)?native.rx*8/1e6:null,tx:valid(native?.tx)?native.tx*8/1e6:null};
}
function track(history,snap,now){
 const entry={at:now,cpu:snap.cpu,ram:snap.ram===null?null:Math.round(snap.ram*100),
   cpuTemp:snap.cpuTemp,rx:snap.rx,tx:snap.tx,adapters:{}};
 for(const c of snap.cards)entry.adapters[c.id]={gpu:c.load,temp:c.temp/10};
 history.push(entry);
 while(history.length>61||history[0]?.at<=now-60000)history.shift();
}
function renderView(k,snap,history){
 if(!snap)return null;
 const card=select(snap.cards,k.prefs.gpu);
 const samples=key=>history.map(h=>{
    const v=['gpu','temp'].includes(key)?h.adapters[card?.id]?.[key]:h[key];
    return valid(v)?v:null;
 });
 const line=(label,color,v,key)=>{
  const n=valid(v)?cap(v):null;
  const peak=Math.max(0,...samples(key))/100;
  return {label,color,value:pct(n),ratio:n===null?null:n/100,peak,warn:n>=95?2:n>=80?1:0};
 };
 const mem=(label,color,used,total)=>{
   const ratio=fraction(used,total);
   return {label,color,value:valid(used)?compact(used/GIB,'G'):'—',ratio,warn:ratio>=.95?2:ratio>=.8?1:0};
 };
 const trend=(label,color,n,key,unit)=>({label,color,value:compact(n,unit),ratio:null,history:valid(n)?samples(key).slice(-26):null});
 let rows;
 if(k.page===1){
   rows=[valid(snap.cpuTemp)?trend('CPU','cpu',snap.cpuTemp,'cpuTemp','°C'):mem('RAM','ram',snap.ramUsed,snap.ramTotal),
     mem('VRAM','gpu',card?.used,card?.total),
     trend('GPU','gpu',valid(card?.temp)?card.temp/10:null,'temp','°C')];
 }else if(k.page===2){
   const ratio=fraction(snap.diskFree,snap.diskTotal);
   rows=[trend('↓ RX','rx',snap.rx,'rx','M'),trend('↑ TX','tx',snap.tx,'tx','M'),
     {label:snap.drive,color:'disk',value:valid(snap.diskFree)?compact(snap.diskFree/GIB,'G'):'—',ratio,
      warn:ratio===null?0:ratio<.05?2:ratio<.12?1:0}];
 }else{
   rows=[line('CPU','cpu',snap.cpu,'cpu'),line('RAM','ram',snap.ram===null?null:snap.ram*100,'ram'),line('GPU','gpu',card?.load,'gpu')];
 }
 return {rows,fixed:k.fixed};
}
module.exports={settings,collect,time,utilization,track,renderView,select,valid};
