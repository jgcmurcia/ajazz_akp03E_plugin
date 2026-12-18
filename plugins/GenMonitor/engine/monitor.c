/* GenMonitor. Windows x64, read-only telemetry. Each '?' on stdin requests
   a single JSON record. No network connections, no configuration changes. */
typedef unsigned char B;
typedef unsigned short W;
typedef unsigned int U;
typedef unsigned long long Q;
typedef long long I;
typedef void *P;
typedef struct {U lo,hi;} Luid;
typedef struct {W label[128]; U vendor,device,subsys,revision;Q vram,sys,shared;Luid id;U flags;} Desc;
typedef struct {Luid id;U handle;} Adapter;
typedef struct {U handle,kind;P data;U size;} Info;
typedef struct {U index;Q hz,max,oc,bandwidth,pcie;U fan,power,temp;B override;} Perf;
typedef struct {W *name;U status,pad;double value;} Item;
_Static_assert(sizeof(Desc)==312 && sizeof(Perf)==64 && sizeof(Info)==24 && sizeof(Item)==24,"x64");
extern int CreateDXGIFactory1(const B*,P*);
extern int D3DKMTOpenAdapterFromLuid(Adapter*);
extern int D3DKMTCloseAdapter(U*);
extern int D3DKMTQueryAdapterInfo(Info*);
extern int PdhOpenQueryW(const W*,Q,P*);
extern int PdhAddEnglishCounterW(P,const W*,Q,P*);
extern int PdhCollectQueryData(P);
extern int PdhGetFormattedCounterArrayW(P,U,U*,U*,Item*);
extern int PdhCloseQuery(P);
extern P GetStdHandle(U);
extern int ReadFile(P,P,U,U*,P);
extern int WriteFile(P,const void*,U,U*,P);
extern void ExitProcess(U);
extern P OpenFileMappingW(U,int,const W*);
extern B* MapViewOfFile(P,U,U,U,Q);
extern int UnmapViewOfFile(P);
extern int CloseHandle(P);
extern Q VirtualQuery(P,P,Q);
enum {MAXGPU=16,MAXENG=256,MAXITEMS=131072};
typedef struct {Desc d;U handle;double engines[MAXENG];I used;int hasEngine,temp,fan;} GPU;
static GPU cards[MAXGPU];static U ncard;
static Item items[MAXITEMS];
static P query,counters[4];
static U samples;
static I rx,tx,stamp;static int cpuTemp;
static char output[32768];static U pos;
#define SLOT(o,n) ((*(P**)(o))[n])
static void release(P obj){if(obj)((U(*)(P))SLOT(obj,2))(obj);}
static void closeCards(void){
 for(U i=0;i<ncard;i++)if(cards[i].handle)D3DKMTCloseAdapter(&cards[i].handle);
 ncard=0;
}
static void enumerate(void){
 static const B factory[16]={0x78,0xae,0x0a,0x77,0x6f,0xf2,0xba,0x4d,0xa8,0x29,0x25,0x3c,0x83,0xd1,0xb3,0x87};
 P f=0;closeCards();
 if(CreateDXGIFactory1(factory,&f)<0||!f)return;
 for(U i=0;i<MAXGPU;i++){
  P dev=0;
  if(((int(*)(P,U,P*))SLOT(f,12))(f,i,&dev)<0 || !dev)break;
  GPU *g=&cards[ncard];Desc *d=&g->d;
  if(((int(*)(P,Desc*))SLOT(dev,10))(dev,d)>=0 && !(d->flags&2)){
   d->label[127]=0;Adapter a={d->id,0};
   g->handle=D3DKMTOpenAdapterFromLuid(&a)>=0?a.handle:0;
   ncard++;
  }
  release(dev);
 }
 release(f);
}
static void openCounters(void){
 if(query)PdhCloseQuery(query);
 query=0;samples=0;
 for(int k=0;k<4;k++)counters[k]=0;
 if(PdhOpenQueryW(0,0,&query)){query=0;return;}
 const W *paths[]={
  L"\\GPU Engine(*)\\Utilization Percentage",
  L"\\GPU Adapter Memory(*)\\Dedicated Usage",
  L"\\Network Interface(*)\\Bytes Received/sec",
  L"\\Network Interface(*)\\Bytes Sent/sec"};
 for(int k=0;k<4;k++){
   P c=0;
   if(!PdhAddEnglishCounterW(query,paths[k],0,&c))counters[k]=c;
 }
}
static W lower(W c){return c>='A'&&c<='Z'?c+32:c;}
static const W *after(const W *s,const char *label){
 for(;*s;s++){
  U j=0;while(label[j]&&lower(s[j])==(W)label[j])j++;
  if(!label[j])return s+j;
 }
 return 0;
}
static const W *readHex(const W *s,U *out){
 if(!s||s[0]!='0'||lower(s[1])!='x')return 0;
 U n=0,x=0;s+=2;
 while(n<8){
   W c=lower(*s);U d;
   if(c>='0'&&c<='9')d=c-'0';
   else if(c>='a'&&c<='f')d=c-'a'+10;
   else break;
   n++;x=(x<<4)|d;s++;
 }
 if(!n||*s!='_')return 0;
 *out=x;return s+1;
}
static void counter(U kind,const W *name,double val){
 if(!name||!(val>=0 && val<1e15))return;
 if(kind>=2){
   if(after(name,"_total"))return;
   I *dest=kind==2?&rx:&tx;
   if((I)val>*dest)*dest=(I)val;
   return;
 }
 Luid id;
 const W *part=readHex(after(name,"luid_"),&id.hi);
 if(!part)return;
 part=readHex(part,&id.lo);if(!part)return;
 for(U i=0;i<ncard;i++){
  GPU *g=&cards[i];
  if(id.lo!=g->d.id.lo||id.hi!=g->d.id.hi)continue;
  if(kind==1){if((I)val>g->used)g->used=(I)val;return;}
  const W *at=after(part,"_eng_");if(!at||*at<'0'||*at>'9')return;
  U engine=0;
  while(*at>='0'&&*at<='9'){
    engine=engine*10+(*at++-'0');if(engine>=MAXENG)return;
  }
  if(*at && *at!='_')return;
  g->engines[engine]+=val;g->hasEngine=1;return;
 }
}
static void collect(void){
 rx=tx=-1;
 for(U i=0;i<ncard;i++){
  GPU *g=&cards[i];g->hasEngine=0;g->used=-1;g->temp=g->fan=-1;
  for(U e=0;e<MAXENG;e++)g->engines[e]=0;
  Perf data={0};Info info={g->handle,62,&data,sizeof(data)};
  if(g->handle && D3DKMTQueryAdapterInfo(&info)>=0){
    if(data.temp>0&&data.temp<1800)g->temp=(int)data.temp;
    if(data.fan<50000 && (data.fan || g->temp>0))g->fan=(int)data.fan;
  }
 }
 if(!query||PdhCollectQueryData(query)!=0)return;
 samples++;
 for(U k=0;k<4;k++){
   if(!counters[k]||(k!=1&&samples<2))continue;
   U bytes=sizeof(items),n=0;
   if(!PdhGetFormattedCounterArrayW(counters[k],0x200,&bytes,&n,items)&&n<=MAXITEMS){
     for(U j=0;j<n;j++)if(items[j].status<=1)counter(k,items[j].name,items[j].value);
   }
 }
}
/* Optional HWiNFO public sensor feed. Keep just a package temperature,
   never publish or keep a copy of the complete shared-memory contents. */
