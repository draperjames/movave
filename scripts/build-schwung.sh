#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
src="${SCHWUNG_SOURCE:-$PWD/upstream/schwung}"
docker build -t movave-schwung-builder "$src"
docker run --rm -v "$src:/build" -w /build golang:1.26-bookworm sh -ec '
    git config --global --add safe.directory /build
    scripts/build-manager.sh
'
docker run --rm -v "$src:/build" movave-schwung-builder
