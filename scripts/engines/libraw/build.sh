#!/usr/bin/env bash
# Builds NATA's libraw engine in the pinned Emscripten image and vendors it into src/app/platform/engines/libraw/
# (the steps are in scripts/engines/libraw/inner.sh). Needs Docker and network access. The output is committed.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
docker run --rm --platform linux/amd64 --cpus 4 --memory 5g -e OWNER="$(id -u):$(id -g)" \
  -v "$ROOT:/work" -w /work emscripten/emsdk:5.0.7 bash scripts/engines/libraw/inner.sh
