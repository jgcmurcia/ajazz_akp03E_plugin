const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'io.gendeck.genaudio.sdPlugin');
const {draw}=require(dir+'/plugin/display');
const keys=['panel','altavoz','diadema','auxiliar','volumen'];
fs.writeFileSync(path.join(dir,'icons/espera.png'),draw({message:'wait'}));
const rows=[{idx:0,state:'off',value:42,signal:0},{idx:1,state:'on',value:26,signal:4},{idx:2,state:'off',value:12,signal:0}];
for(const [i,k] of keys.entries()){
 const icon='icons/'+k+'.png';
 const view=k==='panel'?{rows}:k==='volumen'?{rows:[{idx:3,state:'on',value:26,signal:3}]}:{rows:[{...rows[i-1],state:'on',signal:4}]};
 fs.writeFileSync(path.join(dir,icon),draw(view));
}
