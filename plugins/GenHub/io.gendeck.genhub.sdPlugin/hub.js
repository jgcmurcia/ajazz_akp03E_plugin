/* GenHub · modelo compartido entre el editor y la tecla. */
'use strict';
const Hub=(()=>{
 const home='', prefix='io.gendeck.genhub.',limit=64;
 const choices=['selector','dial','direct'];
 function kind(action){
   if(typeof action==='string'&&action.startsWith(prefix)&&choices.includes(action.slice(prefix.length)))return action.slice(prefix.length);
   return '';
 }
 function url(value){
   const raw=typeof value==='string'?value.trim():'';
   if(!/^https?:\/\//i.test(raw)||raw.length>640||/[\u0000-\u0020\\<>"|?]/.test(raw))return '';
   try{
     const u=new URL(raw);
     if(!u.hostname||u.username||u.password||u.search||u.href.length>640)return '';
     const path=decodeURIComponent(u.pathname+u.hash);
     if(/(?:^|\/)(?:webhook(?:-test)?|logout|signout|log_out|sign_out)(?:\/|$)|(?:token|pass(?:word)?|api[_-]?key|secret|access_code)\s*[=:]|[\u0000-\u001f]/i.test(path))return '';
     return u.href;
   }catch{return ''}
 }
 function title(name){
   return typeof name==='string'?name.replace(/[<>|\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,44):'';
 }
 function one(row){
   const name=title(row?.name),link=url(row?.url);
   return name&&link?{name,url:link,fav:row.fav===true}:null;
 }
 function list(rows,exclude=''){
   const found=new Set([exclude]),result=[];
   if(Array.isArray(rows))for(const r of rows){
     const x=one(r);
     if(!x||found.has(x.url))continue;
     result.push(x);found.add(x.url);
     if(result.length>=limit)break;
   }
   return result;
 }
 function clean(s){
   const panel=url(s?.panel)||home;
   return {panel,items:list(s?.items,panel),favorites:s?.favorites===true,back:s?.back!==false};
 }
 function all(s){return [{name:s.panel?'Heimdall':'Ajustar',url:s.panel,fav:false,panel:true},...s.items]}
 function visible(s){return all(s).filter(a=>a.panel||!s.favorites||a.fav)}
 function choice(s){
   const ref=(key,def)=>{const a=s?.[key];return a==null?def:a==='@home'||a===''?a:url(a)};
   return {short:ref('short','@home'),hold:ref('hold','')};
 }
 function resolve(s,ref){return ref==='@home'?all(s)[0]:s.items.find(t=>t.url===ref)}
 function serialize(rows){return rows.map(x=>(x.fav?'★ ':'')+x.name+' | '+x.url).join('\n')}
 function lines(txt){
   const rows=[],bad=[];
   for(const [i,t] of String(txt).split(/\r?\n/).entries()){
     let v=t.trim();if(!v)continue;
     const fav=/^[*★]/.test(v);if(fav)v=v.slice(1).trim();
     const pieces=v.split('|'),link=url(pieces[pieces.length-1]);
     if(!link||pieces.length>2){bad.push(i+1);continue}
     const item=one({name:pieces.length===1?new URL(link).hostname:pieces[0],url:link,fav});
     if(item)rows.push(item);else bad.push(i+1);
   }
   return {rows,bad};
 }
 function merge(current,incoming,panel){
   const rows=list(current,panel),seen=new Set(rows.map(it=>it.url));let added=0,omitted=0;
   for(const r of incoming){
     const item=one(r);
     if(!item||item.url===panel||seen.has(item.url)||rows.length>=limit){omitted++;continue}
     seen.add(item.url);rows.push(item);added++;
   }
   return {rows,added,omitted};
 }
 function cards(root,panel){
   const items=[];let skipped=0;
   const nodes=root.querySelectorAll('.item-container');
   for(const box of nodes){
     const card=box.querySelector('.item')||box;
     const a=card.querySelector('a.link[href]')||card.querySelector('.link a[href]');
     if(!a){skipped++;continue}
     let dest=(a.getAttribute('href')||'').trim();
     if(/^\/(?!\/)/.test(dest)&&url(panel))dest=new URL(panel).origin+dest;
     if(dest.startsWith('//')&&url(panel))dest=new URL(panel).protocol+dest;
     const link=url(dest);
     if(!link||link===panel){skipped++;continue}
     const label=box.getAttribute('data-name')||card.querySelector('.title')?.textContent||
       a.getAttribute('title')||a.getAttribute('aria-label')||new URL(link).hostname;
     const star=card.querySelector('[class*="-favorite"]');
     const fav=!!star&&(star.getAttribute('aria-pressed')==='true'||star.textContent.trim()==='★');
     const row=one({name:label,url:link,fav});
     if(row)items.push(row);else skipped++;
   }
   return {items,skipped};
 }
 function html(source,panel){
   if(typeof source!=='string'||source.length>8*1024*1024)throw Error('El HTML supera 8 MB.');
   // El contenido del template no se inserta en la página. Solo se leen textos y atributos.
   const template=document.createElement('template');template.innerHTML=source;
   return cards(template.content,panel);
 }
 function socket(port,uuid,event,receive,ready,closed){
   if(!/^\d{1,5}$/.test(String(port))||+port<1||+port>65535||!uuid||!['registerPlugin','registerPropertyInspector'].includes(event))return;
   const ws=new WebSocket('ws://127.0.0.1:'+port);
   const send=o=>{if(ws.readyState===1)ws.send(JSON.stringify(o))};
   ws.onopen=()=>{send({event,uuid});ready?.(send)};
   ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch{return}if(m&&typeof m.event==='string')receive(m)};
   ws.onclose=()=>closed?.();
   return {ws,send};
 }
 return {home,prefix,limit,kind,url,title,one,list,clean,all,visible,choice,resolve,serialize,lines,merge,cards,html,socket};
})();
if(typeof module!=='undefined')module.exports=Hub;
