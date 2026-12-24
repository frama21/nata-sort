#!/usr/bin/env bash
# Builds NATA's jxl engine in the pinned Docker image and vendors it into src/app/platform/engines/jxl/
# (the steps are in scripts/engines/jxl/inner.sh). Needs Docker and network access. The output is committed.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
docker run --rm --platform linux/amd64 --cpus 4 --memory 5g --user "$(id -u):$(id -g)" -e HOME=/tmp -e CARGO_HOME=/tmp/nata-jxl-cargo \
  -v "$ROOT:/work" -w /work "rust:1.100-slim-trixie@sha256:bdf548b9314415469f081d13981d641e7720fb716ca288af2006993cdf8fd819" bash scripts/engines/jxl/inner.sh
