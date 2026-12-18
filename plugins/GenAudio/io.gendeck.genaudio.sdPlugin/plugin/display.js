'use strict';
const fs=require('node:fs'),z=require('node:zlib'),path=require('node:path');
const tiles=require('./tiles.json');
const raw=z.inflateSync(fs.readFileSync(path.join(__dirname,'tiles.bin')));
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
function draw(view){
 const buf=Buffer.alloc(144*144*3,Buffer.from([8,14,23]));
 function put(key,x,y){
  const [w,h,src]=tiles[key];
  for(let j=0;j<h;j++) {
    let dst=(144*(y+j)+x)*3;
    for(let i=src+j*w*4,lim=i+w*4;i<lim;i+=4,dst+=3) {
      const a=raw[i+3];if(!a)continue;
      if(a===255){buf[dst]=raw[i];buf[dst+1]=raw[i+1];buf[dst+2]=raw[i+2];}
      else for(let k=0;k<3;k++)buf[dst+k]=(raw[i+k]*a+buf[dst+k]*(255-a)+127)/255;
    }
  }
 }
 function bar(x,y,w,h,color){
   const b=Buffer.from(color,'hex');
   for(let j=0;j<h;j++){const pos=((j+y)*144+x)*3;buf.fill(b,pos,pos+w*3)}
 }
 if(view.message){put('msg'+view.message,0,0);return png(buf)}
 const all=view.rows.length===3;
 for(const [j,row] of view.rows.entries()){
  const y=all?j*48+1:0;
  const {idx,state,value,signal}=row;
  put((all?'row':'key')+idx+state,0,y);
  if(!['on','off'].includes(state))continue;
  const on=state==="on";
  put((all?'num':'vol')+state+value,all?93:60,y+(all?3:49));
  const dx=all?37:11,dy=y+(all?35:100),n=all?11:13,step=all?9:10;
  const color=value===-2?'f04b42':'41fbaa';
  for(let k=0;k<n;k++){
    const bright=value===-2 || (signal>0 && k<Math.round(signal*n/6));
    bar(dx+k*step,dy,step-2,all?6:7,bright?color:(on?'263b55':'405067'));
  }
  if(signal===-1 && value!==-2)bar(dx,dy,n*step-2,all?6:7,'858b96');
 }
 return png(buf);
}
module.exports={draw};