typedef struct {P address,base;U initial,pad;Q bytes;U state,protect,kind,tail;} Memory;
static U u32(const B *d){return (U)d[0]|((U)d[1]<<8)|((U)d[2]<<16)|((U)d[3]<<24);}
static int prefix(const B* s,const char *word){
 for(U j=0;word[j];j++)if(lower(s[j])!=(W)word[j])return 0;
 return 1;
}
static void shared(const B *p,Q size){
 if(size<48||!((p[0]=='S'&&p[1]=='i'&&p[2]=='W'&&p[3]=='H')||
   (p[0]=='H'&&p[1]=='W'&&p[2]=='i'&&p[3]=='S')))return;
 U so=u32(p+20),ss=u32(p+24),sn=u32(p+28),ro=u32(p+32),rs=u32(p+36),rn=u32(p+40);
 if(so<44||ro<44||ss<264||ss>8192||rs<316||rs>8192||sn>4096||rn>32768||
    so+(Q)ss*sn>size||ro+(Q)rs*rn>size)return;
 I poll=(I)u32(p+12);
 int best=0;
 for(U i=0;i<rn;i++){
   const B* r=p+ro+i*rs;U sensor=u32(r+4);
   if(u32(r)!=1||sensor>=sn)continue;
   const B* group=p+so+sensor*ss+8;
   if(!prefix(group,"cpu"))continue;
   int rank=prefix(r+12,"cpu (tctl/tdie)")?4:prefix(r+12,"cpu die (average)")?3:prefix(r+12,"cpu package")?2:prefix(r+12,"cpu (tdie)")?1:0;
   if(rank<=best)continue;
   int celsius=0;
   for(U j=268;j<284&&r[j];j++)if(lower(r[j])=='c')celsius=1;
   if(!celsius)continue;
   union {double d;B raw[8];} v;
   for(U j=0;j<8;j++)v.raw[j]=r[284+j];
   if(v.d>0&&v.d<160){best=rank;cpuTemp=(int)(v.d*10+0.5);stamp=poll;}
 }
 if(u32(p+12)!=(U)poll){cpuTemp=-1;stamp=0;}
}
static void temperatures(void){
 cpuTemp=-1;stamp=0;
 P h=OpenFileMappingW(4,0,L"Global\\HWiNFO_SENS_SM2");
 if(!h)return;
 B *p=MapViewOfFile(h,4,0,0,0);
 if(p){
  Memory state={0};
  if(VirtualQuery(p,&state,sizeof(state))==sizeof(state)&&state.address==p&&state.state==0x1000&&!(state.protect&0x101))
    shared(p,state.bytes);
  UnmapViewOfFile(p);
 }
 CloseHandle(h);
}
static void put(char ch){if(pos+1<sizeof(output))output[pos++]=ch;}
static void str(const char* x){while(*x)put(*x++);}
static void num(I n){
 if(n<0){str("-1");return;}
 if(n>=10)num(n/10);
 put((char)('0'+n%10));
}
static void name(const W *s){
 put('"');
 for(;*s;s++){
   W w=*s;if(w>=32&&w<127&&w!='"'&&w!='\\'){put((char)w);continue;}
   str("\\u");for(int k=12;k>=0;k-=4)put("0123456789abcdef"[(w>>k)&15]);
 }
 put('"');
}
static int load(GPU *g){
 if(!g->hasEngine)return -1;
 double peak=0;for(U i=0;i<MAXENG;i++)if(g->engines[i]>peak)peak=g->engines[i];
 return peak>100?100:(int)(peak+0.5);
}
static void format(void){
 pos=0;str("{\"rx\":");num(rx);str(",\"tx\":");num(tx);
 str(",\"cpuTemp\":");num(cpuTemp);str(",\"stamp\":");num(stamp);
 str(",\"cards\":[");
 for(U i=0;i<ncard;i++){
   GPU *g=&cards[i];if(i)put(',');
   str("{\"name\":");name(g->d.label);str(",\"vendor\":");num(g->d.vendor);
   str(",\"device\":");num(g->d.device);str(",\"total\":");num((I)g->d.vram);
   str(",\"used\":");num(g->used);str(",\"load\":");num(load(g));
   str(",\"temp\":");num(g->temp);str(",\"fan\":");num(g->fan);put('}');
 }
 str("]}\n");output[pos]=0;
}
#ifndef TEST
void start(void){
 P in=GetStdHandle((U)-10),out=GetStdHandle((U)-11);
 B c;U n=0,iter=0;
 while(ReadFile(in,&c,1,&n,0)&&n==1){
   if(c!='?')continue;
   if(!iter || !(iter%60) || (!ncard&&!(iter%10)))enumerate();
   if(!iter||(!(iter%15)&&(!samples||!counters[0]||!counters[1])))openCounters();
   iter++;collect();temperatures();format();
   U written=0;
   while(written<pos){
    U r=0;if(!WriteFile(out,output+written,pos-written,&r,0)||!r)goto done;
    written+=r;
   }
 }
done:
 if(query)PdhCloseQuery(query);
 closeCards();ExitProcess(0);
}
#endif
