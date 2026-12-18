/* GenPC x64: only a fixed action number and a bounded repeat count.
   Does not accept command strings, file names or arbitrary key codes. */
typedef unsigned char B;
typedef unsigned short W;
typedef unsigned int U;
typedef unsigned long long Q;
typedef void *P;
typedef struct {U type,pad;W key,scan;U flags,time,pad2;Q extra,tail;} Input;
typedef struct {U count,low,high,attr;} Privilege;
_Static_assert(sizeof(Input)==40 && sizeof(Privilege)==16 && sizeof(P)==8,"x64");
extern P GetStdHandle(U);
extern int ReadFile(P,P,U,U*,P);
extern void ExitProcess(U);
extern U SendInput(U,Input*,int);
extern int LockWorkStation(void);
extern B SetSuspendState(B,B,B);
extern P GetCurrentProcess(void);
extern int OpenProcessToken(P,U,P*);
extern int LookupPrivilegeValueW(const W*,const W*,P);
extern int AdjustTokenPrivileges(P,int,Privilege*,U,P,P);
extern U GetLastError(void);
extern int CloseHandle(P);
extern int CoInitializeEx(P,U);
extern void CoUninitialize(void);
extern void CoTaskMemFree(P);
extern int SHGetKnownFolderPath(const B*,U,P,W**);
extern long long ShellExecuteW(P,const W*,const W*,P,P,int);
extern U GetSystemDirectoryW(W*,U);
static int standby(void){
 P token=0;Privilege p={1,0,0,2};
 /* Only enable the local sleep/shutdown right already assigned to this process.
    No elevation, no policy changes, no fallback to shutdown or hibernation. */
 if(!OpenProcessToken(GetCurrentProcess(),0x28,&token))return 0;
 int ok=LookupPrivilegeValueW(0,L"SeShutdownPrivilege",&p.low)
        && AdjustTokenPrivileges(token,0,&p,0,0,0) && GetLastError()==0;
 CloseHandle(token);
 return ok && SetSuspendState(0,0,0);
}
static int launch(U act){
 static const B downloads[16]={0x90,0xe2,0x4d,0x37,0x3f,0x12,0x65,0x45,0x91,0x64,0x39,0xc4,0x92,0x5e,0x46,0x7b};
 static W file[512];
 const W *path=0;W *folder=0;
 int init=CoInitializeEx(0,2);
 if(act==4 && SHGetKnownFolderPath(downloads,0,0,&folder)>=0)path=folder;
 if(act==10){
   U n=GetSystemDirectoryW(file,490);
   if(n && n<490){
    const W *tail=L"\\calc.exe";U i=0;
    do{file[n+i]=tail[i];}while(tail[i++]);
    path=file;
   }
 }
 if(act==13)path=L"ms-settings:sound";
 if(act==14)path=L"ms-settings:apps-volume";
 if(act==16)path=L"ms-settings:bluetooth";
 int ok=path&&ShellExecuteW(0,L"open",path,0,0,1)>32;
 if(folder)CoTaskMemFree(folder);
 if(init>=0)CoUninitialize();
 return ok;
}
#define WIN 0x5b
#define CTRL 0x11
#define SHIFT 0x10
static const B combos[32][3]={
 [1]={WIN,'D'},[2]={WIN,9},[3]={WIN,'E'},[5]={WIN,SHIFT,'S'},[6]={WIN,0x2c},
 [7]={CTRL,SHIFT,27},[8]={WIN,'I'},[9]={WIN,'V'},[15]={WIN,'P'},
 [17]={CTRL,SHIFT,'T'},[18]={CTRL,'T'},[19]={WIN,'Z'},[20]={WIN,'K'},
 [21]={WIN,'S'},[22]={WIN,'R'},[23]={WIN,0xbe},[24]={WIN,'H'},
 [25]={CTRL,0x6d},[26]={CTRL,0x6b},[27]={CTRL,'0'},
 [28]={CTRL,SHIFT,9},[29]={CTRL,9},[30]={WIN,CTRL,0x25},[31]={WIN,CTRL,0x27}
};
static int chord(const B *keys){
 Input a[6]={0};U len=keys[2]?3u:2u;
 for(U i=0;i<len;i++){
   W vk=keys[i];
   U extended=(vk==WIN||vk==0x2c||vk==0x25||vk==0x27)?1u:0u;
   a[i].type=1;a[i].key=vk;a[i].flags=extended;
   a[2*len-i-1]=a[i];a[2*len-i-1].flags|=2;
 }
 U sent=SendInput(2*len,a,sizeof(Input));
 if(sent && sent<2*len){
  U n=sent<=len?sent:2*len-sent;
  SendInput(n,a+2*len-n,sizeof(Input));
 }
 return sent==2*len;
}
static int execute(U id,U times){
 if(!id||id>31||!times||times>3)return 0;
 if(times!=1 && !(id==25||id==26||id==28||id==29||id==30||id==31))return 0;
 if(id==11)return LockWorkStation()!=0;
 if(id==12)return standby();
 if(!combos[id][0])return launch(id);
 for(U n=0;n<times;n++)if(!chord(combos[id]))return 0;
 return 1;
}
#ifndef GEN_TEST
void start(void){
 B b[2]={0};U n=0;
 if(!ReadFile(GetStdHandle((U)-10),b,2,&n,0)||n!=2){ExitProcess(2);return;}
 ExitProcess(execute(b[0],b[1])?0:1);
}
#endif
