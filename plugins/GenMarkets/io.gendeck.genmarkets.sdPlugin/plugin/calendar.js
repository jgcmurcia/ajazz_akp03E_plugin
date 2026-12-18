'use strict';
// Regular US equity sessions. Source and validity range in docs/GenMarkets.md.
const closed=new Set([
 '2026-01-01','2026-01-19','2026-02-16','2026-04-03','2026-05-25','2026-06-19','2026-07-03','2026-09-07','2026-11-26','2026-12-25',
 '2027-01-01','2027-01-18','2027-02-15','2027-03-26','2027-05-31','2027-06-18','2027-07-05','2027-09-06','2027-11-25','2027-12-24',
 '2028-01-17','2028-02-21','2028-04-14','2028-05-29','2028-06-19','2028-07-04','2028-09-04','2028-11-23','2028-12-25'
]);
const early=new Set(['2026-11-27','2026-12-24','2027-11-26','2028-07-03','2028-11-24']);
const ny=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',year:'numeric',month:'2-digit',
 day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function local(t){
 const s=Object.fromEntries(ny.formatToParts(t).map(k=>[k.type,+k.value]));
 return Date.UTC(s.year,s.month-1,s.day,s.hour,s.minute,s.second);
}
function epoch(t){
 let x=t;
 for(let i=0;i<3;i++)x+=t-local(x);
 return x;
}
function session(t){
 const d=local(t),midnight=Math.floor(d/86400000)*86400000;
 for(let i=0;i<10;i++){
   const day=midnight+i*86400000,stamp=new Date(day),label=stamp.toISOString().slice(0,10);
   if(label<'2026-01-01'||label>'2028-12-31')return null;
   if([0,6].includes(stamp.getUTCDay())||closed.has(label))continue;
   const start=epoch(day+570*60000),end=epoch(day+(early.has(label)?780:960)*60000);
   if(t>=end)continue;
   const open=t>=start,time=open?end:start;
   const mins=Math.ceil((time-t)/60000);
   return {open,time,date:label,clock:String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0')};
 }
 return null;
}
module.exports={session};
