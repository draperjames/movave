#!/usr/bin/env bash
# Render the README previews into docs/previews from the patched sources.
set -euo pipefail
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
firmware="${SMK37_SOURCE:-$PWD/upstream/smk37_open}"
flags=(-std=c11 -D_POSIX_C_SOURCE=200809L -DFM1_HOST_TEST -DSMK37_MODEL_ELITE=1 -O1
  -I"$firmware/sdk/include" -I"$firmware/app")
"${CC:-cc}" "${flags[@]}" -Wall -Wextra -Werror \
  "$firmware/app/schwung_remote.c" tests/virtual-controller.c -o "$out/virtual-controller"
python3 scripts/extract-lcd.py "$firmware/app/screen.c" "$out/lcd.inc"
# The excerpt carries painter state that draw_remote does not use.
"${CC:-cc}" "${flags[@]}" -DLCD_EXCERPT="\"$out/lcd.inc\"" -Wall -Wextra -Werror \
  -Wno-unused-variable -Wno-unused-function tests/lcd-render.c -o "$out/lcd-render"
SMK37_SIMULATOR="$out/virtual-controller" LCD_RENDER="$out/lcd-render" \
  node scripts/render-previews.mjs "${1:-docs/previews}"
