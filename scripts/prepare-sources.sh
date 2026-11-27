#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
dest="${1:-$root/upstream}"
mkdir -p "$dest"
dest="$(cd "$dest" && pwd)"
while IFS=$'\t' read -r name url revision; do
    src="$dest/$name"
    if [ ! -e "$src" ]; then
        git init -q "$src"
        git -C "$src" remote add origin "$url"
        git -C "$src" fetch --depth=1 origin "$revision"
        git -C "$src" switch --detach "$revision"
    fi
    git -C "$src" merge-base --is-ancestor "$revision" HEAD
    patch="$root/patches/$name.patch"
    if [ -f "$patch" ] && ! git -C "$src" apply --reverse --check "$patch" 2>/dev/null; then
        git -C "$src" apply --check "$patch"
        git -C "$src" apply "$patch"
    fi
    if [ "$name" = schwung ]; then
        git -C "$src" submodule update --init --recursive
    fi
done < "$root/sources.tsv"
