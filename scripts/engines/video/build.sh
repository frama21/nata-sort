#!/usr/bin/env bash
# Builds NATA's video engine (FFmpeg libraries + nata_video.c -> WASM) in the pinned emscripten image and writes it into
# src/app/platform/engines/video/. Run from the host: scripts/engines/video/build.sh
# To use a changed FFmpeg (your right under the LGPL): change VERSION/SHA256 (or patch in build-inner.sh) and run this again.
set -euo pipefail

VERSION=9.1
# Release tarball, signature checked against the FFmpeg release key FCF9 86EA 15E6 E293 A564 4F10 B432 2F04 D676 58D8.
SHA256=1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433
IMAGE=emscripten/emsdk:5.0.7

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
CACHE="${NATA_DOWNLOADS:-$HOME/.cache/nata-engines/ffmpeg}"
TARBALL="$CACHE/ffmpeg-$VERSION.tar.xz"
mkdir -p "$CACHE" "$ROOT/src/app/platform/engines/video"
[ -f "$TARBALL" ] || curl -fL -o "$TARBALL" "https://ffmpeg.org/releases/ffmpeg-$VERSION.tar.xz"
echo "$SHA256  $TARBALL" | sha256sum -c -

docker run --rm --network none --user "$(id -u):$(id -g)" \
  -e HOME=/tmp -e VERSION="$VERSION" \
  -v "$TARBALL:/in/ffmpeg.tar.xz:ro" -v "$HERE:/recipe:ro" \
  -v "$ROOT/src/app/platform/engines/video:/out" \
  "$IMAGE" bash /recipe/build-inner.sh
