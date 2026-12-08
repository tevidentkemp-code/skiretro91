#!/bin/bash
set -euo pipefail
SKIRETRO_ROOT="$(cd "$(dirname "$0")/.." && pwd -P)"
SKIRETRO_ACTION="${1:---simulator}"
if [[ "$(uname -s)" != "Darwin" ]] || ! command -v xcodebuild >/dev/null 2>&1; then
  echo "iOS build not run: this step needs a Mac with Xcode and its iOS platform installed." >&2
  exit 2
fi
cd "$SKIRETRO_ROOT"
node tests/run-all.cjs
xcodebuild -version
case "$SKIRETRO_ACTION" in
  --simulator)
    xcodebuild -project ios/SkiRetro.xcodeproj -scheme SkiRetro -configuration Debug \
      -destination 'generic/platform=iOS Simulator' -derivedDataPath build/DerivedData \
      CODE_SIGNING_ALLOWED=NO build
    ;;
  --archive)
    : "${SKIRETRO_TEAM_ID:?Set SKIRETRO_TEAM_ID to your Apple Developer team ID}"
    : "${SKIRETRO_BUNDLE_ID:?Set SKIRETRO_BUNDLE_ID to your registered bundle ID}"
    if [[ "$SKIRETRO_BUNDLE_ID" == com.example.* ]]; then
      echo "Register and use your own bundle ID before archiving." >&2
      exit 2
    fi
    xcodebuild -project ios/SkiRetro.xcodeproj -scheme SkiRetro -configuration Release \
      -destination 'generic/platform=iOS' -archivePath build/SkiRetro.xcarchive \
      DEVELOPMENT_TEAM="$SKIRETRO_TEAM_ID" PRODUCT_BUNDLE_IDENTIFIER="$SKIRETRO_BUNDLE_ID" \
      -allowProvisioningUpdates archive
    ;;
  --export)
    : "${SKIRETRO_EXPORT_OPTIONS:?Set SKIRETRO_EXPORT_OPTIONS to your completed ExportOptions.plist}"
    xcodebuild -exportArchive -archivePath build/SkiRetro.xcarchive \
      -exportPath build/export -exportOptionsPlist "$SKIRETRO_EXPORT_OPTIONS"
    ;;
  *) echo "Usage: tools/ios-build.sh --simulator | --archive | --export" >&2; exit 2 ;;
esac
