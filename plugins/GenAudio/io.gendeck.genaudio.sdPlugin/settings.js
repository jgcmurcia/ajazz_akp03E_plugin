'use strict';
const el=id=>document.getElementById(id);
let socket,dirty=false,awaiting=false,latest;
function connectElgatoStreamDeckSocket(port,uuid,event,app,info){
 if(!/^\d{1,5}$/.test(String(port)))return;
 let a;try{a=typeof info==='string'?JSON.parse(info):info}catch{return}
 const ws=socket=new WebSocket('ws://127.0.0.1:'+port);
 function send(payload){if(ws.readyState===1)ws.send(JSON.stringify({event:'sendToPlugin',action:a.action,context:uuid,payload}))}
 function show(p){
  if(p?.type!=='devices')return;
  latest=p;
  const labels=p.items.map(x=>x.name+(x.iface&&!x.name.includes(x.iface)?' · '+x.iface:''));
  const name=id=>labels[p.items.findIndex(d=>d.id===id)]||'Sin asignar';
  el('diag').textContent=['Windows','Multimedia','Comunicaciones'].map((k,i)=>k+' → '+name(p.defaults[i])).join('  /  ');
  if(dirty&&!awaiting)return;
  for(let i=0;i<3;i++){
    const sel=el('device'+i),old=p.prefs.ids[i];
    sel.textContent='';
    const guess=p.matches[i];
    sel.add(new Option('Auto'+(old?'':guess==='amb'?' · varios dispositivos':guess==='gone'?' · sin conectar':guess?' · '+name(guess):''),''));
    p.items.forEach((v,j)=>sel.add(new Option(labels[j]+'  ['+v.id.replace(/\W/g,'').slice(-6)+']',v.id)));
    if(old&&!p.items.some(v=>v.id===old))sel.add(new Option('Asignación manual · sin conectar',old));
    sel.value=old;
  }
  el('step').value=String(p.prefs.step);el('comms').checked=p.prefs.comms;el('cap').value=p.prefs.cap;
  el('save').disabled=false;
  el('status').textContent=p.status==='fail'?'No se pudo iniciar el motor de audio.':p.status==='audio'?'Windows Audio no está disponible.':awaiting?'Ajustes aplicados.':p.items.length+' salidas detectadas en Windows.';
  awaiting=false;dirty=false;
 }
 document.oninput=()=>{dirty=true;el('status').textContent='Pulsa Guardar para aplicar los cambios.'};
 el('save').onclick=()=>{
   const ids=[0,1,2].map(i=>el('device'+i).value);
   const used=ids.filter(Boolean),cap=Number(el('cap').value);
   if(used.length!==new Set(used).size){el('status').textContent='Selecciona salidas distintas.';return}
   if(!Number.isInteger(cap)||cap<0||cap>99){el('status').textContent='Elige un tope de 1 a 99 o escribe 0 para desactivarlo.';return}
   awaiting=true;send({type:'update',prefs:{ids,cap,step:Number(el('step').value),comms:el('comms').checked}});
 };
 ws.onopen=()=>{ws.send(JSON.stringify({uuid,event}));send({type:'query'})};
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.event==='sendToPropertyInspector')show(m.payload)};
 ws.onclose=()=>{if(socket===ws){el('save').disabled=true;el('status').textContent='Selecciona de nuevo la acción.'}};
}
window.connectMiraBoxSDSocket=connectElgatoStreamDeckSocket;
