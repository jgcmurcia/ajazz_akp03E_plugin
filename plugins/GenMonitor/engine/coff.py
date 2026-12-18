"""Assemble GCC AT&T assembly for x64 Windows with LLVM's COFF backend."""
import ctypes as c, re, sys
lib=c.CDLL("libLLVM.so.19.1")
P=c.c_void_p
I=c.c_int
S=c.c_char_p
def api(n,t,*args):
 fn=getattr(lib,'LLVM'+n);fn.restype=t;fn.argtypes=args;return fn
for part in ['TargetInfo','Target','TargetMC','AsmParser','AsmPrinter']: api('InitializeX86'+part,None)()
triple=b'x86_64-pc-windows-msvc'
m=api('ModuleCreateWithName',P,S)(b'win64')
api('SetTarget',None,P,S)(m,triple)
target=P();msg=S()
if api('GetTargetFromTriple',I,S,P,P)(triple,c.byref(target),c.byref(msg)):raise RuntimeError(msg.value)
tm=api('CreateTargetMachine',P,P,S,S,S,I,I,I)(target,triple,b'generic',b'',2,0,0)
s=open(sys.argv[1]).read()
s=re.sub(r'(?m)^[ \t]*\.(?:file|size|type|ident|hidden|local|section\s+.note)[^\n]*','',s)
s=re.sub(r'(?m)^\s*\.section\s+\.rodata[^\n]*',r'.section .rdata,"dr"',s)
s=re.sub(r'(?m)^\s*\.section\s+\.data.rel[^\n]*',r'.data',s)
comm=r"\.comm\s+([\w.]+),(\d+),(\d+)"
bss="".join(".balign "+align+"\n"+name+":\n.zero "+size+"\n" for name,size,align in re.findall(comm,s))
s=".bss\n"+bss+"\n.text\n"+re.sub(comm,"",s)
s=s.replace('@PLT','').encode()
api('SetModuleInlineAsm2',None,P,S,c.c_size_t)(m,s,len(s))
if api('TargetMachineEmitToFile',I,P,P,S,I,P)(tm,m,sys.argv[2].encode(),1,c.byref(msg)):raise RuntimeError(msg.value)
