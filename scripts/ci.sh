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
echo "== pad placement audit =="
node scripts/test-pad-placement.mjs
echo "== pacing audit =="
node scripts/test-pacing.mjs
echo "== UI id audit =="
node scripts/test-ui-ids.mjs
echo "== audio asset audit =="
node scripts/test-audio-assets.mjs
echo "== image asset audit =="
node scripts/test-image-assets.mjs
echo "== TapTap achievement tests =="
node scripts/test-tap-achievements.mjs

FULL=0
APK=0
for arg in "$@"; do
  case "$arg" in
    --full) FULL=1 ;;
    --apk) APK=1 ;;
  esac
done

if [ "$FULL" = "1" ]; then
  echo "== smoke tests (browser, 3 viewports) =="
  node scripts/test-smoke.mjs
fi
if [ "$APK" = "1" ]; then
  echo "== android apk =="
  ./android/build_apk.sh
fi
echo "CI passed."
