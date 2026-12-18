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
const background=[10,16,27],white=[242,248,255],mute=[145,161,182],amber=[255,190,84],red=[255,116,94];
const colors={cpu:[102,202,255],ram:[192,162,255],gpu:[85,230,178],rx:[103,217,248],tx:[255,190,110],disk:[166,180,255]};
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
 if(!view){
  text('GEN',40,53,75,27,colors.cpu);text('MONITOR',8,88,128,26,white);
  bar(36,107,72,5,colors.gpu);return png(buf);
 }
 for(let r=0;r<3;r++){
   const row=view.rows[r],y=48*r;
   const ink=colors[row.color];
   const severity=row.warn===2?red:row.warn===1?amber:null;
   const paper=ink.map((c,i)=>Math.round(background[i]*.915+c*.085));
   bar(1,y+1,142,46,paper);
   const width=row.label.length===4?54:51;
   const missing=row.value==='—';
   text(row.label,7,y+28,width,24,ink);
   text(row.value,137,y+29,123-width,28,missing?mute:severity||white,true);
   const accent=severity||ink;
   if(row.history){
     const a=row.history,peak=Math.max(1,...a);
     for(let j=0;j<a.length;j++){
       if(a[j]===null)continue;
       const h=Math.round(1+8*a[j]/peak);
       bar(7+(26-a.length+j)*5,y+44-h,4,h,accent);
     }
   }else if(row.ratio!==null){
     bar(7,y+36,130,6,[50,69,93]);
     const len=Math.max(0,Math.min(130,Math.round(row.ratio*130)));
     if(len)bar(7,y+36,len,6,accent);
     if(row.peak!=null && row.peak>row.ratio+.03)bar(7+Math.round(127*row.peak),y+34,3,10,[227,239,250]);
   }else{
     for(let j=0;j<13;j++)bar(7+10*j,y+38,5,3,[75,93,112]);
   }
 }
 if(view.fixed)bar(48,0,48,3,[255,210,90]);
 return png(buf);
}
module.exports={draw};
