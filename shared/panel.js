'use strict';
const el=id=>document.getElementById(id);
const market=!!el('cycle');
const labels={'GC=F':'Oro · futuros','SI=F':'Plata · futuros','BTC-USD':'Bitcoin','BNB-USD':'BNB','HBAR-USD':'Hedera','EURUSD=X':'EUR/USD','^IXIC':'Nasdaq Composite','^GSPC':'S&P 500','NYSE':'Sesión de Nueva York'};
const statusText=m=>{el('status').textContent=m};
const list=()=>Array.from(document.querySelectorAll('input:checked')).map(x=>x.value);
function options(previous){
 const select=el('home');
 select.textContent='';
 for(const key of list())select.add(new Option(labels[key],key));
 if(list().includes(previous))select.value=previous;
}
if(market)for(const [id,title] of Object.entries(labels)){
 const l=document.createElement('label'),x=document.createElement('input');
 x.type='checkbox';x.value=id;x.checked=id==='NYSE';x.onchange=()=>options(el('home').value);
 l.append(x,title);el('assets').append(l);
}
function connectElgatoStreamDeckSocket(port,uuid,event,app,info){
 if(!/^\d{1,5}$/.test(String(port)))return;
 let a;try{a=typeof info==='string'?JSON.parse(info):info}catch{return}
 const ws=new WebSocket('ws://127.0.0.1:'+port);
 const send=(event,payload)=>{if(ws.readyState===1)ws.send(JSON.stringify({event,uuid,context:uuid,payload}))};
 let dirty=false;
 function fill(v={}){
   if(dirty)return;
   el('interval').value=v.interval||(market?120:30);
   if(market){
     const keys=Array.isArray(v.items)&&v.items.length?v.items:['NYSE'];
     for(const x of document.querySelectorAll('input'))x.checked=keys.includes(x.value);
     el('cycle').value=v.cycle||0;options(keys[v.home||0]);
   }else{el('host').value=v.host||'';el('home').value=v.home||0}
 }
 fill(a?.payload?.settings);
 ws.onopen=()=>{ws.send(JSON.stringify({uuid,event}));send('getSettings');el('save').disabled=false};
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m.event==='didReceiveSettings')fill(m.payload?.settings)};
 ws.onclose=()=>{el('save').disabled=true;statusText('Vuelve a seleccionar la tecla.')};
 document.oninput=()=>{dirty=true;statusText('Cambios sin guardar.')};
 el('save').onclick=()=>{
   const p={interval:+el('interval').value};
   if(market){
     p.items=list();if(!p.items.length)return statusText('Marca una vista como mínimo.');
     p.home=Math.max(0,p.items.indexOf(el('home').value));p.cycle=+el('cycle').value;
   }else{
     p.host=el('host').value.trim();p.home=+el('home').value;
     if(p.host&&!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$/.test(p.host))return statusText('Escribe solo un alias SSH, sin usuario ni espacios.');
   }
   send('setSettings',p);dirty=false;statusText('Ajustes enviados a AJAZZ.');
 };
}
window.connectMiraBoxSDSocket=connectElgatoStreamDeckSocket;
