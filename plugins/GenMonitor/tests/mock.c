/* Offline Microsoft ABI test for the native collector. No hardware access. */
#include "../engine/monitor.c"
#define SYS __attribute__((sysv_abi))
extern SYS long read(int,void*,unsigned long);
extern SYS long write(int,const void*,unsigned long);
extern SYS void _exit(int) __attribute__((noreturn));
static void check(int ok){if(!ok)_exit(90);}
P GetStdHandle(U p){return (P)(unsigned long)(p==(U)-10?0:1);}
int ReadFile(P h,P b,U n,U *r,P o){
 (void)o;long k=read((int)(long)h,b,n);if(k<0)return 0;*r=k;return 1;
}
int WriteFile(P h,const void *b,U n,U *r,P o){
 (void)o;long k=write((int)(long)h,b,n>95?95:n);if(k<0)return 0;*r=k;return 1;
}
void ExitProcess(U code){_exit(code);}
typedef struct {P *vt;int idx;} Mock;
static Mock f,device[3];
static P factoryVt[13],devVt[11];
static int enum1(P obj,U n,P *out){
 check(obj==&f);if(n>=3)return -1;
 device[n]=(Mock){devVt,(int)n};*out=&device[n];return 0;
}
static U rel(P obj){check(!!obj);return 1;}
static int desc1(P obj,Desc *d){
 int i=((Mock*)obj)->idx;
 const W *s=i==0?L"Display (TM)":i==1?L"Display Pro":L"Software";
 for(int j=0;;j++){d->label[j]=s[j];if(!s[j])break;}
 d->vendor=4098;d->device=160+i;d->flags=i==2?2:0;d->vram=i?(16ULL<<30):(1ULL<<29);
 d->id=(Luid){0xd1+i,i?0xf0000012:0};
 return 0;
}
int CreateDXGIFactory1(const B* guid,P *out){
 check(guid[0]==0x78&&guid[15]==0x87);
 factoryVt[2]=devVt[2]=(P)rel;factoryVt[12]=(P)enum1;devVt[10]=(P)desc1;
 f.vt=factoryVt;*out=&f;return 0;
}
int D3DKMTOpenAdapterFromLuid(Adapter* a){a->handle=a->id.lo;return 0;}
int D3DKMTCloseAdapter(U* x){check(*x==0xd1||*x==0xd2);return 0;}
int D3DKMTQueryAdapterInfo(Info* info){
 check(info->size==64&&info->kind==62);
 if(info->handle==0xd1)return -1;
 Perf *p=info->data;p->temp=678;p->fan=1234;return 0;
}
static int slots[4],count;
int PdhOpenQueryW(const W* name,Q data,P *q){
 check(!name&&!data);*q=slots;count=0;return 0;
}
int PdhAddEnglishCounterW(P q,const W* path,Q data,P* c){
 check(q==slots&&!data&&count<4&&after(path,"(*)"));
 *c=&slots[count++];return 0;
}
int PdhCollectQueryData(P q){check(q==slots);return 0;}
int PdhCloseQuery(P q){check(q==slots);return 0;}
int PdhGetFormattedCounterArrayW(P c,U fmt,U *bytes,U *n,Item *out){
 check(fmt==0x200&&*bytes>=sizeof(Item)*8);
 if(c==&slots[0]){
  out[0]=(Item){L"pid_3_luid_0x00000000_0x000000D1_phys_0_eng_0_engtype_3D",0,0,9};
  out[1]=(Item){L"pid_4_luid_0xf0000012_0x000000D2_phys_0_eng_3_engtype_3D",0,0,40};
  out[2]=(Item){L"pid_8_luid_0xF0000012_0x000000d2_phys_0_eng_3_engtype_3D",1,0,31.8};
  out[3]=(Item){L"pid_8_luid_0xf0000012_0x000000d2_phys_0_eng_1_engtype_COPY",1,0,51};
  out[4]=(Item){L"pid_8_luid_0xf0000012_0x000000d2_phys_0_eng_2_engtype_VIDEO",99,0,100};
  out[5]=(Item){L"pid_3_luid_0x00000000_0x000000D2_phys_0_eng_0_engtype_3D",0,0,98};
  out[6]=(Item){L"garbage",0,0,100};
  out[7]=(Item){L"pid_1_luid_0xf0000012_0x000000D2_phys_0_eng_9999999_engtype_3D",0,0,999};
  *n=8;
 }else if(c==&slots[1]){
  out[0]=(Item){L"luid_0xf0000012_0x000000d2_phys_0",0,0,(double)(8ULL<<30)};
  *n=1;
 }else{
  out[0]=(Item){L"Realtek",0,0,c==&slots[2]?12500000:250000};
  out[1]=(Item){L"VPN",0,0,123};
  out[2]=(Item){L"_Total",0,0,90000000};
  *n=3;
 }
 return 0;
}
static B sample[1000];
static void word(int off,U x){for(U j=0;j<4;j++)sample[off+j]=x>>(8*j);}
static void ascii(int off,const char *s){while(*s)sample[off++]=*s++;}
P OpenFileMappingW(U perm,int b,const W* path){
 check(perm==4&&!b&&after(path,"hwinfo_sens_sm2"));return sample;
}
B* MapViewOfFile(P h,U perm,U x,U y,Q z){check(h==sample&&perm==4&&!x&&!y&&!z);return sample;}
int UnmapViewOfFile(P h){check(h==sample);return 1;}
int CloseHandle(P h){check(h==sample);return 1;}
Q VirtualQuery(P h,P ptr,Q size){
 check(h==sample&&size==48);Memory *m=ptr;m->address=h;m->bytes=sizeof(sample);m->state=0x1000;m->protect=2;
 return size;
}
SYS int main(void){
 ascii(0,"SiWH");word(12,1780000000);word(20,48);word(24,264);word(28,1);
 word(32,312);word(36,316);word(40,1);
 ascii(56,"CPU [#0]");word(312,1);ascii(324,"CPU (Tctl/Tdie)");ascii(580,"C");
 union {double d;B a[8];} v={63.5};
 for(U j=0;j<8;j++)sample[596+j]=v.a[j];
 cpuTemp=-1;shared(sample,600);check(cpuTemp==-1);
 word(40,0xffffffff);shared(sample,sizeof(sample));check(cpuTemp==-1);
 word(40,1);shared(sample,sizeof(sample));check(cpuTemp==635);
 start();return 1;
}
