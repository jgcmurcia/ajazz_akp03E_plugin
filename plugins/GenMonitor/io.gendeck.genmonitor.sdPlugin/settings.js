'use strict';
const el=id=>document.getElementById(id);
const show=(id,t)=>{if(el(id).textContent!==t)el(id).textContent=t};
const valid=x=>Number.isFinite(x)&&x>=0;
const fmt=(x,u='',d=0)=>valid(x)?x.toFixed(d).replace('.',',')+u:'—';
const gib=v=>fmt(valid(v)?v/2**30:null,'',1);
const mem=(x,y)=>gib(x)+' / '+gib(y)+' GiB';
let socket;
function connectElgatoStreamDeckSocket(port,uuid,event,app,info){
 if(!/^\d{1,5}$/.test(String(port)))return;
 let a;try{a=typeof info==='string'?JSON.parse(info):info}catch{return}
 const ws=socket=new WebSocket('ws://127.0.0.1:'+port);
 const send=p=>{if(ws.readyState===1)ws.send(JSON.stringify({event:'sendToPlugin',action:a.action,context:uuid,payload:p}))};
 let dirty=false,waiting=null,cache='';
 function render(p){
   if(p?.type!=='monitor')return;
   const s=p.snap,cards=s?.cards||[],prefs=p.prefs;
   if(waiting&&prefs.gpu===waiting.gpu&&prefs.home===waiting.home&&prefs.back===waiting.back){
      dirty=false;waiting=null;show('status','Ajustes aplicados.');
   }
   if(!dirty&&!waiting){
     const key=JSON.stringify([prefs,cards.map(x=>x.id)]);
     if(key!==cache){
       cache=key;
       const sel=el('card');sel.textContent='';sel.add(new Option('Automática',''));
       cards.forEach((g,i)=>sel.add(new Option((i+1)+' · '+g.name+' · '+gib(g.total)+' GiB',g.id)));
       if(prefs.gpu&&!cards.some(g=>g.id===prefs.gpu))sel.add(new Option('GPU seleccionada no disponible',prefs.gpu));
       sel.value=prefs.gpu;el('home').value=prefs.home;el('back').value=prefs.back;
     }
     el('save').disabled=false;
     if(el('status').textContent==='Conectando…')show('status','Conectado a AJAZZ.');
   }
   if(!s)return;
   const g=cards.find(x=>x.id===p.selected);
   show('cpu',(s.model||'CPU')+' · '+fmt(s.cpu,'%')+(valid(s.cpuTemp)?' · '+fmt(s.cpuTemp,' °C',1):''));
   show('ram','RAM   '+mem(s.ramUsed,s.ramTotal));
   show('gpu',g?g.name+' · '+fmt(g.load,'%')+(valid(g.temp)?' · '+fmt(g.temp/10,' °C',1):''):'Sin GPU disponible');
   show('vram',g?'VRAM   '+mem(g.used,g.total)+(valid(g.fan)?' · '+fmt(g.fan,' rpm'):''):'');
   show('net','↓ '+fmt(s.rx,' Mb/s',2)+'     ↑ '+fmt(s.tx,' Mb/s',2));
   show('disk',s.drive+'   '+mem(s.diskFree,s.diskTotal)+' libres');
   const notes=[];
   if(!p.available)notes.push('El lector de GPU y red no responde. Se reintentará automáticamente.');
   else if(!g)notes.push('Prueba la selección automática de GPU.');
   else if(!valid(g.load))notes.push('Esperando los contadores de GPU de Windows.');
   if(g&&!valid(g.temp))notes.push('El controlador no ha facilitado la temperatura de la GPU.');
   if(!valid(s.cpuTemp))notes.push('Para ver los °C de la CPU puedes activar la memoria compartida de HWiNFO en °C.');
   show('note',notes.join(' '));
 }
 el('config').onchange=()=>{dirty=true;waiting=null;el('save').disabled=false;show('status','Cambios sin guardar.')};
 el('config').onsubmit=e=>{
   e.preventDefault();
   waiting={gpu:el('card').value,home:Number(el('home').value),back:Number(el('back').value)};
   show('status','Guardando…');send({type:'update',prefs:waiting});
 };
 ws.onopen=()=>{ws.send(JSON.stringify({uuid,event}));send({type:'query'})};
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.event==='sendToPropertyInspector')render(m.payload)};
 ws.onclose=()=>{if(socket===ws){el('save').disabled=true;show('status','Vuelve a seleccionar la tecla.')}};
}
window.connectMiraBoxSDSocket=connectElgatoStreamDeckSocket;
