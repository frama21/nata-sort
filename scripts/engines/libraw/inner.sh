#!/usr/bin/env bash
# Inner build of NATA's LibRaw WASM: libraw-wasm at a pinned commit with scripts/engines/libraw/libraw_wrapper.cpp.
# Runs INSIDE the pinned Emscripten image (emsdk 5.0.7, the version libraw-wasm's own CI uses), with the repository at
# the working directory: use scripts/engines/libraw/build.sh from the host. LibRaw 0.22.1 and LCMS 2.19.1 are cloned by
# upstream's compileLibraw.sh and checked against the commits below. Writes src/app/platform/engines/libraw/.
set -euo pipefail

UPSTREAM="https://github.com/ybouane/LibRaw-Wasm.git"
UPSTREAM_COMMIT="078bdd49c10f62725b460f5594bc3141a82a9579"
# The library tags upstream's compileLibraw.sh clones, pinned to the commits they named when this was written.
LIBRAW_COMMIT="b860248a89d9082b8e0a1e202e516f46af9adb29"
LCMS_COMMIT="21c582a594fe5279f90c0b93437c398f93bf62b0"

ROOT="$(pwd)"
OUT="$ROOT/src/app/platform/engines/libraw"
# A fixed path (not mktemp) so the build is byte-for-byte reproducible: emcc embeds source paths.
WORK="/tmp/nata-libraw-build"
rm -rf "$WORK" && mkdir -p "$WORK"
trap 'rm -rf "$WORK"' EXIT

if ! command -v autoreconf >/dev/null; then
  apt-get update -qq >/dev/null && apt-get install -y -qq autoconf automake libtool pkg-config >/dev/null
fi
git init -q "$WORK/src"
git -C "$WORK/src" fetch -q --depth 1 "$UPSTREAM" "$UPSTREAM_COMMIT"
git -C "$WORK/src" checkout -q FETCH_HEAD
cp "$ROOT/scripts/engines/libraw/libraw_wrapper.cpp" "$ROOT/scripts/engines/libraw/"nata_*.h "$WORK/src/"

