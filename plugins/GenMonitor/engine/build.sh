#!/bin/bash
# Linux build. Requires GCC x86_64, binutils with i386pep, python3, libLLVM 19.
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
# Minimal import libraries for precisely the OS functions used by the bridge.
implib() {
 local name=$1
 shift
 printf 'LIBRARY %s.dll\nEXPORTS\n' "$name" >"$tmp/$name.def"
 printf '%s\n' "$@" >>"$tmp/$name.def"
 { echo .text; for symbol in "$@"; do printf '.globl %s\n%s:\n' "$symbol" "$symbol"; done; echo ret; } >"$tmp/stubs.s"
 python3 coff.py "$tmp/stubs.s" "$tmp/stubs.obj"
 ld -mi386pep -shared --no-insert-timestamp --out-implib "$tmp/$name.a" -o "$tmp/$name.dll" "$tmp/stubs.obj" "$tmp/$name.def"
}
implib KERNEL32 GetStdHandle ReadFile WriteFile ExitProcess OpenFileMappingW MapViewOfFile UnmapViewOfFile CloseHandle VirtualQuery
implib dxgi CreateDXGIFactory1
implib GDI32 D3DKMTOpenAdapterFromLuid D3DKMTQueryAdapterInfo D3DKMTCloseAdapter
implib pdh PdhOpenQueryW PdhAddEnglishCounterW PdhCollectQueryData PdhGetFormattedCounterArrayW PdhCloseQuery
gcc -S -std=c11 -O2 -Wall -Wextra -Werror -fno-strict-aliasing -mabi=ms -mno-red-zone -fshort-wchar -fno-stack-protector -fno-asynchronous-unwind-tables -fno-ident -fpie -ffreestanding -fno-jump-tables -Wframe-larger-than=2048 monitor.c -o "$tmp/monitor.s"
python3 coff.py "$tmp/monitor.s" "$tmp/monitor.obj"
ld -mi386pep --entry start --subsystem windows:6.02 --no-insert-timestamp --nxcompat --dynamicbase --high-entropy-va --enable-reloc-section -s -o ../io.gendeck.genmonitor.sdPlugin/plugin/GenMonitorCore.exe "$tmp/monitor.obj" "$tmp"/*.a
