'use strict';
const by=id=>document.getElementById(id);
const display=(id,msg)=>{by(id).textContent=msg};
const status=msg=>display('status',msg);
const standalone=document.documentElement.hasAttribute('data-offline');
let rows=[],mode='',channel,post,dirty=false,waiting=false,bound=false,loadedKey='',watchdog;
function values(){return {panel:by('panel').value,items:rows,back:by('back').checked,favorites:by('favorites').checked}}
function pair(){return {short:by('short').value||'@home',hold:by('hold').value||''}}
function menu(selected){
 if(mode!=='direct')return;
 const options=Hub.clean(values()).items;
 for(const id of ['short','hold']){
   const sel=by(id),ref=selected[id];sel.textContent='';
   if(id==='hold')sel.add(new Option('Sin segundo acceso',''));
   sel.add(new Option('Heimdall','@home'));
   for(const it of options)sel.add(new Option(it.name,it.url));
   if(ref&&ref!=='@home'&&!options.some(r=>r.url===ref))sel.add(new Option('Enlace anterior eliminado',ref));
   sel.value=ref;
 }
}
function info(){
 const c=Hub.clean(values());
 display('count',rows.length+' / '+Hub.limit);
 display('info','Selector   ·   Heimdall + '+(Hub.visible(c).length-1)+' servicios   ·   '+rows.filter(t=>t.fav).length+' favoritos');
 by('add').disabled=rows.length>=Hub.limit;
}
function change(){
 dirty=true;waiting=false;clearTimeout(watchdog);by('download').hidden=true;
 status(standalone?'Revisa la lista y pulsa Copiar lista.':'Cambios sin guardar.');info();
}
function render(selected=pair()){
 const box=by('items');box.textContent='';
 rows.forEach((item,i)=>{
   const div=document.createElement('div'),line=document.createElement('div');
   div.className='item';line.className='title';div.append(line);
   function button(label,title,fn){
     const b=document.createElement('button');b.textContent=label;b.title=title;b.setAttribute('aria-label',title);
     b.onclick=fn;line.append(b);return b;
   }
   const star=button(item.fav?'★':'☆','Cambiar favorito',()=>{item.fav=!item.fav;change();render()});
   if(item.fav)star.className='on';
   star.setAttribute('aria-pressed',String(item.fav));
   const input=(key,placeholder,parent)=>{
     const x=document.createElement('input');x.value=item[key];x.placeholder=placeholder;x.spellcheck=false;x.autocomplete='off';
     x.setAttribute('aria-label',placeholder+' '+(i+1));x.maxLength=key==='name'?44:640;
     x.oninput=()=>{item[key]=x.value;change()};
     x.onchange=()=>{
        const before=pair(),old=x.defaultValue;
        if(key==='url'&&Hub.url(item.url)){
          for(const k of ['short','hold'])if(before[k]&&before[k]===Hub.url(old))before[k]=Hub.url(item.url);
        }
        x.defaultValue=x.value;menu(before);
     };
     x.defaultValue=item[key];parent.append(x);return x;
   };
   input('name','Nombre',line);
   for(const step of [-1,1]){
     const j=i+step;
     const b=button(step<0?'↑':'↓',step<0?'Subir':'Bajar',()=>{
       if(j<0||j>=rows.length)return;
       [rows[i],rows[j]]=[rows[j],rows[i]];change();render();
     });
     b.disabled=j<0||j>=rows.length;
   }
   button('×','Quitar de la lista',()=>{rows.splice(i,1);change();render()});
   input('url','https://…',div).className='addr';box.append(div);
 });
 menu(selected);info();
}
function load(config,choice){
 const prefs=Hub.clean(config);
 by('panel').value=prefs.panel;
 by('back').checked=prefs.back;by('favorites').checked=prefs.favorites;
 rows=prefs.items;render(Hub.choice(choice));
 dirty=false;waiting=false;
}
function checked(){
 const request=values(),panel=Hub.url(request.panel);
 if(!panel&&!standalone){status('Revisa la dirección de Heimdall. Usa http:// o https:// sin claves ni parámetros.');return}
 if(rows.length>Hub.limit){status('Máximo de 64 servicios.');return}
 const set=new Set([panel]);
 for(const [i,it] of rows.entries()){
   const row=Hub.one(it);
   if(!row||set.has(row.url)){
     status('Servicio '+(i+1)+(row?' repetido.':' sin nombre o con una dirección no válida.'));
     by('items').children[i]?.scrollIntoView?.({block:'center'});return;
   }
   set.add(row.url);
 }
 const clean=Hub.clean(request);
 if(mode==='direct'&&(!Hub.resolve(clean,pair().short)||(pair().hold&&!Hub.resolve(clean,pair().hold)))){
   status('Elige otro enlace para el acceso doble.');return;
 }
 return clean;
}
function addMany(incoming,skipped=0){
 if(!incoming.length)return status('No se encontraron tarjetas válidas. Prueba con el HTML guardado o añade las URL a mano.');
 if(!checkedForImport())return;
 const result=Hub.merge(rows,incoming,Hub.url(by('panel').value));
 rows=result.rows;change();render();
 const note='Añadidos '+result.added+' · Omitidos '+(result.omitted+skipped)+'. Revisa las URL.';
 display('result',note);status(note);
}
function checkedForImport(){
 if(!standalone&&!Hub.url(by('panel').value)||Hub.list(rows,Hub.url(by('panel').value)).length!==rows.length){
   status('Completa o quita las filas vacías, duplicadas o incorrectas antes de importar.');return false;
 }
 return true;
}
function interpret(source){
 try{
   const result=Hub.html(source,Hub.url(by('panel').value));
   addMany(result.items,result.skipped);
 }catch(e){status(e.message||'No se pudo leer el HTML.')}
}
function textImport(){
 const {rows:items,bad}=Hub.lines(by('drop').value);
 if(bad.length){status('Revisa la línea '+bad[0]+'. Usa Nombre | https://servidor/');return}
 if(checkedForImport()){addMany(items);by('drop').value=''}
}
by('drop').onpaste=e=>{
 const raw=e.clipboardData?.getData('text/html')||'';
 if(raw.includes('item-container')){
   e.preventDefault();interpret(raw);return;
 }
 const txt=e.clipboardData?.getData('text/plain')||'';
 if(raw&&txt&&!txt.includes('://')){e.preventDefault();status('No llegaron las tarjetas. Usa Elegir HTML.')}
};
by('apply').onclick=textImport;
by('html').onclick=()=>by('file').click();
by('file').onchange=async()=>{
 const file=by('file').files[0];by('file').value='';
 if(!file)return;
 if(file.size>8*1024*1024)return status('Elige un HTML de menos de 8 MB.');
 try{interpret(await file.text())}catch{status('No se pudo abrir el archivo.')}
};
by('add').onclick=()=>{
 if(rows.length>=Hub.limit)return;
 rows.unshift({name:'',url:'',fav:true});change();render();
 by('items').querySelector('input')?.focus();
};
let erase=0;
by('remove').onclick=()=>{
 if(Date.now()>erase){erase=Date.now()+3500;status('Pulsa Vaciar lista otra vez para confirmar.');return}
 erase=0;rows=[];change();render();
};
function copy(){
 const cfg=checked();if(!cfg)return;
 if(!cfg.items.length)return status('Agrega algún servicio antes de copiar.');
 const out=by('download');out.hidden=false;out.value=Hub.serialize(cfg.items);
 out.focus();out.select();
 let ok=false;try{ok=document.execCommand('copy')}catch{}
 status(ok?'Lista copiada. Pégala en el cuadro de importación y pulsa Añadir texto.':'Pulsa Ctrl + C para copiar el texto seleccionado.');
}
by('copy').onclick=copy;
by('panel').oninput=change;
for(const k of ['short','hold','back','favorites'])by(k).onchange=change;
by('save').onclick=()=>{
 if(standalone)return copy();
 const config=checked();if(!config||!post||!bound)return;
 waiting=true;status('Guardando…');
 post({type:'save',config,choice:pair()});
 clearTimeout(watchdog);
 watchdog=setTimeout(()=>{if(waiting){waiting=false;status('No hay confirmación. Vuelve a seleccionar la tecla.')}},3500);
};
function connectElgatoStreamDeckSocket(port,uuid,event,app,actionInfo){
 if(standalone)return;
 let a;try{a=typeof actionInfo==='string'?JSON.parse(actionInfo):actionInfo}catch{return}
 mode=Hub.kind(a?.action);if(!mode)return;
 channel?.ws.close();clearTimeout(watchdog);bound=false;loadedKey='';by('save').disabled=true;
 by('pair').hidden=mode!=='direct';
 display('tip',mode==='direct'?'Elige las dos acciones de esta tecla. La lista de servicios es común a todo GenHub.':
 mode==='dial'?'Coloca también Servicios · selector en una tecla. Gira esta ruleta para elegir y pulsa para abrir.':
 'Toca para pasar. Mantén hasta ver ABRIR y suelta para abrir. Con solo Heimdall basta un toque.');
 load(null,a.payload?.settings);
 status('Leyendo ajustes…');
 const session=channel=Hub.socket(port,uuid,event,m=>{
   if(channel!==session||m.event!=='sendToPropertyInspector'||m.payload?.type!=='state')return;
   const p=m.payload;
   display('route','Ahora en el selector · '+p.current);
   bound=true;by('save').disabled=false;
   const key=JSON.stringify([p.config,p.choice]);
   if((!dirty&&key!==loadedKey)||(p.ack&&waiting)){
     load(p.config,p.choice);loadedKey=key;clearTimeout(watchdog);
     status(p.ack?'Ajustes enviados a AJAZZ.':'Lista compartida de GenHub.');
   }
 },send=>{
   post=payload=>send({event:'sendToPlugin',action:a.action,context:uuid,payload});
   post({type:'query'});
   setTimeout(()=>{if(!bound&&session===channel)post({type:'query'})},600);
 },()=>{if(channel===session){bound=false;by('save').disabled=true;status('Vuelve a seleccionar la tecla.')}});
}
window.connectMiraBoxSDSocket=connectElgatoStreamDeckSocket;
if(standalone){
 by('standalone').hidden=false;by('save').textContent='Copiar lista';by('save').disabled=false;
 by('back').parentElement.parentElement.hidden=true;by('info').hidden=true;
 display('foot','Solo se copia la lista de nombres, estrellas y direcciones. Configura la dirección de Heimdall y el retorno automático en AJAZZ.');
 load(null,null);status('Importación local. No se envían datos a Internet.');
}
