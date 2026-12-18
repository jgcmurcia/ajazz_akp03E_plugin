/* GenAudio. Windows 10/11 x64 Core Audio bridge.
   No microphone, sound capture, sockets, files or settings database.
   stdin frames: ? (meters), R (rescan), S/C/M/+/- then two decimal digits
   then the endpoint ID in hex UTF-16LE. stdout: one JSON line per request. */
typedef unsigned short W;
typedef unsigned int U;
typedef int H;
typedef void *P;
typedef struct {U a; W b,c; unsigned char d[8];} Guid;
typedef struct {Guid guid; U pid;} Key;
typedef struct {W vt, a,b,c; W* text; P reserved;} PV;
_Static_assert(sizeof(Guid)==16 && sizeof(Key)==20 && sizeof(PV)==24,"x64 ABI");
extern H CoInitializeEx(P,U);
extern void CoUninitialize(void);
extern H CoCreateInstance(const Guid*,P,U,const Guid*,P*);
extern void CoTaskMemFree(P);
extern H PropVariantClear(PV*);
extern P GetStdHandle(U);
extern int ReadFile(P,P,U,U*,P);
extern int WriteFile(P,const void*,U,U*,P);
extern void ExitProcess(U);
#define SLOT(o,n) ((*(P**)(o))[n])
#define FN(o,n,...) ((H(*)(P,__VA_ARGS__))SLOT(o,n))
static void release(P obj) {if(obj)((U(*)(P))SLOT(obj,2))(obj);}
static const Guid clsEnum={0xbcde0395,0xe52f,0x467c,{0x8e,0x3d,0xc4,0x57,0x92,0x91,0x69,0x2e}};
static const Guid iidEnum={0xa95664d2,0x9614,0x4f35,{0xa7,0x46,0xde,0x8d,0xb6,0x36,0x17,0xe6}};
static const Guid iidVolume={0x5cdf2c82,0x841e,0x4546,{0x97,0x22,0x0c,0xf7,0x40,0x78,0x22,0x9a}};
static const Guid iidMeter={0xc02216f6,0x8c67,0x4b5b,{0x9d,0,0xd0,8,0xe7,0x3e,0,0x64}};
static const Guid clsPolicy={0x870af99c,0x171d,0x4f9e,{0xaf,0x0d,0xe6,0x3d,0xf4,0x0c,0x2b,0xc9}};
static const Guid iidPolicy={0xf8679f50,0x850a,0x41cf,{0x9c,0x72,0x43,0x0f,0x29,2,0x90,0xc8}};
static const Key friendly={{0xa45c254e,0xdf1c,0x4efd,{0x80,0x20,0x67,0xd1,0x46,0xa8,0x50,0xe0}},14};
static const Key adapter={{0x026e516e,0xb814,0x414b,{0x83,0xcd,0x85,0x6d,0x6f,0xef,0x48,0x22}},2};
enum { LIMIT=64, IDLEN=512, NAMELEN=256, RENDER=0, ACTIVE=1 };
typedef struct { W id[IDLEN],name[NAMELEN],iface[NAMELEN]; P device,volume,meter; } Endpoint;
static Endpoint list[LIMIT];
static W defs[3][IDLEN];
static U count;
static P enumerator;
static W *getid(P d) {
 W *s=0;
 if(d && FN(d,5,W**)(d,&s)>=0) return s;
 return 0;
}
static int copy(W *dst,const W *src,U limit){
 U i=0;
 if(src) while(i+1<limit && src[i]){dst[i]=src[i];i++;}
 dst[i]=0;return src && i && !src[i];
}
static int same(const W *a,const W *b){
 while(*a && *a==*b){a++;b++;}
 return *a==*b;
}
static void prop(P store,const Key *k,W *out){
 PV pv={0};
 out[0]=0;
 if(store && FN(store,5,const Key*,PV*)(store,k,&pv)>=0){
   if(pv.vt==31)copy(out,pv.text,NAMELEN);
   PropVariantClear(&pv);
 }
}
static P activate(P dev,const Guid *iid){
 P out=0;
 if(FN(dev,3,const Guid*,U,P,P*)(dev,iid,23,0,&out)<0)return 0;
 return out;
}
static void clear(void){
 for(U i=0;i<count;i++){release(list[i].volume);release(list[i].meter);release(list[i].device);}
 count=0;
}
/* Only IMMDeviceEnumerator::EnumAudioEndpoints(eRender,DEVICE_STATE_ACTIVE).
   A target coming from the UI must also be present in this local list. */
