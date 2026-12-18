/* Test-only substitutes. No system events, sleeping or launching apps. */
#define GEN_TEST
#include "../engine/pc.c"
#define SYS __attribute__((sysv_abi))
extern SYS void abort(void);
static int pressed,locked,slept,opened,allowed,priv,inputs;
static void check(int ok){if(!ok)abort();}
static int eq(const W *a,const W *b){while(*a&&*b&&*a==*b){a++;b++;}return *a==*b;}
U SendInput(U n,Input* a,int w){
 check(w==40&&(n==4||n==6));
 for(U i=0;i<n/2;i++)check(a[i].key&&a[i].type==1&&a[n-i-1].key==a[i].key&&a[n-i-1].flags==(a[i].flags|2));
 pressed=a[n/2-1].key;inputs++;return n;
}
int LockWorkStation(void){locked++;return 1;}
B SetSuspendState(B a,B b,B c){check(!a&&!b&&!c&&priv);slept++;return 1;}
P GetCurrentProcess(void){return &locked;}
int OpenProcessToken(P a,U b,P *token){check(a==&locked&&b==0x28);*token=&priv;return allowed;}
int LookupPrivilegeValueW(const W* p,const W* k,P id){check(!p&&eq(k,L"SeShutdownPrivilege"));*(U*)id=12;return 1;}
int AdjustTokenPrivileges(P token,int clear,Privilege* t,U a,P b,P c){
 check(token==&priv&&!clear&&t->count==1&&t->low==12&&t->attr==2&&!a&&!b&&!c);priv=1;return 1;
}
U GetLastError(void){return 0;}
int CloseHandle(P p){return p==&priv;}
int CoInitializeEx(P p,U n){check(!p&&n==2);return 0;}
void CoUninitialize(void){}
void CoTaskMemFree(P p){check(p!=0);}
int SHGetKnownFolderPath(const B* guid,U flags,P token,W** p){check(guid[0]==0x90&&guid[15]==0x7b&&!flags&&!token);*p=L"Downloads";return 0;}
long long ShellExecuteW(P p,const W* op,const W* file,P extra,P wd,int mode){
 check(!p&&eq(op,L"open")&&!extra&&!wd&&mode==1);
 check(eq(file,L"Downloads")||eq(file,L"C:\\Windows\\System32\\calc.exe")||eq(file,L"ms-settings:sound")||eq(file,L"ms-settings:apps-volume")||eq(file,L"ms-settings:bluetooth"));
 opened++;return 33;
}
U GetSystemDirectoryW(W *s,U n){const W* path=L"C:\\Windows\\System32";U i=0;check(n>20);while(path[i]){s[i]=path[i];i++;}return i;}
SYS int main(void){
 check(!execute(12,1)&&!slept);
 allowed=1;
 for(U i=1;i<=31;i++)check(execute(i,1));
 check(opened==5&&inputs==24&&slept==1&&locked==1);
 check(!execute(0,1)&&!execute(32,1)&&!execute(12,2)&&!execute(11,3));
 check(execute(28,3)&&pressed==9&&!execute(26,4));
 check(execute(5,1)&&pressed=='S'&&execute(7,1)&&pressed==27);
 return 0;
}
