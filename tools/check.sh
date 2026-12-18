#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tools/prepare.py --native
trap 'rm -f plugins/GenMonitor/tests/mock plugins/GenPC/tests/pcmock' EXIT
find plugins shared tools tests -type d -name vendor -prune -o -type f \( -name '*.js' -o -name '*.cjs' \) -print0 | xargs -0 -n1 node --check
node tests/logic.cjs
node tests/lifecycle.cjs
node tests/dock.cjs
python3 -B tests/collector.py
(cd plugins/GenHub && node tests/check.cjs && node tests/editor.cjs)
(cd plugins/GenAudio && bash checks/run.sh)
(cd plugins/GenPC && gcc -mabi=ms -mno-red-zone -ffreestanding -O2 -Wall -Wextra -Werror -fshort-wchar -fno-strict-aliasing -o tests/pcmock tests/native.c && ./tests/pcmock && node tests/test.cjs)
(cd plugins/GenMonitor && bash tests/check.sh)
