// Build an anti-aliased alpha atlas. The plugin itself uses only Node standard modules for graphics.
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs'),z=require('node:zlib');
const dir='shared/';
const chars=' ABCDEFGHIJKLMNOPQRSTUVWXYZbs0123456789%.—+!*/&,-°:↓↑';
const tiles={},chunks=[];let offset=0;
for(const c of chars){
 const canvas=createCanvas(74,76);
 const g=canvas.getContext('2d');
 g.font='bold 54px "DejaVu Sans"';g.fillStyle='white';g.textAlign='left';g.textBaseline='alphabetic';
 g.fillText(c,3,57);const w=Math.min(74,Math.ceil(g.measureText(c).width)+6);
 const data=g.getImageData(0,0,w,76).data;const b=Buffer.alloc(w*76);
 for(let i=0;i<b.length;i++)b[i]=data[i*4+3];
 tiles[c]=[offset,w];chunks.push(b);offset+=b.length;
}
fs.writeFileSync(dir+'font.json',JSON.stringify(tiles));fs.writeFileSync(dir+'font.bin',z.deflateSync(Buffer.concat(chunks)));
