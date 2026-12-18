'use strict';
let link;
const active = new Map(), cooldown = new Map();
const sendImage = (state, label, color) => {
  if (active.get(state.ctx) !== state) return;
  link.send({event:'setImage',context:state.ctx,payload:{target:0,image:picture(state.key,label,color)}});
};
function feedback(s, text, color) {
  clearTimeout(s.fade);
  sendImage(s,text,color);
  if (text) s.fade = setTimeout(()=>sendImage(s),1400);
}
function remove(ctx) {
  const old = active.get(ctx);
  if (!old) return;
  active.delete(ctx);
  clearTimeout(old.fade); clearTimeout(old.flush);
  old.request?.abort();
}
function update(ctx,key,settings) {
  const url = endpoint(settings?.url,key);
  const old = active.get(ctx);
  if (old && old.key === key && old.url === url) return old;
  remove(ctx);
  const s = {ctx,key,url,count:0};
  active.set(ctx,s);
  sendImage(s);
  return s;
}
async function issue(s,cmd) {
  if (!s.url) { feedback(s,'AJUSTA','#ffbe65'); return; }
  if (s.request) return;
  const ctrl = s.request = new AbortController();
  const timeout = setTimeout(()=>ctrl.abort(),4500);
  try {
    const r = await fetch(s.url,{
      method:'POST',mode:'no-cors',credentials:'omit',cache:'no-store',redirect:'error',
      referrerPolicy:'no-referrer',signal:ctrl.signal,
      body:new URLSearchParams({cmd,source:'gendock'})
    });
    if (r.type !== 'opaque' && !r.ok) throw Error();
    // Una respuesta opaca no permite comprobar el estado de la automatización.
    feedback(s,'ENVÍO','#79ddff');
  } catch { feedback(s,'REVISAR','#ff957c'); }
  finally { clearTimeout(timeout); s.request=null; }
}
function rotate(s,n) {
  if (s.key !== 'luces' || !Number.isInteger(n) || !n) return;
  s.count = Math.max(-4,Math.min(4,s.count+n));
  clearTimeout(s.flush);
  // Agrupa los giros contiguos. Nunca repite solicitudes fallidas.
  s.flush = setTimeout(()=>{
    const delta = s.count;
    s.count = 0;
    if (delta) issue(s, (delta > 0 ? 'subir' : 'bajar')+Math.abs(delta));
  },180);
}
function receive(m) {
  const {event,context:ctx,payload:p={}} = m;
  if (!ctx || !p) return;
  if (['willDisappear','deleteAction'].includes(event)) { remove(ctx); return; }
  const key = actionKey(m.action) || (!m.action && active.get(ctx)?.key);
  if (!key) return;
  if (event === 'willAppear' || event === 'didReceiveSettings') {
    update(ctx,key,p.settings); return;
  }
  if (!['dialRotate','keyDown','dialDown','keyDownCord'].includes(event)) return;
  const s = active.get(ctx) || update(ctx,key,p.settings);
  if (key !== s.key) return;
  if (event === 'dialRotate') { rotate(s, Number(p.ticks)); return; }
  clearTimeout(s.flush); s.count = 0;
  const now=Date.now();
  if (now < (cooldown.get(key) || 0)) return;
  cooldown.set(key,now + (key === 'flujo' ? 10000 : 550));
  issue(s,key);
}
function connectElgatoStreamDeckSocket(port,uuid,event) {
  if (link) link.ws.close();
  for (const ctx of active.keys()) remove(ctx);
  link=dockSocket(port,uuid,event,receive);
  const thisLink=link;
  if (link) link.ws.onclose=()=>{
    if (link === thisLink) for (const ctx of active.keys()) remove(ctx);
  };
}
window.connectMiraBoxSDSocket=connectElgatoStreamDeckSocket;
