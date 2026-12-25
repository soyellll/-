#!/usr/bin/env bash
# 에뮬레이터 갤러리에 사진을 넣고 분석·삭제·복구를 실제로 확인한다.
# 연결된 기기의 사진을 지우므로 에뮬레이터에서만 돈다.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" != 1 ]]; then
  echo "에뮬레이터가 아니어서 멈춥니다." >&2
  exit 1
fi

camera=(cat cat_small coffee portrait rocket bike bike_blurry dark receipt)
shots=(chat_a chat_b otp)
# 부팅 직후에는 저장소가 아직 쓰기를 받지 않을 수 있다.
for _ in $(seq 60); do
  adb shell 'mkdir -p /sdcard/DCIM/Camera /sdcard/DCIM/Screenshots &&
    touch /sdcard/DCIM/Camera/ready.jpg && rm /sdcard/DCIM/Camera/ready.jpg' 2>/dev/null && break
  sleep 2
done
for f in "${camera[@]}"; do adb push "test/fixtures/$f.jpg" /sdcard/DCIM/Camera/ >/dev/null; done
for f in "${shots[@]}"; do adb push "test/fixtures/$f.jpg" /sdcard/DCIM/Screenshots/ >/dev/null; done
adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null

# 시스템 확인 창이 뜨면 "Allow"(또는 "허용") 버튼을 찾아 누른다.
(
  while true; do
    adb shell uiautomator dump /sdcard/window.xml >/dev/null 2>&1 || true
    xy=$(adb shell cat /sdcard/window.xml 2>/dev/null | tr '>' '\n' |
      grep -iE 'text="(allow|allow all|허용|모두 허용|move to trash|restore)"' | grep 'clickable="true"' | head -1 |
      sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/' || true)
    if [[ -n "$xy" ]]; then
      read -r a b c d <<<"$xy"
      adb exec-out screencap -p >"build/dialog_$(date +%s).png" || true
      echo "확인 창 누름: $(((a + c) / 2)) $(((b + d) / 2))"
      adb shell input tap $(((a + c) / 2)) $(((b + d) / 2))
      sleep 2
    fi
    sleep 1
  done
) &
tapper=$!
trap 'kill $tapper 2>/dev/null || true' EXIT

mkdir -p build
flutter build apk --debug --target integration_test/real_gallery_test.dart --target-platform android-x64
adb install -r -g build/app/outputs/flutter-apk/app-debug.apk
flutter test integration_test/real_gallery_test.dart -d emulator-5554
