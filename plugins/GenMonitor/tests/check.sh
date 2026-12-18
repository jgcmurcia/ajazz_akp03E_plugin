#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
for src in io.gendeck.genmonitor.sdPlugin/{settings.js,plugin/*.js}; do node --check "$src"; done
gcc -mabi=ms -mno-red-zone -ffreestanding -O2 -Wall -Wextra -Werror -fshort-wchar -fno-strict-aliasing -o tests/mock tests/mock.c
node tests/test.cjs
node tests/panel.cjs
