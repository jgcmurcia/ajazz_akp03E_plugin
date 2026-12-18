'use strict';
const {session}=require('./calendar');
const labels={'GC=F':'ORO FUT','SI=F':'PLATA FUT','BTC-USD':'BTC','BNB-USD':'BNB','HBAR-USD':'HBAR',
 'EURUSD=X':'EUR/USD','^IXIC':'NASDAQ','^GSPC':'S&P 500','NYSE':'NYSE'};
const symbols=Object.keys(labels);
const defaults={items:['NYSE'],interval:120,cycle:0,home:0};
function settings(s={}){
 const chosen=Array.isArray(s.items)?Array.from(new Set(s.items.filter(x=>symbols.includes(x)))):[];
 const items=chosen.length?chosen:[...defaults.items];
 return {items,interval:[60,120,300,600].includes(+s.interval)?+s.interval:120,
  cycle:[10,20,30].includes(+s.cycle)?+s.cycle:0,home:Number.isInteger(+s.home)&&items[+s.home]?+s.home:0};
}
const price=n=>Number.isFinite(n)&&n>0;
function parse(symbol,body,now=Date.now()){
 const chart=body?.chart?.result?.[0],meta=chart?.meta;
 if(meta?.symbol!==symbol||meta.currency!=='USD'||!price(meta.regularMarketPrice)||!price(meta.regularMarketTime))throw Error('DATOS');
 const stamp=meta.regularMarketTime*1000;
 if(stamp>now+5*60000||stamp<now-7*86400000)throw Error('ANTIGUO');
 const prev=[meta.previousClose,meta.chartPreviousClose].find(price);
 const series=chart.indicators?.quote?.[0]?.close;
 const points=Array.isArray(series)?series.filter(price).slice(-600):[];
 const value=meta.regularMarketPrice;
 if(points.at(-1)!==value)points.push(value);
 return {stamp,value,delta:prev?(value/prev-1)*100:null,points};
}
async function request(symbol,signal,client=fetch){
 if(symbol==='NYSE')return {clock:true};
 if(!symbols.includes(symbol))throw Error('SIMBOLO');
 const link='https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?range=1d&interval=5m';
 const res=await client(link,{signal,redirect:'error',headers:{Accept:'application/json','User-Agent':'GenMarkets/0.2.1'}});
 if(!res.ok){
   await res.body?.cancel();
   throw Error(res.status===429?'LIMITE':'HTTP '+res.status);
 }
 if(Number(res.headers.get('content-length'))>2000000)throw Error('DATOS');
 return parse(symbol,await res.json());
}
function clockView(t){
 const s=session(t);
 if(!s)return {error:'CALENDARIO',title:'NYSE'};
 return {title:'NYSE',main:s.clock,detail:s.open?'CIERRE EN':'ABRE EN',color:s.open?'mint':'gold',
    footer:s.date.slice(8)+'/'+s.date.slice(5,7)+' NY'};
}
function view(s,r,now){
 if(s==='NYSE')return clockView(now);
 const age=(now-r.stamp)/60000;
 const points=r.points;
 const label=new Date(r.stamp).toISOString().slice(11,16)+' UTC';
 const digits=s==='HBAR-USD'||s==='EURUSD=X'?5:s==='SI=F'?3:2;
 return {title:labels[s],main:r.value.toFixed(digits),detail:r.delta==null?'—':(r.delta>0?'+':'')+r.delta.toFixed(2)+'%',
   color:r.delta==null||r.delta===0?'sky':r.delta>0?'mint':'red',points,
   footer:age>30?(age>=1440?Math.floor(age/1440)+'D ATRAS':Math.floor(age)+' MIN'):label,old:age>30};
}
function create(prefs){
 const s=settings(prefs);
 return {count:s.items.length,home:s.home,key:i=>s.items[i],cycle:s.cycle,
  interval:()=>s.interval*1000,fetch:request,render:(r,i,t)=>view(s.items[i],r,t),
  title:i=>labels[s.items[i]]};
}
module.exports={labels,settings,create,request,parse,view,defaults};
