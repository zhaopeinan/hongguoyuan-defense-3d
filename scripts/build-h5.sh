#!/usr/bin/env bash
set -euo pipefail

# Builds a static H5 package for TapTap H5 publishing.
# The zip root contains index.html, css/, src/, vendor/ and assets/.
# Source art, WAV masters and project docs are excluded.

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/dist"
OUT="$DIST/h5"
VERSION="$(node -e "import('$ROOT/src/tuning.js').then(m => console.log(m.GAME.version))")"
ZIP="$DIST/HongguoyuanDefense-H5-${VERSION}.zip"

rm -rf "$OUT"
mkdir -p "$OUT/css" "$OUT/src" "$OUT/vendor" "$OUT/assets"

cp "$ROOT/index.html" "$ROOT/favicon.svg" "$ROOT/privacy.html" "$OUT/"
cp "$ROOT"/css/*.css "$OUT/css/"
cp "$ROOT"/src/*.js "$OUT/src/"
cp "$ROOT"/vendor/* "$OUT/vendor/"
rsync -a --exclude source "$ROOT/assets/image/" "$OUT/assets/image/"
mkdir -p "$OUT/assets/music"
cp "$ROOT"/assets/music/*.mp3 "$OUT/assets/music/"

rm -f "$ZIP" "$ZIP.sha256"
(cd "$OUT" && zip -qr "$ZIP" . -x '*.DS_Store' -x '__MACOSX/*')
(cd "$DIST" && shasum -a 256 "$(basename "$ZIP")" > "$(basename "$ZIP").sha256")

echo "== H5 package =="
ls -lh "$ZIP"
echo "files: $(cd "$OUT" && find . -type f | wc -l | tr -d ' ')"
echo "uncompressed: $(du -sh "$OUT" | awk '{print $1}')"
echo "sha256: $(cat "$ZIP.sha256")"
