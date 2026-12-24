#!/usr/bin/env bash
# Inner build of nata-jxl (jxl-rs → WASM). Runs INSIDE the pinned Rust image with the repository at the working
# directory: use scripts/engines/jxl/build.sh from the host. Writes src/app/platform/engines/jxl/.
set -euo pipefail

ROOT="$(pwd)"
OUT="$ROOT/src/app/platform/engines/jxl"
# Fixed paths: rustc embeds source paths in panic messages, so they must not vary between builds.
WORK="/tmp/nata-jxl-build"
export CARGO_HOME="${CARGO_HOME:-/tmp/nata-jxl-cargo}" CARGO_TARGET_DIR="$WORK/target"
export RUSTFLAGS="-C target-feature=+simd128 -C link-arg=-zstack-size=2097152 --remap-path-prefix=$CARGO_HOME=/cargo"
rm -rf "$WORK" && mkdir -p "$WORK"
cp -r "$ROOT/scripts/engines/jxl/Cargo.toml" "$ROOT/scripts/engines/jxl/Cargo.lock" "$ROOT/scripts/engines/jxl/src" "$WORK/"

rustup target add wasm32-unknown-unknown >/dev/null
cargo build --manifest-path "$WORK/Cargo.toml" --release --locked --target wasm32-unknown-unknown

mkdir -p "$OUT"
install -m 644 "$CARGO_TARGET_DIR/wasm32-unknown-unknown/release/nata_jxl.wasm" "$OUT/nata-jxl.wasm"
cp "$CARGO_HOME"/registry/src/*/jxl-0.8.0/LICENSE "$OUT/LICENSE"
echo "built $(wc -c < "$OUT/nata-jxl.wasm") byte wasm into $OUT"