static int refresh(void){
 P coll=0; U total=0;
 clear();
 if(!enumerator && CoCreateInstance(&clsEnum,0,1,&iidEnum,&enumerator)<0)return 0;
 if(FN(enumerator,3,U,U,P*)(enumerator,RENDER,ACTIVE,&coll)<0){
  release(enumerator);enumerator=0;return 0;
 }
 if(FN(coll,3,U*)(coll,&total)<0){release(coll);return 0;}
 for(U i=0;i<total && count<LIMIT;i++) {
   P dev=0,store=0;
   if(FN(coll,4,U,P*)(coll,i,&dev)<0 || !dev)continue;
   W *id=getid(dev);Endpoint *e=&list[count];
   int ok=copy(e->id,id,IDLEN);CoTaskMemFree(id);
   if(!ok){release(dev);continue;}
   e->device=dev;
   if(FN(dev,4,U,P*)(dev,0,&store)<0)store=0;
   prop(store,&friendly,e->name);prop(store,&adapter,e->iface);release(store);
   e->volume=activate(dev,&iidVolume);e->meter=activate(dev,&iidMeter);count++;
 }
 release(coll);return 1;
}
static void readDefaults(void){
 for(U role=0;role<3;role++){
  P dev=0;defs[role][0]=0;
  if(enumerator && FN(enumerator,4,U,U,P*)(enumerator,RENDER,role,&dev)>=0){
   W *id=getid(dev);
   if(!copy(defs[role],id,IDLEN))defs[role][0]=0;
   CoTaskMemFree(id);release(dev);
  }
 }
}
static int online(Endpoint *e) {
 U st=0;
 return FN(e->device,6,U*)(e->device,&st)>=0 && st==ACTIVE;
}
static float level(P vol){
 float f=-1;
 if(!vol || FN(vol,9,float*)(vol,&f)<0 || !(f>=0 && f<=1))return -1;
 return f;
}
static int muted(P vol){
 int m=-1;
 if(!vol || FN(vol,15,int*)(vol,&m)<0)return -1;
 return m!=0;
}
static int setLevel(P vol,float v){
 if(!vol)return 0;
 if(v<0)v=0;
 if(v>1)v=1;
 return FN(vol,7,float,P)(vol,v,0)>=0;
}
static const char *change(Endpoint *e,char op,int n){
 if(!e || !online(e))return "missing";
 if(op=='S'||op=='C'){
   P policy=0;
   /* IPolicyConfig is an undocumented Windows interface. Do not report a
      change until the host sees the new default IDs on a readback. */
   if(CoCreateInstance(&clsPolicy,0,1,&iidPolicy,&policy)<0)return "policy";
   if(n && !same(e->id,defs[0])){
    float current=level(e->volume),cap=(float)n/100;
    if(current<0 || (current>cap && !setLevel(e->volume,cap))){release(policy);return "cap";}
    float after=level(e->volume);
    if(after<0 || after>cap+0.002f){release(policy);return "cap";}
   }
   int fail=0;
   for(U role=0;role<(op=='C'?3u:2u);role++){
    if(!same(e->id,defs[role]) && FN(policy,13,const W*,U)(policy,e->id,role)<0)fail=1;
   }
   release(policy);return fail?"policy":"ok";
 }
 if(!same(e->id,defs[0]))return "stale";
 if(op=='M'){
   int m=muted(e->volume);
   if(m<0 || FN(e->volume,14,int,P)(e->volume,!m,0)<0)return "volume";
   return "ok";
 }
 if((op=='+'||op=='-') && n>=1 && n<=10){
   float old=level(e->volume);
   if(old<0 || !setLevel(e->volume,old+(op=='+'?n:-n)*0.01f))return "volume";
   return "ok";
 }
 return "invalid";
}
static const char hex[]="0123456789abcdef";
static int matches(const W *id,const char *s,U len){
 U p=0;
 while(*id){
   if(p+4>len)return 0;
   W w=*id++;
   if(s[p++]!=hex[(w>>4)&15] || s[p++]!=hex[w&15] ||
      s[p++]!=hex[w>>12] || s[p++]!=hex[(w>>8)&15])return 0;
 }
 return len==p;
}
static char out[512*1024]; static U pos;
static void put(char ch){if(pos<sizeof(out)-1)out[pos++]=ch;}
static void str(const char *s){while(*s)put(*s++);}
static void number(int n){
 if(n<0){str("-1");return;}
 if(n>=10)number(n/10);
 put('0'+n%10);
}
static void wide(const W *s){
 put('"');
 while(*s){
  W w=*s++;
  if(w>=32 && w<=126 && w!='"' && w!='\\'){put((char)w);continue;}
  str("\\u");for(int k=12;k>=0;k-=4)put(hex[(w>>k)&15]);
 }
 put('"');
}
static void report(const char *status){
 pos=0;str("{\"status\":\"");str(status);str("\",\"defaults\":[");
 for(int k=0;k<3;k++){if(k)put(',');wide(defs[k]);}
 str("],\"items\":[");
 int prior=0;
 for(U i=0;i<count;i++){
  Endpoint *e=&list[i];
  if(!online(e))continue;
  if(prior++)put(',');
  str("{\"id\":");wide(e->id);str(",\"name\":");wide(e->name);str(",\"iface\":");wide(e->iface);
  float v=level(e->volume);str(",\"vol\":");number(v<0?-1:(int)(v*100+0.5f));
  str(",\"mute\":");number(muted(e->volume));
  float peak=-1;
  if(!e->meter || FN(e->meter,3,float*)(e->meter,&peak)<0 || !(peak>=0 && peak<=1))peak=-1;
  str(",\"peak\":");number(peak<0?-1:(int)(peak*100000+0.5f));put('}');
 }
 str("]}\n");out[pos]=0;
}
static const char *command(const char *line,U len){
 if(len<7 || line[1]<'0'||line[1]>'9'||line[2]<'0'||line[2]>'9')return "invalid";
 int n=(line[1]-'0')*10+(line[2]-'0');
 for(U i=0;i<count;i++){
  if(matches(list[i].id,line+3,len-3))return change(&list[i],line[0],n);
 }
 return "missing";
}
static void dispatch(char *line,U len){
 int query=len==1 && (*line=='R' || *line=='?');
 int rescan=!enumerator || (len && (*line=='R'||*line=='C'||*line=='S'));
 if(rescan && !refresh()){readDefaults();report("audio");return;}
 readDefaults();
 const char *status=query?"ok":command(line,len);
 if(!query)readDefaults();
 report(status);
}
#ifndef GEN_TEST
static char input[8192],line[4096];
void start(void){
 P in=GetStdHandle((U)-10),dest=GetStdHandle((U)-11);
 if(CoInitializeEx(0,0)<0){ExitProcess(2);return;}
 U n=0,r=0;
 while(ReadFile(in,input,sizeof(input),&r,0) && r){
  for(U i=0;i<r;i++){
   char c=input[i];
   if(c=='\r')continue;
   if(c!='\n'){if(n>=sizeof(line))goto done;line[n++]=c;continue;}
   dispatch(line,n);n=0;
   U w=0;
   while(w<pos){U x=0;if(!WriteFile(dest,out+w,pos-w,&x,0)||!x)goto done;w+=x;}
  }
 }
done:
 clear();release(enumerator);CoUninitialize();ExitProcess(0);
}
#endif
