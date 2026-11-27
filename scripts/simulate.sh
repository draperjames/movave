#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
firmware="${SMK37_SOURCE:-$PWD/upstream/smk37_open}"
"${CC:-cc}" -std=c11 -D_POSIX_C_SOURCE=200809L -DFM1_HOST_TEST -DSMK37_MODEL_ELITE=1 \
  -fsanitize=address,undefined -O1 -g -Wall -Wextra -Werror \
  -I"$firmware/sdk/include" -I"$firmware/app" \
  "$firmware/app/schwung_remote.c" tests/virtual-controller.c -o "$out/virtual-controller"
case "${1:-}" in
  --manual) "$out/virtual-controller" ;;
  '') node tests/loopback.mjs "$out/virtual-controller" ;;
  *) printf 'Usage: %s [--manual]\n' "$0" >&2; exit 2 ;;
esac
