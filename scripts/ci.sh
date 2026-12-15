#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
echo "== syntax =="
for file in src/*.js scripts/*.mjs; do
  node --input-type=module --check < "$file"
  echo "ok $file"
done
echo "== content validation =="
node scripts/validate-content.mjs
echo "== progress tests =="
node scripts/test-progress.mjs
echo "== UI id audit =="
node scripts/test-ui-ids.mjs
echo "== audio asset audit =="
node scripts/test-audio-assets.mjs
echo "== image asset audit =="
node scripts/test-image-assets.mjs
if [ "${1:-}" = "--apk" ]; then
  echo "== android apk =="
  ./android/build_apk.sh
fi
echo "CI passed."
