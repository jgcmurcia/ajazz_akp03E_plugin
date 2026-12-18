'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,Path2D,loadImage}=require('@napi-rs/canvas');
global.Path2D=Path2D;
const base=n=>path.resolve('plugins',n,'io.gendeck.'+n.toLowerCase()+'.sdPlugin');
const model=n=>require(base(n)+'/plugin/model');
const {draw}=require('../shared/draw');
const {paint}=require(base('GenHub')+'/art');
const target='assets/';
const colors={white:'#eff6ff',muted:'#acbfd6',mint:'#71ebc5',blue:'#73cafa',dim:'#25334a'};
const glyph=(g,s,x,y,n,color=colors.white,b=true,align='left')=>{
 g.font=(b?'bold ':'')+n+'px "DejaVu Sans"';g.fillStyle=color;g.textAlign=align;g.fillText(s,x,y);
};
function box(g,x,y,w,h,r,fill){g.fillStyle=fill;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()}
function tile(g,img,x,y,size){
 box(g,x-4,y-4,size+8,size+8,18,'#030910');
 g.save();g.beginPath();g.roundRect(x,y,size,size,15);g.clip();g.drawImage(img,x,y,size,size);g.restore();
}
const keys=['GenServer','GenMarkets','GenAudio','GenMonitor','GenHub','GenPC','GenDock'];
const state={cpu:38,ram:62,temp:54,disks:[{pct:23,gb:127},{pct:37,gb:836},{pct:85,gb:402}],raid:0,hours:69,rx:41.3,tx:6.7,
 ups:{state:'OL',load:28,battery:97},docker:{up:18,errors:0,other:2},smart:{failed:0,valid:2}};
const server=Array.from({length:6},(_,i)=>draw({...model('GenServer').view(i===5?{...state,raid:1}:state,i),page:i}));
const now=Date.parse('2027-01-05T15:40:00Z');
const markets=['GC=F','SI=F','BTC-USD','EURUSD=X','^GSPC','NYSE'].map((s,i)=>{
 const delta=[1.17,-.76,2.1,-.38,.42,0][i],value=[2350.5,31.72,64500,1.0764,5640.32,0][i];
 const points=Array.from({length:92},(_,j)=>Math.sin(j*.19+i)+Math.cos(j*.46)*.6+Math.sin(j*1.6)*.2+j*delta*.04);
 return draw(model('GenMarkets').view(s,{value,delta,stamp:now,points},now));
});
async function gallery(){
 const hub=['Heimdall','Portainer','Jellyfin','Home Assistant','Immich','FreshRSS'].map((n,i)=>paint(createCanvas(144,144),{row:{name:n,panel:!i,fav:!!i},position:i+1,total:6}));
 const load=(n,icon)=>loadImage(base(n)+'/icons/'+icon+'.png');
 const srv=await Promise.all(server.map(x=>loadImage(x))),mkt=await Promise.all(markets.map(x=>loadImage(x)));
 const audio=await load('GenAudio','panel'),mon=await load('GenMonitor','panel'),pc=await load('GenPC','k6'),dock=await load('GenDock','luces');
 const hero=createCanvas(1376,516),g=hero.getContext('2d');
 const grad=g.createLinearGradient(0,0,1310,516);grad.addColorStop(0,'#0c182b');grad.addColorStop(1,'#0b2630');g.fillStyle=grad;g.fillRect(0,0,1376,516);
 for(let y=2;y<516;y+=22)for(let x=615;x<1376;x+=22)box(g,x,y,2,2,1,'#254355');
 for(let i=0;i<3;i++)box(g,65+i*15,79-i*9,10,14+9*i,4,colors.mint);
 glyph(g,'AJAZZ   AKP03E    /    STREAM DOCK',131,90,20,colors.mint);
 glyph(g,'Gen Suite',56,209,94);
 glyph(g,'Siete plugins para tu escritorio',64,276,30,colors.white,false);
 glyph(g,'PC, audio, casa, servidor y mercados.',64,320,26,colors.muted,false);
 for(const [x,w,s] of [[65,195,'Windows x64'],[275,158,'7 módulos'],[448,135,'v0.2.1']]){
  box(g,x,383,w,46,23,'#21364b');glyph(g,s,x+w/2,413,19,colors.white,true,'center');
 }
 box(g,693,44,602,440,48,'#020a11');box(g,693,31,602,439,48,'#456472');box(g,695,33,598,435,47,'#172632');
 const k=[mon,srv[0],hub[0],audio,mkt[5],dock];
 k.forEach((v,i)=>tile(g,v,746+(i%3)*175,63+Math.floor(i/3)*153,144));
 for(let n=0;n<3;n++){
   const x=818+175*n,y=417;
   for(const [r,col] of [[42,'#040c15'],[36,'#496174'],[34,'#1d3344'],[29,'#253d4f']]){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=col;g.fill()}
   g.save();g.translate(x,y);g.rotate([-.56,.1,.76][n]);box(g,-2,-33,4,16,2,colors.mint);g.restore();
 }
 fs.writeFileSync(target+'cover.png',hero.toBuffer('image/png'));
 const rows=[[srv,'GenServer','Linux   /   Docker   /   discos   /   SAI   /   red   /   alertas'],[mkt,'GenMarkets','Metales   /   criptomonedas   /   divisas   /   índices   /   sesión NY']];
 const p=createCanvas(1120,550),f=p.getContext('2d');
 box(f,0,0,1120,550,0,'#101c2a');
 rows.forEach(([imgs,label,info],j)=>{
   const y=49+244*j;
   glyph(f,label,47,y,31,j?colors.blue:colors.mint);
   glyph(f,info,330,y-2,21,colors.muted,false);
   imgs.forEach((im,i)=>tile(f,im,48+176*i,y+26,144));
 });
 glyph(f,'MUESTRAS SIMULADAS',1073,525,16,colors.muted,true,'right');
 fs.writeFileSync(target+'telemetry.png',p.toBuffer('image/png'));
 const old=createCanvas(1120,252),o=old.getContext('2d');
 box(o,0,0,1120,252,0,'#101c2a');
 [audio,mon,hub[1],pc,dock].forEach((im,i)=>{
  tile(o,im,63+i*212,30,144);glyph(o,keys[i+2],135+i*212,217,23,colors.white,true,'center');
 });
 fs.writeFileSync(target+'keys.png',old.toBuffer('image/png'));
}
gallery().catch(e=>{console.error(e);process.exit(1)});