cd "$WORK/src"
# Flags added to upstream's: USE_X3FTOOLS compiles the Sigma .x3f (Foveon) support, off by default in LibRaw;
# -fexceptions keeps LibRaw's own catch blocks, so a bad file returns an error code instead of throwing through them.
sed -i -E '/^[[:space:]]*C(XX)?FLAGS="/s/-DUSE_JPEG8 /&-DUSE_X3FTOOLS -fexceptions /' compileLibraw.sh
[ "$(grep -c -- '-DUSE_X3FTOOLS -fexceptions' compileLibraw.sh)" = 2 ] || { echo "CFLAGS/CXXFLAGS not patched" >&2; exit 1; }
# LibRaw 0.22.1 bug on 32-bit builds: the unsigned strbuflen(make) - 63 seeks 4 GB ahead in Canon CRW files, so the
# camera model (and with it the colour matrix and the CYGM filter) is never read.
FIX='s/strbuflen(make) - 63/(int)strbuflen(make) - 63/'
CIFF="LibRawSource/src/metadata/ciff.cpp"
sed -i "/git clone --branch 0.22.1 /a sed -i '$FIX' $CIFF && grep -q '(int)strbuflen(make) - 63' $CIFF" compileLibraw.sh
grep -q '(int)strbuflen(make) - 63' compileLibraw.sh || { echo "CRW fix not inserted" >&2; exit 1; }
# Sigma TRUE files code their three colour planes separately: decode them on the wrapper's threads (nata_threads.h).
cat >x3f-threads.sed <<'SED'
/^static void true_decode(/i\
extern "C" void nata_parallel(int items, void (*fn)(void *, int), void *data);\
static void nata_plane(void *data, int color) { true_decode_one_color((x3f_image_data_t *)data, color); }
/^static void true_decode(/,/^}/ {
/for (color = 0; color < 3; color++)/,/^  }/c\
  nata_parallel(3, nata_plane, ID);
}
SED
X3F="LibRawSource/src/x3f/x3f_utils_patched.cpp"
sed -i "/git clone --branch 0.22.1 /a sed -i -f x3f-threads.sed $X3F && grep -q 'nata_parallel(3, nata_plane' $X3F" compileLibraw.sh
grep -q 'x3f-threads.sed' compileLibraw.sh || { echo "X3F patch not inserted" >&2; exit 1; }
# The decoder's worker loads the threads before a call that uses them: a thread started while C++ runs needs its
# Web Worker loaded already.
sed -i 's/^\(\s*\)const out = raw\[fn\](...args);/\1const loading = raw.loadThreads(fn, args[0]);\n\1if (loading) raw.addThreads(await loading);\n&/' worker.js
grep -q 'raw.loadThreads(fn, args\[0\])' worker.js || { echo "worker.js not patched" >&2; exit 1; }
# The AHD tile helpers are declared in LibRaw's internal header.
sed -i 's|-I./includes \\$|-I./includes -I./LibRawSource \\|' compileLibraw.sh
grep -q -- '-I./LibRawSource' compileLibraw.sh || { echo "include path not added" >&2; exit 1; }
# No eval: the app's CSP allows WebAssembly compilation only, and Embind's default glue calls `new Function`.
sed -i 's/^\(\s*\)-s MODULARIZE=1 \\$/\1-s DYNAMIC_EXECUTION=0 \\\n&/' compileLibraw.sh
grep -q -- '-s DYNAMIC_EXECUTION=0' compileLibraw.sh || { echo "DYNAMIC_EXECUTION not set" >&2; exit 1; }
npm install --no-save --silent esbuild@0.28.1 >/dev/null
rm -rf dist # upstream commits a prebuilt dist: a failed build must not ship it
FORCE_LIBS=1 bash compileLibraw.sh >"$WORK/compile.log" 2>&1 || { tail -n 60 "$WORK/compile.log"; exit 1; }
grep -E '==>' "$WORK/compile.log"
test -f dist/libraw.wasm
[ "$(git -C LibRawSource rev-parse HEAD)" = "$LIBRAW_COMMIT" ] || { echo "LibRaw is not the pinned commit" >&2; exit 1; }
[ "$(git -C lcms2 rev-parse HEAD)" = "$LCMS_COMMIT" ] || { echo "LCMS is not the pinned commit" >&2; exit 1; }
! grep -E 'new Function|[^.[:alnum:]_]eval\(' dist/libraw.js dist/worker.js dist/index.js || { echo "eval left in the glue" >&2; exit 1; }

mkdir -p "$OUT"
cp dist/index.js dist/worker.js dist/libraw.js dist/libraw.wasm "$OUT/"
# The .map files are not vendored; a dangling sourceMappingURL makes `bun run dev` log a "Failed to load source map" error.
sed -i '/^\/\/# sourceMappingURL=/d' "$OUT/index.js" "$OUT/worker.js" "$OUT/libraw.js"
cp LibRawSource/LICENSE.LGPL "$OUT/LICENSE.LibRaw-LGPL"
cp LibRawSource/COPYRIGHT "$OUT/COPYRIGHT.LibRaw"
# The X3F code carries its own BSD licence, which binary distributions must reproduce.
sed -n '/^BSD-style License/,/SUCH DAMAGE/p' LibRawSource/src/x3f/x3f_utils_patched.cpp >"$OUT/LICENSE.X3F-BSD"
grep -q 'Roland Karlsson' "$OUT/LICENSE.X3F-BSD"
cp lcms2/LICENSE "$OUT/LICENSE.LCMS-MIT"
[ -z "${OWNER:-}" ] || chown -R "$OWNER" "$OUT"
echo "built $(wc -c < "$OUT/libraw.wasm") byte wasm into $OUT"
