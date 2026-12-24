#!/usr/bin/env bash
# Inner build of the VC-5 decoder. Runs INSIDE the pinned Emscripten image with the repository mounted at the working
# directory (scripts/engines/vc5/build.sh). Writes src/app/platform/engines/vc5/.
# Only vc5_common, vc5_decoder and common are unpacked: nothing from dng_sdk or xmp_core ever reaches the build.
set -euo pipefail

GPR_COMMIT="446c736a38fb14f51343605c0780d347dc602f89"

ROOT="$(pwd)"
OUT="$ROOT/src/app/platform/engines/vc5"
WORK="/tmp/nata-vc5-build"
rm -rf "$WORK" && mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

# A sparse, shallow fetch of the pinned commit (git checks its content against the hash): only the three source folders
# and the licences arrive.
P="gpr"
git init -q "$WORK/$P"
git -C "$WORK/$P" remote add origin https://github.com/gopro/gpr.git
git -C "$WORK/$P" sparse-checkout set --no-cone /source/lib/vc5_common /source/lib/vc5_decoder /source/lib/common '/LICENSE*'
git -C "$WORK/$P" fetch -q --depth 1 --filter=blob:none origin "$GPR_COMMIT"
git -C "$WORK/$P" checkout -q FETCH_HEAD
cp "$ROOT/scripts/engines/vc5/nata_vc5.c" "$ROOT/scripts/engines/vc5/api.js" "$ROOT/scripts/engines/vc5/pre.js" "$WORK/"

cd "$WORK"
LIB="$P/source/lib"

# Two local patches for untrusted input; the greps fail the build if upstream changes and they no longer apply.
# 1. Refuse oversized dimensions as soon as they are parsed, before anything is allocated for them.
CHECK='nata_width = codec->image_width; nata_height = codec->image_height; if ((uint64_t)nata_width * nata_height > nata_max_pixels) return CODEC_ERROR_IMAGE_DIMENSIONS;'
sed -i "s/codec->channel_\(width\|height\) = value;\r\?$/&\n            $CHECK/" "$LIB/vc5_decoder/decoder.c"
sed -i '0,/#include "headers.h"/s//&\nextern uint64_t nata_max_pixels;\nextern uint32_t nata_width, nata_height;/' "$LIB/vc5_decoder/decoder.c"
test "$(grep -c 'nata_width = codec' "$LIB/vc5_decoder/decoder.c")" = 2
# 2. Upstream reads past the end of the buffer on truncated input; trap instead.
sed -i 's/memcpy(&buffer, (uint8_t \*)stream->location.memory.buffer + stream->byte_count, sizeof(buffer));/if (stream->byte_count + sizeof(buffer) > stream->location.memory.size) abort();\n            &/' \
  "$LIB/vc5_common/stream.c"
sed -i 's/byte = ((uint8_t \*)stream->location.memory.buffer)\[stream->byte_count\];/if (stream->byte_count >= stream->location.memory.size) abort();\n            &/' \
  "$LIB/vc5_common/stream.c"
test "$(grep -c 'abort();' "$LIB/vc5_common/stream.c")" = 2

# assert() stays on (no -DNDEBUG): upstream rejects most malformed bitstreams only that way.
emcc -O3 -msimd128 -DGPR_TIMING=0 nata_vc5.c "$LIB"/vc5_common/*.c "$LIB"/vc5_decoder/*.c "$LIB"/common/private/*.c \
  -I"$LIB/vc5_common" -I"$LIB/vc5_decoder" -I"$LIB/common/public" -I"$LIB/common/private" -o nata-vc5.mjs \
  --pre-js pre.js --post-js api.js -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createNataVc5 -sENVIRONMENT=web,worker \
  -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=2GB -sINITIAL_MEMORY=4MB -sSTACK_SIZE=1MB -sFILESYSTEM=0 -sDYNAMIC_EXECUTION=0 \
  -sASSERTIONS=0 -sINCOMING_MODULE_JS_API=locateFile,wasmBinary,printErr \
  -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAPU16,HEAP32,stackSave,stackRestore \
  -sEXPORTED_FUNCTIONS=_malloc,_sbrk,_vc5_decode

mkdir -p "$OUT"
cp nata-vc5.mjs nata-vc5.wasm "$OUT/"
cp "$P/LICENSE.txt" "$P/LICENSE-APACHE" "$P/LICENSE-MIT" "$OUT/"
echo "built $(wc -c < "$OUT/nata-vc5.wasm") byte wasm into $OUT"
