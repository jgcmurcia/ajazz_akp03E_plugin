'use strict';
// Catálogo compartido por el proceso del plugin, su panel y la guía interactiva.
const keys = {
  descanso: ['DESCANSO', 'Modo descanso', '#b69cff', 'Limita el volumen del reproductor al 5 % si está por encima de ese nivel. Pausa el robot si está limpiando. No programa la reanudación.',
    'M30 5 A26 26 0 1 0 59 35 A23 23 0 0 1 30 5 Z M47 6 v14 M40 13 h14 M57 22 v6 M54 25 h6'],
  enchufe: ['ENCHUFE', 'Enchufe', '#60e1b5', 'Enciende o apaga el interruptor o enchufe elegido.',
    'M21 5V21M43 5V21M11 21H53V29Q53 47 32 47Q11 47 11 29ZM32 47V59'],
  base: ['BASE', 'Robot a la base', '#78c6ff', 'Pide al robot que vuelva a su base salvo que ya esté allí o de camino.',
    'M16 12 V6 H48 V12 M53 36 A21 21 0 1 1 11 36 A21 21 0 1 1 53 36 Z M38 28 A6 6 0 1 1 26 28 A6 6 0 1 1 38 28 Z M20 44 Q32 54 44 44'],
  media: ['MEDIA', 'Reproducir o pausar', '#b8ee73', 'Alterna entre reproducción y pausa en un reproductor compatible con Home Assistant.',
    'M10 10 H54 Q59 10 59 15 V44 Q59 49 54 49 H10 Q5 49 5 44 V15 Q5 10 10 10 Z M21 57 H43 M21 21 L32 29 L21 37 Z M40 22 V36 M47 22 V36'],
  sai: ['SAI', 'SAI al móvil', '#ffbc65', 'Envía el estado del SAI, su carga y la tensión de batería a tu grupo de notificaciones. La carga no mide la salud de la batería.',
    'M23 13 H12 Q7 13 7 18 V47 Q7 52 12 52 H45 Q50 52 50 47 V40 M50 23 V18 Q50 13 45 13 H39 M58 25 V39 M32 6 L18 33 H32 L26 58 L43 28 H29 Z'],
  flujo: ['FLUJO', 'Ejecutar flujo · n8n', '#ff917f', 'Activa tu flujo de n8n con una petición POST al webhook configurado.',
    'M26 13 H56 V48 Q56 55 49 55 H14 Q8 55 8 49 V21 H17 V47 M17 35 V8 H37 V13 M26 24 H46 M26 34 H46 M26 44 H39'],
  luces: ['LUCES', 'Luces · brillo y encendido', '#ffe477', 'Gira para ajustar el brillo en pasos del 5 %. Pulsa para encender o apagar la luz.',
    'M24 46 C24 37 15 35 15 24 A17 17 0 1 1 49 24 C49 35 40 37 40 46 Z M25 53 H39 M29 60 H35 M5 24 H1 M59 24 H63 M11 7 L8 4 M53 7 L56 4'],
  prueba: ['PRUEBA', 'Prueba de conexión', '#7fe0de', 'Crea un aviso en la campana de Home Assistant sin actuar sobre ningún aparato.',
    'M57 32 A25 25 0 1 1 7 32 A25 25 0 1 1 57 32 Z M20 32 L29 41 L45 24']
};
function localBase(value) {
  try {
    const u = new URL(value.trim());
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.search || u.hash || u.pathname !== '/') return '';
    const h = u.hostname;
    const ip = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|127\.)\d/.test(h) && /^\d{1,3}(\.\d{1,3}){3}$/.test(h);
    if (!ip && !/^(?:localhost|[a-z0-9.-]+\.local)$/.test(h)) return '';
    return u.origin;
  } catch { return ''; }
}
function endpoint(value, key) {
  try {
    const u = new URL(value.trim());
    if (!localBase(u.origin) || u.username || u.password || u.search || u.hash) return '';
    const pattern = key === 'flujo' ? /^\/webhook\/[a-zA-Z0-9_-]{16,128}$/ : /^\/api\/webhook\/gendock_[a-f0-9]{48}$/;
    return pattern.test(u.pathname) ? u.href : '';
  } catch { return ''; }
}
function dockSocket(port, uuid, event, onMessage) {
  if (!/^\d{1,5}$/.test(String(port))) return;
  const ws = new WebSocket('ws://127.0.0.1:' + port);
  const send = obj => { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); };
  ws.onopen = () => send({uuid,event});
  ws.onmessage = e => {
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m && typeof m.event === 'string') onMessage(m);
  };
  return {ws,send};
}
function actionKey(action) {
  if (typeof action !== 'string' || !action.startsWith('io.gendeck.gendock.')) return '';
  const k = action.slice('io.gendeck.gendock.'.length);
  return Object.prototype.hasOwnProperty.call(keys,k) ? k : '';
}
function picture(k, label, tint) {
  const c = document.createElement('canvas');
  c.width = c.height = 144;
  const ctx = c.getContext('2d');
  const [name,,color,,path] = keys[k], ink = tint || color;
  const grad = ctx.createLinearGradient(0,0,0,144);
  grad.addColorStop(0,'#1c293b'); grad.addColorStop(1,'#0c1421');
  ctx.fillStyle=grad; ctx.fillRect(0,0,144,144);
  ctx.strokeStyle=ink; ctx.lineCap='round'; ctx.lineJoin='round';
  ctx.save(); ctx.translate(35,16); ctx.scale(1.16,1.16);
  ctx.lineWidth=4.5; ctx.stroke(new Path2D(path)); ctx.restore();
  ctx.fillStyle=label ? ink : '#f5f8ff'; ctx.font='bold 24px "DejaVu Sans", Arial, sans-serif'; ctx.textAlign='center';
  ctx.fillText(label || name,72,122,131);
  ctx.fillStyle=ink; ctx.fillRect(43,137,58,5);
  return c.toDataURL('image/png');
}
