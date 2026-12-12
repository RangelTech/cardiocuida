#!/usr/bin/env bash
# Roda dentro do emulador do CI: instala o APK, abre o app, liga o CDP do WebView e roda o teste.
set -euo pipefail
APK="$1"
adb install -r "$APK"
adb shell am start -n net.rangeltech.cardiocuida/.MainActivity
for i in $(seq 1 60); do PID="$(adb shell pidof net.rangeltech.cardiocuida | tr -d '\r')"; [ -n "$PID" ] && break; sleep 1; done
sleep 8
SOCK="$(adb shell cat /proc/net/unix | tr -d '\r' | grep -o "webview_devtools_remote_[0-9]*" | head -1)"
echo "socket: $SOCK"
adb forward tcp:9222 "localabstract:$SOCK"
node test/apk/teste.mjs
