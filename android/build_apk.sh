#!/usr/bin/env bash
set -euo pipefail

# Builds the Android WebView wrapper and signs an installable APK.
# Uses the Android SDK command-line tools; no Gradle project required.

ROOT="$(cd "$(dirname "$0")" && pwd)"
PROJECT="$(cd "$ROOT/.." && pwd)"
SDK="${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}"
BUILD_TOOLS="$SDK/build-tools/36.0.0"
PLATFORM="$SDK/platforms/android-37.0/android.jar"
JAVA_HOME_DEFAULT="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export JAVA_HOME="${JAVA_HOME:-$JAVA_HOME_DEFAULT}"
export PATH="$JAVA_HOME/bin:$PATH"

for tool in "$BUILD_TOOLS/aapt2" "$BUILD_TOOLS/d8" "$BUILD_TOOLS/zipalign" \
            "$BUILD_TOOLS/apksigner" "$PLATFORM"; do
  if [ ! -e "$tool" ]; then
    echo "Missing Android build dependency: $tool" >&2
    exit 1
  fi
done

BUILD="$ROOT/build"
DIST="$PROJECT/dist"
rm -rf "$BUILD"
mkdir -p "$BUILD/res" "$BUILD/classes" "$BUILD/dex" "$DIST"
rm -rf "$ROOT/assets/game"
mkdir -p "$ROOT/assets/game"

echo "== generating launcher icons =="
python3 "$ROOT/make_icons.py"

echo "== copying web game assets =="
rsync -a --delete \
  --exclude .git \
  --exclude .claude \
  --exclude android \
  --exclude dist \
  --exclude node_modules \
  --exclude tools \
  --exclude package.json \
  --exclude package-lock.json \
  --exclude README.md \
  --exclude ROADMAP.md \
  --exclude ROADMAP-V3.md \
  --exclude docs \
  --exclude "*.md" \
  --exclude "*.pptx" \
  --exclude "assets/image/heroes/source" \
  --exclude "assets/image/source" \
  --exclude "assets/music/*.wav" \
  --exclude scripts \
  --exclude icon-512.png \
  --exclude .DS_Store \
  --exclude "*.keystore" \
  "$PROJECT"/ "$ROOT/assets/game/"
rm -f "$ROOT/assets/game/assets/music/"*.wav

echo "== compiling resources =="
"$BUILD_TOOLS/aapt2" compile --dir "$ROOT/res" -o "$BUILD/res"

echo "== linking resources and assets =="
"$BUILD_TOOLS/aapt2" link \
  -o "$BUILD/app-unsigned.apk" \
  -I "$PLATFORM" \
  --manifest "$ROOT/AndroidManifest.xml" \
  -A "$ROOT/assets" \
  "$BUILD"/res/*.flat

echo "== compiling Java =="
javac \
  -source 8 -target 8 \
  -Xlint:-options \
  -classpath "$PLATFORM" \
  -d "$BUILD/classes" \
  "$ROOT/src/com/hongguoyuan/defense3d/MainActivity.java"

echo "== dexing =="
"$BUILD_TOOLS/d8" \
  --lib "$PLATFORM" \
  --min-api 24 \
  --output "$BUILD/dex" \
  "$BUILD"/classes/com/hongguoyuan/defense3d/*.class

echo "== adding classes.dex =="
(cd "$BUILD/dex" && zip -q "$BUILD/app-unsigned.apk" classes.dex)

# Java-only APK: add small ABI marker libraries so TapTap and other stores
# recognise the package as supporting arm64-v8a / armeabi-v7a / x86 / x86_64.
# The libraries are never loaded; they only carry the ELF machine type.
echo "== adding ABI markers =="
for abi in arm64-v8a armeabi-v7a x86 x86_64; do
  mkdir -p "$BUILD/lib/$abi"
  cp "$BUILD_TOOLS/renderscript/lib/packaged/$abi/librsjni.so" "$BUILD/lib/$abi/libhgyabi.so"
done
(cd "$BUILD" && zip -q "$BUILD/app-unsigned.apk" \
  lib/arm64-v8a/libhgyabi.so \
  lib/armeabi-v7a/libhgyabi.so \
  lib/x86/libhgyabi.so \
  lib/x86_64/libhgyabi.so)

echo "== aligning =="
"$BUILD_TOOLS/zipalign" -f -p 4 \
  "$BUILD/app-unsigned.apk" "$BUILD/app-aligned.apk"

echo "== signing =="
KEYSTORE="$ROOT/hongguoyuan-defense.keystore"
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v -noprompt \
    -keystore "$KEYSTORE" \
    -alias hongguoyuandefense \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass hongguoyuan -keypass hongguoyuan \
    -dname "CN=Hongguoyuan Defense, OU=Game, O=BJTU Fan Game, L=Beijing, ST=Beijing, C=CN" \
    >/dev/null
fi

APK="$DIST/HongguoyuanDefense-16.8.0.apk"
rm -f "$APK" "$APK.idsig"
"$BUILD_TOOLS/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias hongguoyuandefense \
  --ks-pass pass:hongguoyuan \
  --key-pass pass:hongguoyuan \
  --out "$APK" \
  "$BUILD/app-aligned.apk"

echo "== verifying =="
"$BUILD_TOOLS/apksigner" verify --verbose --print-certs "$APK" | head -20
"$BUILD_TOOLS/aapt2" dump badging "$APK" | head -6
ls -lh "$APK"
