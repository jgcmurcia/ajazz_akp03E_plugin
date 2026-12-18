#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"/..
gcc -mabi=ms -mno-red-zone -ffreestanding -O2 -Wall -Wextra -Werror -fshort-wchar -fno-strict-aliasing -o checks/mock checks/mock.c
trap 'rm -f checks/mock' EXIT
node checks/test.cjs
