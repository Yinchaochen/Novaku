#!/usr/bin/env bash
# Run inside the emulator step of .github/workflows/cover-screenshots-android.yml:
# install the preview APK, open the cover gallery and photograph it screen by screen.
set -euo pipefail

mkdir -p shots
adb install -r ./postervia-preview.apk

shoot() { adb exec-out screencap -p > "shots/$1.png"; }

# Cold start first so the app's own start-up screens are out of the way, then
# the gallery by deep link (the same route the web build serves at /dev/plaza-cover).
adb shell monkey -p app.novaku.mobile -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 30
shoot 00-launch
# The wall: every pack on every sample, two to a row at the phone's own column
# width (the gallery's own rows scroll sideways, past what a downward walk sees).
adb shell am start -W -a android.intent.action.VIEW -d "postervia://dev/plaza-cover?wall=1" app.novaku.mobile
sleep 30
shoot 01-wall

# The Chinese faces load on first use; give them time, then walk the page.
for i in $(seq 2 18); do
  adb shell input swipe 540 1900 540 700 700
  sleep 5
  shoot "$(printf '%02d' "$i")-wall"
done

# The poster covers: words measured on the device, set between two pictures.
# -S restarts the app: the same route with other params keeps the last page's scroll, so it opened at the bottom.
adb shell am start -S -W -a android.intent.action.VIEW -d "postervia://dev/plaza-cover?poster=1" app.novaku.mobile
sleep 30
shoot 30-poster
for i in $(seq 31 42); do
  adb shell input swipe 540 1900 540 700 700
  sleep 5
  shoot "$i-poster"
done

# The shop announcements (D-202): magazine and arch, with a photo and without.
adb shell am start -S -W -a android.intent.action.VIEW -d "postervia://dev/plaza-cover?shop=1" app.novaku.mobile
sleep 30
shoot 50-shop
for i in $(seq 51 56); do
  adb shell input swipe 540 1900 540 700 700
  sleep 5
  shoot "$i-shop"
done
