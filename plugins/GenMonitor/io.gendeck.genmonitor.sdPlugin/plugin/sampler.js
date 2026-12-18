'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process');
const L=require('./logic');
const helper=()=>spawn(path.join(__dirname,'GenMonitorCore.exe'),[],{
 shell:false,windowsHide:true,stdio:['pipe','pipe','ignore']
});
class Sampler{
 constructor(report,startCore=helper){
   this.report=report;this.launch=startCore;
   this.drive=/^[a-z]:$/i.test(process.env.SystemDrive||'')?process.env.SystemDrive.toUpperCase():'C:';
 }
 start(){
   if(this.timer)return;
   this.retry=0;this.diskTime=0;this.last=null;
   this.timer=setInterval(()=>this.tick(),1000);
   this.tick();
 }
 stop(){
   clearInterval(this.timer);this.timer=null;
   this.retire();this.host=null;
 }
 retire(){
   const c=this.core;
   this.core=null;this.pending=false;
   if(!c)return;
   c.stdin?.end();
   const force=setTimeout(()=>{if(c.exitCode===null)c.kill()},600);
   force.unref();
   c.once('exit',()=>clearTimeout(force));
 }
 open(){
   let c;
   try{c=this.launch()}catch{this.retry=Date.now()+30000;return}
   this.core=c;
   const fail=()=>{
     if(this.core!==c)return;
     this.retire();this.retry=Date.now()+30000;
     this.deliver(null);
   };
   c.on('error',fail);c.on('exit',fail);
   c.stdin.on('error',fail);c.stdout.on('error',fail);
   let buf='';
   c.stdout.setEncoding('utf8');
   c.stdout.on('data',part=>{
     if(this.core!==c)return;
     buf+=part;
     if(buf.length>32768){fail();return}
     if(!buf.includes('\n'))return;
     let data;
     try{
       data=JSON.parse(buf);buf='';
       if(!Array.isArray(data.cards)||data.cards.length>16||
          data.cards.some(g=>typeof g?.name!=='string'))throw Error();
     }catch{fail();return}
     if(this.pending){this.pending=false;this.deliver(data)}
   });
 }
 deliver(packet){
   if(this.timer&&this.host)this.report(L.collect(this.host,packet,Date.now()),!!packet);
 }
 tick(){
   if(!this.timer)return;
   const now=Date.now();
   if(now>=this.diskTime||now<this.diskTime-15000){
     this.free=this.total=null;
     try{
       const d=fs.statfsSync(this.drive+'\\');
       this.free=d.bavail*d.bsize;this.total=d.blocks*d.bsize;
     }catch{}
     this.diskTime=now+15000;
   }
   let cpu=null,ramUsed=null,ramTotal=null;
   try{
     const cpus=os.cpus(),curr=L.time(cpus);
     this.model=cpus[0]?.model?.trim();
     cpu=L.utilization(this.last,curr);this.last=curr;
   }catch{this.last=null}
   try{
     const total=os.totalmem(),free=os.freemem();
     if(total>0&&free>=0&&free<=total){ramTotal=total;ramUsed=total-free}
   }catch{}
   this.host={cpu,ramUsed,ramTotal,model:this.model,drive:this.drive,free:this.free,total:this.total};
   if(this.pending){
     if(now-this.requestAt>4000||now<this.requestAt){this.retire();this.retry=now+30000}
     this.deliver(null);return;
   }
   if(!this.core&&now>=this.retry)this.open();
   if(!this.core){this.deliver(null);return}
   this.pending=true;this.requestAt=now;
   this.core.stdin.write('?');
 }
}
module.exports=Sampler;
