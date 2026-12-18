'use strict';
const fs=require('node:fs'),path=require('node:path');
const {spawn}=require('node:child_process');
const script=fs.readFileSync(path.join(__dirname,'collect.py'));
const valid=n=>Number.isFinite(n)&&n>=0;
const fmt=(n,unit='')=>valid(n)?String(Math.round(n*10)/10)+unit:'—';
const defaults={host:'',interval:30,home:0};
function settings(s={}){
 const host=typeof s.host==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,80}$/.test(s.host)?s.host:'';
 return {host,interval:[15,30,60,120].includes(+s.interval)?+s.interval:30,home:[0,1,2,3,4,5].includes(+s.home)?+s.home:0};
}
function sample(host,signal,start=spawn){
 if(!host||settings({host}).host!==host)return Promise.reject(Error('AJUSTAR'));
 const bin=process.platform==='win32'?path.join(process.env.SystemRoot||'C:\\Windows','System32','OpenSSH','ssh.exe'):'/usr/bin/ssh';
 return new Promise((resolve,reject)=>{
  const child=start(bin,['-T','-oBatchMode=yes','-oStrictHostKeyChecking=yes','-oConnectTimeout=5',
    '-oClearAllForwardings=yes','-oForwardAgent=no','-oForwardX11=no','-oPermitLocalCommand=no',
    host,'python3 -I -'],{shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],signal});
  const timer=setTimeout(()=>{child.kill();reject(Error('TIEMPO'))},14000);
  let result='';
  child.on('error',()=>{clearTimeout(timer);reject(Error('SSH'))});
  child.stdin.on('error',()=>{});
  child.stdout.on('data',data=>{
    if(result.length<32768)result+=data.toString();
    if(result.length>=32768)child.kill();
  });
  child.on('close',code=>{
    clearTimeout(timer);
    if(code!==0)return reject(Error(code===255?'SSH':'PYTHON'));
    try{
      const data=JSON.parse(result);
      if(data?.schema!==1||!valid(data.cpu)||!Array.isArray(data.disks)||data.disks.length>3)throw Error();
      resolve(data);
    }catch{reject(Error('DATOS'))}
  });
  child.stdin.end(script);
 });
}
function alerts(d){
 const a=[];
 if(d.raid>0)a.push('RAID');
 if(d.smart?.failed>0)a.push('SMART');
 if(['OB','LB','OFF'].includes(d.ups?.state))a.push('SAI');
 if(d.docker?.errors>0)a.push('DOCKER');
 if(d.disks.some(x=>valid(x?.pct)&&x.pct<5))a.push('DISCO');
 if(d.temp>=90)a.push('TEMP');
 if(d.ram>=97)a.push('RAM');
 return a;
}
function view(d,i){
 const a=alerts(d);
 const bar=(label,n,unit='%')=>[label,fmt(n,unit),n];
 const text=(k,v)=>[k,v];
 const good=d.smart?.valid>0&&!d.smart?.missing;
 const batt={OB:'BAT',LB:'BAJA',OL:'RED',OFF:'OFF'}[d.ups?.state]||'—';
 const battery=!valid(d.ups?.battery)&&valid(d.ups?.voltage)
   ?text('BAT',fmt(d.ups.voltage,'V')):bar('BAT',d.ups?.battery);
 const disk=[0,1,2].map(n=>['D'+(n+1),fmt(d.disks[n]?.gb,'G'),d.disks[n]?.pct]);
 const pages=[
   ['SERVIDOR',[bar('CPU',d.cpu),bar('RAM',d.ram),bar('TEMP',d.temp,'°C')]],
   ['DOCKER',[text('ACT',fmt(d.docker?.up)),text('OTR',fmt(d.docker?.other)),text('ERR',fmt(d.docker?.errors))]],
   ['LIBRE GIB',disk],
   ['SAI',[text('AC',batt),battery,bar('USO',d.ups?.load)]],
   ['RED Mb/s',[text('RX',fmt(d.rx)),text('TX',fmt(d.tx)),text('UP',fmt(d.hours,'H'))]],
   ['SALUD',[text('RAID',valid(d.raid)?d.raid?'FALLO':'OK':'—'),
     text('SMART',d.smart?.failed?'FALLO':good?'OK':'—'),text('AVISO',String(a.length))]]
 ];
 const [title,rows]=pages[i];
 return {title,rows,alarm:a[0]||'',color:['sky','mint','violet','gold','sky','mint'][i]};
}
function create(prefs){
 const s=settings(prefs);
 return {count:6,home:s.home,key:()=>s.host,interval:()=>s.interval*1000,
  error:s.host?'':'AJUSTAR',fetch:(_,signal)=>sample(s.host,signal),
  render:(d,index)=>view(d,index)};
}
module.exports={settings,sample,alerts,view,create,defaults};
