/* Test-only mock of Windows COM vtables and stdio, using the Microsoft x64 ABI.
   There is deliberately no capture endpoint. The enumerator rejects eCapture. */
#include "../engine/audio.c"
#define SYS __attribute__((sysv_abi))
extern SYS long read(int,void*,unsigned long);
extern SYS long write(int,const void*,unsigned long);
extern SYS void _exit(int) __attribute__((noreturn));
static void check(int ok){if(!ok)_exit(90);}
H CoInitializeEx(P p,U mode){check(!p&&!mode);return 0;}
void CoUninitialize(void){}
void CoTaskMemFree(P p){(void)p;}
H PropVariantClear(PV* v){return (v->vt==31)?0:-1;}
P GetStdHandle(U p){return (P)(unsigned long)(p==(U)-10?0:1);}
int ReadFile(P h,P b,U n,U *r,P o){
 (void)o;long k=read((int)(long)h,b,n);if(k<0)return 0;*r=k;return 1;
}
int WriteFile(P h,const void *b,U n,U *r,P o){
 (void)o;long k=write((int)(long)h,b,n);if(k<0)return 0;*r=k;return 1;
}
void ExitProcess(U code){_exit(code);}
typedef struct {P *vt;int idx;} Mock;
static Mock en,coll,policy,dev[3],vol[3],meter[3],store[3];
static W* ids[]={L"{0.0.0.00000000}.{D-19}",L"{0.0.0.00000000}.{A-45}",L"{0.0.0.00000000}.{T-09}"};
static W* names[]={L"Auriculares",L"Altavoces",L"Auriculares"};
static W* ifaces[]={L"3- USB Headset",L"High Definition Audio Device",L"USB DAC"};
static float vols[]={0.18f,0.42f,0.65f};
static int mutes[3],roles[3];
static U rel(P self){(void)self;return 1;}
static H enumerate(P self,U direction,U active,P* out){check(self==&en&&direction==0&&active==1);*out=&coll;return 0;}
static H getdef(P self,U direction,U role,P* out){check(self==&en&&direction==0&&role<3);*out=&dev[roles[role]];return 0;}
static H getcount(P self,U *n){check(self==&coll);*n=3;return 0;}
static H item(P self,U n,P *out){check(self==&coll&&n<3);*out=&dev[n];return 0;}
static H openprop(Mock* self,U mode,P *out){check(mode==0);*out=&store[self->idx];return 0;}
static H readprop(Mock* self,const Key* k,PV *p){
 p->vt=31;check(k->pid==14||k->pid==2);p->text=k->pid==14?names[self->idx]:ifaces[self->idx];return 0;
}
static H ident(Mock* self,W **out){*out=ids[self->idx];return 0;}
static H state(Mock* self,U *out){(void)self;*out=1;return 0;}
static H active(Mock* self,const Guid* iid,U flags,P a,P *out){
 check(flags==23&&!a);
 if(iid->a==0xc02216f6)*out=&meter[self->idx];else{check(iid->a==0x5cdf2c82);*out=&vol[self->idx];}return 0;
}
static H readvol(Mock* self,float* x){*x=vols[self->idx];return 0;}
static H readmeter(Mock* self,float *x){*x=self->idx==0?.45f:0;return 0;}
static H readmute(Mock* self,int* x){*x=mutes[self->idx];return 0;}
static H writevol(Mock* self,float x,P a){check(x>=0&&x<=1&&!a);vols[self->idx]=x;return 0;}
static H writemute(Mock* self,int x,P a){check(!a);mutes[self->idx]=x;return 0;}
static H setdef(P self,const W* id,U role){
 check(self==&policy&&role<3);
 for(int i=0;i<3;i++)if(same(ids[i],id)){roles[role]=i;return 0;}
 return -1;
}
H CoCreateInstance(const Guid *cls,P p,U f,const Guid *iid,P* dest){
 check(!p&&f==1);
 if(cls->a==0xbcde0395 && iid->a==0xa95664d2)*dest=&en;
 else{check(cls->a==0x870af99c&&iid->a==0xf8679f50);*dest=&policy;}
 return 0;
}
SYS int main(void){
 static P et[]={[2]=rel,[3]=enumerate,[4]=getdef},ct[]={[2]=rel,[3]=getcount,[4]=item};
 static P dt[]={[2]=rel,[3]=active,[4]=openprop,[5]=ident,[6]=state},pt[]={[2]=rel,[13]=setdef};
 static P vt[]={[2]=rel,[7]=writevol,[9]=readvol,[14]=writemute,[15]=readmute};
 static P mt[]={[2]=rel,[3]=readmeter},st[]={[2]=rel,[5]=readprop};
 en.vt=et;coll.vt=ct;policy.vt=pt;
 for(int k=0;k<3;k++){
  dev[k]=(Mock){dt,k};vol[k]=(Mock){vt,k};meter[k]=(Mock){mt,k};store[k]=(Mock){st,k};
 }
 start();
 return 0;
}
