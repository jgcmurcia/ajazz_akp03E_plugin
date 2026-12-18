'use strict';
const byId=id=>document.getElementById(id);
let conn;
function connectElgatoStreamDeckSocket(port, uuid, event, app, info) {
  let data;
  try { data=typeof info === 'string'? JSON.parse(info):info; } catch { return; }
  const key=actionKey(data?.action);
  if (!key) return;
  if (conn) conn.ws.close();
  byId('name').textContent=keys[key][1];
  byId('desc').textContent=keys[key][3];
  byId('label').textContent=key==='flujo'?'URL local de producción de n8n · POST':'URL privada del webhook de Home Assistant';
  const field=byId('url'), status=t=>byId('status').textContent=t;
  field.placeholder=key==='flujo'?'http://IP:5678/webhook/…':'Pega la URL que genera GenDock.html';
  let dirty=false;
  const show=cfg=>{
    if (dirty) return;
    field.value=endpoint(cfg?.url,key);
    status(field.value?'Vinculado.':'Falta la URL local.');
  };
  show(data.payload?.settings);
  const channel=conn=dockSocket(port,uuid,event,m=>{
    if (m.event==='didReceiveSettings') show(m.payload?.settings);
  });
  if (!channel) return;
  channel.ws.addEventListener('open',()=> {
    byId('save').disabled=byId('clear').disabled=false;
    channel.send({event:'getSettings',context:uuid});
  });
  channel.ws.onclose=()=>{
    if (conn!==channel) return;
    byId('save').disabled=byId('clear').disabled=true;
    status('Vuelve a seleccionar la tecla.');
  };
  field.oninput=()=>{dirty=true;status('Pulsa Guardar para aplicar.');};
  function save(url) {
    if (channel.ws.readyState !== 1) return;
    field.value=url;
    dirty=false;
    channel.send({event:'setSettings',context:uuid,payload:{url}});
    status(url?'Configuración enviada.':'URL eliminada.');
  }
  document.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    const url=endpoint(field.value,key);
    if (!url) return status(key==='flujo'?'Usa IP local y /webhook/ con un ID de 16 a 128 letras, números, guiones o guiones bajos.':'Pega la URL completa de Home Assistant que genera GenDock.html.');
    save(url);
  };
  byId('clear').onclick=()=>save('');
}
window.connectMiraBoxSDSocket=connectElgatoStreamDeckSocket;
