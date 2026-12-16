#!/usr/bin/env bash
set -euo pipefail

# Builds the Android WebView wrapper with Gradle + TapSDK and signs an
# installable APK. The web game itself still has no build step.
#
# TapTap credentials live in android/local.properties (gitignored):
#   taptap.clientId=...
#   taptap.clientToken=...
# Without them the app builds and stays fully offline; the in-game TapTap
# login button reports "未配置 Client Token".

ROOT="$(cd "$(dirname "$0")" && pwd)"
PROJECT="$(cd "$ROOT/.." && pwd)"
SDK="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
JAVA_HOME_DEFAULT="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export JAVA_HOME="${JAVA_HOME:-$JAVA_HOME_DEFAULT}"
export ANDROID_HOME="${ANDROID_HOME:-$SDK}"
export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$SDK}"
export PATH="$JAVA_HOME/bin:$PATH"

if [ ! -x "$ROOT/gradle/gradlew" ]; then
  echo "Missing Gradle wrapper: android/gradle/gradlew" >&2
  exit 1
fi
chmod +x "$ROOT/gradle/gradlew"

if [ ! -f "$ROOT/local.properties" ]; then
  echo "Warning: android/local.properties not found; TapTap login will be disabled." >&2
else
  if ! grep -q '^taptap.clientToken=.\+' "$ROOT/local.properties"; then
    echo "Warning: taptap.clientToken is empty; TapTap login will be disabled." >&2
  fi
fi

DIST="$PROJECT/dist"
BUILD="$ROOT/gradle/app/build"
rm -rf "$ROOT/assets/game"
mkdir -p "$ROOT/assets/game" "$DIST"

echo "== generating launcher icons =="
python3 "$ROOT/make_icons.py"

echo "== copying web game assets =="
rsync -a --delete \
  --exclude .git \
  --exclude .claude \
  --exclude .github \
  --exclude android \
  --exclude dist \
  --exclude node_modules \
  --exclude tools \
  --exclude scripts \
  --exclude docs \
  --exclude promo-shotcraft \
  --exclude package.json \
  --exclude package-lock.json \
  --exclude README.md \
  --exclude ROADMAP.md \
  --exclude ITERATION-PLAN.md \
  --exclude HEROES.md \
  --exclude LEVELS.md \
  --exclude CHANGELOG.md \
  --exclude LICENSE \
  --exclude "*.md" \
  --exclude "*.pptx" \
  --exclude changes.json \
  --exclude package-selection.json \
  --exclude platinum.json \
  --exclude "*.keystore" \
  --exclude "assets/image/heroes/source" \
  --exclude "assets/image/source" \
  --exclude "assets/music/*.wav" \
  --exclude icon-512.png \
  --exclude .DS_Store \
  "$PROJECT"/ "$ROOT/assets/game/"
rm -f "$ROOT/assets/game/assets/music/"*.wav

echo "== building with Gradle (TapSDK 4.11.3) =="
(cd "$ROOT/gradle" && ./gradlew :app:assembleRelease --no-daemon --console=plain)

VERSION="$(sed -n "s/.*versionName '\([^']*\)'.*/\1/p" "$ROOT/gradle/app/build.gradle" | head -1)"
[ -n "$VERSION" ] || VERSION="21.7.0"
VERSION_CODE="$(sed -n "s/.*versionCode \([0-9]*\).*/\1/p" "$ROOT/gradle/app/build.gradle" | head -1)"
APK="$DIST/HongguoyuanDefense-$VERSION.apk"
SOURCE_APK="$BUILD/outputs/apk/release/app-release.apk"
if [ ! -f "$SOURCE_APK" ]; then
  echo "Gradle did not produce $SOURCE_APK" >&2
  exit 1
fi
rm -f "$APK" "$APK.idsig"
cp "$SOURCE_APK" "$APK"

echo "== verifying =="
BUILD_TOOLS="$SDK/build-tools/36.0.0"
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$APK" | head -20
"$BUILD_TOOLS/aapt2" dump badging "$APK" | head -8
echo "versionCode=$VERSION_CODE versionName=$VERSION"
ls -lh "$APK"
