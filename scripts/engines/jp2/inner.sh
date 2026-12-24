#!/usr/bin/env bash
# Inner build of nata-jp2 (hayro-jpeg2000 → WASM). Runs INSIDE the pinned Rust image with the repository at the working
# directory: use scripts/engines/jp2/build.sh from the host. Writes the wasm and licences into
# src/app/platform/engines/jp2/ (the glue nata-jp2.mjs / .d.mts there is hand-written).
set -euo pipefail

ROOT="$(pwd)"
OUT="$ROOT/src/app/platform/engines/jp2"
# Fixed paths: rustc embeds source paths in panic messages, so they must not vary between builds.
WORK="/tmp/nata-jp2-build"
export CARGO_HOME="${CARGO_HOME:-/tmp/nata-jp2-cargo}" CARGO_TARGET_DIR="$WORK/target"
export RUSTFLAGS="-C target-feature=+simd128 -C link-arg=-zstack-size=2097152 --remap-path-prefix=$CARGO_HOME=/cargo"
rm -rf "$WORK" && mkdir -p "$WORK"
cp -r "$ROOT/scripts/engines/jp2/Cargo.toml" "$ROOT/scripts/engines/jp2/Cargo.lock" "$ROOT/scripts/engines/jp2/src" "$WORK/"

rustup target add wasm32-unknown-unknown >/dev/null
# The crate is patched in place in the container's own cargo home (see hayro-memory.pl).
cargo fetch --manifest-path "$WORK/Cargo.toml" --locked --target wasm32-unknown-unknown
for crate in "$CARGO_HOME"/registry/src/*/hayro-jpeg2000-0.6.0; do
  perl "$ROOT/scripts/engines/jp2/hayro-memory.pl" "$crate"
done
cargo build --manifest-path "$WORK/Cargo.toml" --release --locked --target wasm32-unknown-unknown

mkdir -p "$OUT"
install -m 644 "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/nata_jp2.wasm" "$OUT/nata-jp2.wasm"
for crate in hayro-jpeg2000-0.6.0 fearless_simd-1.4.0; do
  cp "$CARGO_HOME"/registry/src/*/"$crate"/LICENSE-APACHE "$OUT/LICENSE-APACHE.${crate%-*}"
  cp "$CARGO_HOME"/registry/src/*/"$crate"/LICENSE-MIT "$OUT/LICENSE-MIT.${crate%-*}"
done
echo "built $(wc -c < "$OUT/nata-jp2.wasm") byte wasm into $OUT"
