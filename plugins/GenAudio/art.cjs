// Static UI assets: build with node and @napi-rs/canvas, no font dependency on Windows.
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const fs=require('node:fs'),z=require('node:zlib');
const path=__dirname+'/io.gendeck.genaudio.sdPlugin/plugin/';
const swatch=['#ffb857','#63ceff','#bca1ff','#92e8d2'];
const symbols=[
 'M16 5 H48 Q53 5 53 10 V54 Q53 59 48 59 H16 Q11 59 11 54 V10 Q11 5 16 5 Z M37 18 A5 5 0 1 1 27 18 A5 5 0 1 1 37 18 M43 40 A11 11 0 1 1 21 40 A11 11 0 1 1 43 40 M34 40 A2 2 0 1 1 30 40 A2 2 0 1 1 34 40',
 'M7 39 V31 A25 25 0 0 1 57 31 V39 M14 29 H19 V53 H13 Q6 53 6 46 V36 Q6 29 14 29 Z M50 29 H45 V53 H51 Q58 53 58 46 V36 Q58 29 50 29 Z M54 51 Q54 60 43 60 H33 M33 58 H39',
 'M20 6 C3 5 3 28 10 34 L19 40 Q27 42 29 33 V23 H21 Q16 21 18 17 L25 13 Z M18 40 V50 Q18 57 26 59 M44 6 C61 5 61 28 54 34 L45 40 Q37 42 35 33 V23 H43 Q48 21 46 17 L39 13 Z M46 40 V50 Q46 57 38 59',
 'M6 24 H18 L34 11 V53 L18 40 H6 Z M44 22 Q54 32 44 42 M52 13 Q70 32 52 51'
];
const tiles={};const chunks=[];let off=0;
function tile(k,w,h,fn){
 const c=createCanvas(w,h),g=c.getContext('2d');
 function rect(x,y,a,b,r,color){g.fillStyle=color;g.beginPath();g.roundRect(x,y,a,b,r);g.fill()}
 function text(t,x,y,size,color,limit){g.font='bold '+size+'px "DejaVu Sans"';g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(t,x,y,limit)}
 function icon(i,x,y,size,ink){g.save();g.strokeStyle=ink;g.lineJoin=g.lineCap='round';g.lineWidth=5;g.translate(x,y);g.scale(size/64,size/64);g.stroke(new Path2D(symbols[i]));g.restore()}
 fn(rect,text,icon);
 const b=Buffer.from(g.getImageData(0,0,w,h).data);tiles[k]=[w,h,off];chunks.push(b);off+=b.length;
}
const names=['ALTAVOZ','CASCOS','AUX','OTRA'], short=['ALT','AUR','AUX','OTRA'];
const bg='#080e17',black='#0a1a2c';
for(let i=0;i<4;i++)for (const state of ['on','off','gone','amb']){
 const on=state==='on',gone=['amb','gone'].includes(state),accent=swatch[i],ink=on?black:gone?'#798698':accent, paper=on?accent:gone?'#121b27':'#1c2a3c';
 tile('row'+i+state,144,46,(rect,text,icon)=>{
    rect(1,1,142,44,8,paper); icon(i,5,5,28,ink);
    text(short[i],62,19,23,ink,56);
    if(gone)text(state==='amb'?'?':'—',117,18,23,'#a4aebb',38);
    if(on)rect(5,36,26,5,2,black);
 });
 tile('key'+i+state,144,144,(rect,text,icon)=>{
    rect(0,0,144,144,0,bg);rect(2,2,140,110,14,paper);
    text(names[i],72,24,26,ink,128);icon(i,8,47,51,ink);
    if(gone)text(state==='amb'?'?':'—',101,73,30,ink,58);
    text(on?'PREDET.':gone?(state==='amb'?'ELEGIR':'AUSENTE'):'LISTA',72,129,20,on?accent:ink,128);
 });
}
for(const [mode,col] of [['on',black],['off','#f7fbff']]){
 for(let v=-2;v<=100;v++){
  const label=v===-1?'?':v===-2?'M':String(v);
  tile('num'+mode+v,49,32,(_,text)=>text(label,24,16,23,v===-2?(mode==='on'?'#73151a':'#ff8682'):col,46));
  tile('vol'+mode+v,78,46,(_,text)=>text(v===-2?'MUTE':label+'%',39,23,32,v===-2?(mode==='on'?'#73151a':'#ff8682'):col,76));
 }
}
for (const [key,label,sub] of [
 ['wait','AUDIO','LEYENDO'],['fail','ERROR','MOTOR'],['audio','AUDIO','SIN DATOS'],['missing','NO ESTÁ','SALIDA'],['amb','ELEGIR','EN AJAZZ'],['policy','ERROR','CAMBIO'],['volume','ERROR','VOLUMEN'],['cap','REVISAR','LÍMITE'],['stale','CAMBIÓ','SALIDA'],['other','OTRA','SALIDA'],['empty','SIN','SALIDAS'],['invalid','REVISAR','AJUSTES']]){
 tile('msg'+key,144,144,(rect,text)=>{
   rect(0,0,144,144,10,'#141d2a');rect(50,22,44,7,3,key==='wait'?'#61cfef':'#ffc463');
   text(label,72,62,29,'#fff',136);text(sub,72,99,21,'#b3c4d9',133);
 });
}
fs.writeFileSync(path+'tiles.bin',z.deflateSync(Buffer.concat(chunks),{level:9}));
fs.writeFileSync(path+'tiles.json',JSON.stringify(tiles));
