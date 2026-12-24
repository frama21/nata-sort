#!/usr/bin/env bash
# Builds NATA's vc5 engine in the pinned Docker image and vendors it into src/app/platform/engines/vc5/
# (the steps are in scripts/engines/vc5/inner.sh). Needs Docker and network access. The output is committed.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
docker run --rm --platform linux/amd64 --cpus 4 --memory 5g --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -v "$ROOT:/work" -w /work emscripten/emsdk:5.0.7 bash scripts/engines/vc5/inner.sh
