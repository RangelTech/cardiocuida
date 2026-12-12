#!/usr/bin/env bash
# Roda dentro do emulador do CI: instala o APK, abre o app, liga o CDP do WebView e roda o teste.
set -uo pipefail
APK="$1"
adb install -r "$APK" || exit 1
adb shell am start -n net.rangeltech.cardiocuida/.MainActivity || exit 1
PID=""
for i in $(seq 1 60); do
  PID="$(adb shell pidof net.rangeltech.cardiocuida 2>/dev/null | tr -d '\r')"
  [ -n "$PID" ] && break
  sleep 1
done
echo "pid: ${PID:-nenhum}"
SOCK=""
for i in $(seq 1 60); do
  SOCK="$(adb shell cat /proc/net/unix 2>/dev/null | tr -d '\r' | grep -o 'webview_devtools_remote_[0-9]*' | head -1)"
  [ -n "$SOCK" ] && break
  sleep 1
done
mkdir -p apk-prints
if [ -z "$SOCK" ]; then echo "WebView sem socket de depuração"; adb exec-out screencap -p > apk-prints/erro.png; exit 1; fi
echo "socket: $SOCK"
adb forward tcp:9222 "localabstract:$SOCK" || exit 1
node test/apk/teste.mjs
