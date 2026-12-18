'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
const readline=require('node:readline');
const {wire}=require('./logic');
class Bridge {
 constructor(deliver){
  this.deliver=deliver;
  this.child=null;this.pending=[];this.waiting=null;
 }
 start(){
  if(this.child)return;
  const c=spawn(path.join(__dirname,'GenAudioCore.exe'),[],{stdio:['pipe','pipe','ignore'],windowsHide:true,shell:false});
  this.child=c;
  const fail=()=>{
   if(c!==this.child)return;
   this.stop();this.deliver({status:'fail',defaults:['','',''],items:[]});
  };
  c.on('error',fail);c.on('exit',fail);c.stdin.on('error',fail);c.stdout.on('error',fail);
  const lines=readline.createInterface({input:c.stdout,crlfDelay:Infinity});
  lines.on('line',line=>{
   if(c!==this.child||!this.waiting)return;
   let snap;
   try{snap=JSON.parse(line)}catch{return fail()}
   if(!Array.isArray(snap.items)||snap.items.length>64||!Array.isArray(snap.defaults)||snap.defaults.length!==3)return fail();
   clearTimeout(this.cancel);
   const request=this.waiting;this.waiting=null;
   this.deliver(snap,request);
   this.flush();
  });
  this.nextRefresh=0;
  this.interval=setInterval(()=>this.poll(),160);
  this.poll();
 }
 poll(){
   if(this.waiting||this.pending.length||!this.child)return;
   const refresh=Date.now()>=this.nextRefresh;
   if(refresh)this.nextRefresh=Date.now()+1800;
   this.pending.push({code:refresh?'R':'?'});this.flush();
 }
 flush(){
   if(!this.child||this.waiting||!this.pending.length)return;
   const child=this.child;
   this.waiting=this.pending.shift();
   this.cancel=setTimeout(()=>{
     if(child!==this.child)return;
     this.stop();this.deliver({status:'fail',items:[],defaults:['','','']});
   },4000);
   child.stdin.write(this.waiting.code+'\n');
 }
 command(cmd,ctx){
   if(!this.child||this.pending.length>=6)return false;
   this.pending.push({cmd,ctx,code:wire(cmd)});this.flush();return true;
 }
 stop(){
   clearTimeout(this.cancel);clearInterval(this.interval);
   this.pending.length=0;this.waiting=null;
   const c=this.child;this.child=null;
   if(c){
    c.stdin.end();
    const force=setTimeout(()=>{if(c.exitCode===null)c.kill()},700);
    force.unref();
   }
 }
}
module.exports={Bridge};
