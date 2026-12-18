'use strict';
const fs=require('node:fs');
const {draw}=require('../shared/draw');
for(const [name,title,content] of [
 ['GenServer','Servidor · seis vistas',`<p>Consulta Linux por SSH con una clave ya configurada. Al guardar se envía el lector de Python de este paquete a la entrada estándar de python3. No se instala nada en el servidor.</p>
<label>Alias de OpenSSH<input id="host" autocomplete="off" placeholder="mi-servidor"></label>
<p>Comprueba primero la conexión desde Windows. Deja el alias vacío para desactivar las consultas.</p>
<label>Vista inicial<select id="home"><option value="0">Servidor</option><option value="1">Docker</option><option value="2">Discos</option><option value="3">SAI</option><option value="4">Red</option><option value="5">Salud</option></select></label>
<label>Consulta<select id="interval"><option value="15">15 segundos</option><option value="30">30 segundos</option><option value="60">1 minuto</option><option value="120">2 minutos</option></select></label>`],
 ['GenMarkets','Mercados · lista y reloj',`<p>El reloj de Nueva York funciona sin conexión. Si eliges otros instrumentos se consultarán en Yahoo Finance. Las cotizaciones pueden llegar con retraso.</p>
<div id="assets"></div><label>Vista inicial<select id="home"></select></label>
<label>Rotación<select id="cycle"><option value="0">Manual</option><option value="10">Cada 10 s</option><option value="20">Cada 20 s</option><option value="30">Cada 30 s</option></select></label>
<label>Actualizar cada símbolo<select id="interval"><option value="60">1 minuto</option><option value="120">2 minutos</option><option value="300">5 minutos</option><option value="600">10 minutos</option></select></label>`]
]){
 const id='io.gendeck.'+name.toLowerCase(),dir='plugins/'+name+'/'+id+'.sdPlugin/';
 const server=name==='GenServer',icon='icons/key.png';
 const m={Name:name,Category:name,Icon:icon,CategoryIcon:icon,Description:server?'Monitor de Linux por OpenSSH.':'Cotizaciones indicativas y sesión ordinaria de Nueva York.',Version:'0.2.1',SDKVersion:3,Author:'Gen Suite',CodePathWin:'plugin/runtime.js',Nodejs:{Version:'20'},OS:[{Platform:'windows',MinimumVersion:'10'}],Software:{MinimumVersion:'3.10.188.226'},
 Actions:[{Name:title,UUID:id+'.panel',Icon:icon,Controllers:['Keypad'],PropertyInspectorPath:'settings.html',States:[{Image:icon,FontSize:'9',TitleAlignment:'bottom'}],Tooltip:'Toca para avanzar. Mantén 0,8 s y suelta para fijar o liberar.',SupportedInMultiActions:false,UserTitleEnabled:false,DisableAutomaticStates:true}]};
 fs.mkdirSync(dir+'icons',{recursive:true});
 fs.writeFileSync(dir+icon,draw(server?{title:'SERVIDOR',error:'AJUSTAR',footer:'SSH'}:{title:'MERCADOS',error:'NYSE',footer:'RELOJ'}));
 fs.writeFileSync(dir+'manifest.json',JSON.stringify(m,null,2)+'\n');
 fs.writeFileSync(dir+'settings.html',`<!doctype html><html lang="es"><meta charset="utf-8"><title>${name}</title>
<style>body{background:#20232b;color:#f5f8ff;font:13px/1.45 "Segoe UI",sans-serif;margin:12px}p{color:#c6d6e8;margin:6px 0}label{display:block;margin:5px 0}input,select,button{box-sizing:border-box;font:inherit;color:white;border:1px solid #495869;border-radius:5px;padding:5px;background:#141e2c}select,#host{width:100%}#assets{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:2px;background:#121923;padding:6px}button{background:#6cdcc1;color:#122535;padding:6px 14px;cursor:pointer}#status{color:#ffdc91}</style>
<h3>${name}</h3>${content}<p>Un toque para avanzar. Mantén 0,8 s y suelta para fijar o liberar la vista.</p>
<button id="save" disabled>Guardar</button> <span id="status"></span>
<script src="panel.js"></script></html>\n`);
}
