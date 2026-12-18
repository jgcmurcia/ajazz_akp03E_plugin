'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {Path2D,createCanvas}=require('@napi-rs/canvas');
const root=path.resolve(__dirname,'../io.gendeck.genhub.sdPlugin/');
const read=name=>fs.readFileSync(root+'/'+name,'utf8');
const fixture=fs.readFileSync(__dirname+'/example.html','utf8');
function parse(source){
 const data=execFileSync('python3',[__dirname+'/dom.py'],{input:source});
 return new Element(JSON.parse(data));
}
class Element{
 constructor({tag,attrs,text,kids}={}){
   this.tag=tag;this.attrs=attrs||{};this.children=(kids||[]).map(t=>new Element(t));
   this.val=text||'';this.value='';this.checked=false;
   for(const e of this.children)e.parentElement=this;
 }
 get textContent(){return this.val+this.children.map(c=>c.textContent).join('')}
 set textContent(t){this.val=t;this.children=[]}
 set innerHTML(t){assert.equal(this.tag,'template');this.content=parse(t)}
 focus(){} select(){} add(opt){this.children.push(opt)}
 append(node){this.children.push(node)}
 hasAttribute(key){return key in this.attrs}
 getAttribute(key){return this.attrs[key]}
 setAttribute(key,v){this.attrs[key]=v}
 tree(){return [this,...this.children.flatMap(n=>n.tree())]}
 querySelectorAll(selector){
   if(selector==='.link a[href]')return [];
   return this.tree().filter(e=>{
     if(selector==='[class*="-favorite"]')return (e.attrs.class||'').includes('-favorite');if(selector==='input')return e.tag==='input';
     if(selector==='a.link[href]')return e.tag==='a'&&e.hasAttribute('href')&&e.attrs.class==='link';
     return (e.attrs.class||'').split(' ').includes(selector.slice(1));
   });
 }
 querySelector(q){return this.querySelectorAll(q)[0]}
}
const waiting=[],sent=[];
let plugin,editor;
function runtime(isPlugin,offline=false){
 const documentElement=parse(offline?fs.readFileSync(root+'/../../../helpers/GenHub.html','utf8'):read(isPlugin?'index.html':'settings.html'));
 const el=id=>documentElement.tree().find(t=>t.attrs.id===id);
 class WS{
  constructor(uri){assert.equal(uri,'ws://127.0.0.1:19001');this.readyState=1;waiting.push(()=>this.onopen());if(isPlugin)plugin=this;else editor=this}
  send(text){
   const msg=JSON.parse(text);sent.push(msg);
   if(msg.event==='getGlobalSettings')waiting.push(()=>plugin.onmessage({data:JSON.stringify({event:'didReceiveGlobalSettings',payload:{settings:{}}})}));
   if(msg.event==='sendToPlugin')waiting.push(()=>plugin.onmessage({data:text}));
   if(msg.event==='sendToPropertyInspector')waiting.push(()=>editor.onmessage({data:text}));
  }
 }
 const ctx={URL,console,performance,setTimeout,clearTimeout,WebSocket:WS,window:{},Path2D,
  Option:class{constructor(name,value){this.name=name;this.value=value}},
  document:{documentElement,getElementById:el,createElement:tag=>tag==='canvas'?createCanvas(144,144):new Element({tag})}};
 ctx.window=ctx;vm.createContext(ctx);
 for(const script of documentElement.tree().filter(t=>t.tag==='script'))vm.runInContext(offline?script.textContent:read(script.attrs.src),ctx);
 return {el,ctx};
}
function flush(){let n=0;while(waiting.length){assert.ok(n++<40);waiting.shift()()}}
const main=runtime(true),pi=runtime(false);
const action='io.gendeck.genhub.selector',context='c0';
const push=(event,payload={})=>plugin.onmessage({data:JSON.stringify({event,payload,action,context})});
main.ctx.window.connectMiraBoxSDSocket(19001,'plugin','registerPlugin');
flush();push('willAppear');push('propertyInspectorDidAppear');
pi.ctx.window.connectElgatoStreamDeckSocket(19001,context,'registerPropertyInspector','{}',JSON.stringify({action}));
flush();
const $=pi.el;
assert.equal($('save').disabled,false);
$('panel').value='https://panel.example/';$('panel').oninput();
const paste=()=>{let intercepted=false;$('drop').onpaste({clipboardData:{getData:()=>fixture},preventDefault:()=>{intercepted=true}});assert.ok(intercepted)};
paste();paste();
assert.equal($('items').children.length,2);
$('favorites').checked=true;$('favorites').onchange();$('save').onclick();flush();
let cfg=sent.filter(m=>m.event==='setGlobalSettings').at(-1).payload;
assert.equal(cfg.items.length,2);
assert.equal(cfg.items[0].name,'Home Assistant');assert.equal(cfg.items[0].fav,true);
assert.equal(cfg.items[1].name,'Jellyfin');assert.equal(cfg.items[1].fav,false);
assert.ok(cfg.favorites);
assert.equal(sent.filter(m=>m.event==='openUrl').length,0);
push('keyDown');push('keyUp');flush();assert.ok($('route').textContent.includes('Home Assistant'));
const png=sent.filter(m=>m.event==='setImage').at(-1).payload.image;
assert.ok(png.startsWith('data:image/png;base64,'));
assert.equal(Buffer.from(png.split(',')[1],'base64').readInt32BE(16),144);

push('exitApp');
console.log('PASS simulated DOM and AJAZZ bridge, HTML fixture, clipboard, favorites, duplicate, save, no auto-open, 144 px image');

const local=runtime(false,true),f=local.el;
assert.equal(f('standalone').hidden,false);
assert.equal(f('save').disabled,false);
const before=sent.length;
f('drop').onpaste({clipboardData:{getData:()=>fixture},preventDefault:()=>{}});
f('copy').onclick();
assert.equal(f('download').value,'★ Home Assistant | https://casa.test/\nJellyfin | http://192.0.2.2:8096/');
assert.equal(sent.length,before);
console.log('PASS offline file loads, imports, prepares plain text and runs without AJAZZ');
