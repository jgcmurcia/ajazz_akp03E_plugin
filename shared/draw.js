'use strict';
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path');
const tiles=require('./font.json');
const raw=z.inflateSync(fs.readFileSync(path.join(__dirname,'font.bin')));
const crcTable=Array.from({length:256},(_,c)=>{
 for(let j=0;j<8;j++) c=(c&1)? (c>>>1)^0xedb88320:c>>>1;
 return c>>>0;
});
const int=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n>>>0);return b};
function chunk(name,data){
 const b=Buffer.concat([Buffer.from(name),data]);let crc=-1;
 for(const x of b)crc=(crc>>>8)^crcTable[(crc^x)&255];
 return Buffer.concat([int(data.length),b,int(~crc)]);
}
function png(rgb){
 const lines=Buffer.alloc(433*144);
 for(let y=0;y<144;y++)rgb.copy(lines,433*y+1,y*432,(y+1)*432);
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([int(144),int(144),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',z.deflateSync(lines,{level:3})),chunk('IEND',Buffer.alloc(0))]);
}
const background=[12,19,32],white=[241,247,255],dim=[167,188,213];
const pal={mint:[89,231,184],gold:[255,189,90],sky:[112,202,255],violet:[192,162,255],red:[255,117,112]};
function draw(view){
 const buf=Buffer.alloc(144*144*3,Buffer.from(background));
 function bar(x,y,w,h,color){
   const pixel=Buffer.from(color);
   for(let j=0;j<h;j++){const pos=((j+y)*144+x)*3;buf.fill(pixel,pos,pos+w*3)}
 }
 function text(t,x,baseline,maxW,height,col,right=false){
   const glyphs=Array.from(t).map(c=>tiles[c]||tiles['—']);
   const total=glyphs.reduce((n,[,w])=>n+w-6,0);
   const sy=height/54,sx=Math.min(sy,maxW/total);
   let pos=right?x-total*sx:x;
   for(const [off,w] of glyphs){
     const x0=pos-3*sx,y0=baseline-57*sy;
     for(let yy=Math.max(0,Math.floor(y0));yy<Math.min(144,Math.ceil(y0+76*sy));yy++){
       for(let xx=Math.max(0,Math.floor(x0));xx<Math.min(144,Math.ceil(x0+w*sx));xx++){
         let sum=0;
         for(const dy of [.25,.75])for(const dx of [.25,.75]){
           const i=Math.floor((xx+dx-x0)/sx),j=Math.floor((yy+dy-y0)/sy);
           if(i>=0&&i<w&&j>=0&&j<76)sum+=raw[off+j*w+i];
         }
         if(sum){const at=(yy*144+xx)*3;for(let p=0;p<3;p++)buf[at+p]=Math.round((buf[at+p]*(1020-sum)+col[p]*sum)/1020)}
       }
     }
     pos+=(w-6)*sx;
   }
 }
 const c=pal[view.color]||pal.sky;
 const tint=(a,r)=>a.map((v,i)=>Math.round(v*r+background[i]*(1-r)));
 const head=view.error?pal.gold:view.alarm?pal.red:c;
 bar(0,0,144,31,tint(head,view.alarm ? .38 : .16));
 text(view.alarm?'! '+view.alarm:view.title||'GEN',7,23,view.rows?110:130,21,head);
 if(view.rows){
   text(view.fixed?'*':String((view.page||0)+1),136,23,16,19,white,true);
   view.rows.forEach(([label,value,n],i)=>{
     const y=31+37*i,ink=i===1?pal.violet:i===2?pal.mint:c;
     bar(1,y+1,142,36,tint(ink,.045));
     text(label,7,y+25,52,19,ink);
     text(value,136,y+26,73,24,value==='—'?dim:white,true);
     if(Number.isFinite(n))bar(6,y+31,Math.max(0,Math.min(132,Math.round(n*1.32))),3,ink);
   });
   if(view.alarm){bar(0,30,3,114,pal.red);bar(141,30,3,114,pal.red);bar(0,140,144,4,pal.red)}
 }else if(view.error){
   text(view.error,6,83,132,27,view.error==='CARGA'?dim:pal.gold);
   text(view.footer||'—',7,123,128,18,dim);
 }else{
   text(view.main,6,64,132,32,white);
   text(view.detail,7,92,130,24,c);
   if(view.points?.length>1){
     const pts=view.points,low=Math.min(...pts),gap=Math.max(...pts)-low;
     const at=i=>pts[Math.round(i*(pts.length-1)/129)];
     let last=0;
     for(let i=0;i<130;i++){
       const v=gap?Math.round((at(i)-low)*19/gap):10;
       if(!i)last=v;
       bar(i+7,117-v,1,v+2,tint(c,.18));
       bar(i+7,116-Math.max(v,last),1,Math.abs(v-last)+3,c);
       last=v;
     }
   }
   text(view.footer,7,138,111,17,view.old?pal.gold:dim);
   if(view.fixed)text('*',124,140,14,20,pal.gold);
 }
 return png(buf);
}
module.exports={draw};
