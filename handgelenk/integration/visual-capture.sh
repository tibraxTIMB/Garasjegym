#!/usr/bin/env bash
set -euo pipefail
device="$1"
prg="$(realpath "$2")"
mkdir -p visual-output
out="$(realpath visual-output)"
export LIBGL_ALWAYS_SOFTWARE=1
sim="$CONNECT_IQ_HOME/bin/simulator"
test -x "$sim"
# Never substitute other fonts or upload Garmin font assets. The SDK/device-only installer may omit them.
fontdir="$HOME/.Garmin/ConnectIQ/Fonts"
if [ ! -d "$fontdir" ] || ! find "$fontdir" -type f -name "*.cft" -print -quit | grep -q .; then
 printf "%s\n" "Garmin SDK simulator fonts absent; official SDK Manager device download with fonts required." > "$out/font-preflight.txt"
 cat "$out/font-preflight.txt" >&2
 exit 1
fi
ldd "$sim" > "$out/runtime-libraries.txt"
if grep -q 'not found' "$out/runtime-libraries.txt"; then exit 1; fi
"$sim" >"$out/simulator.log" 2>&1 &
pid=$!
cleanup() { kill "$pid" 2>/dev/null || true; }
trap cleanup EXIT
ready=0
for i in $(seq 1 40); do
 if ! kill -0 "$pid" 2>/dev/null; then break; fi
 if (echo >/dev/tcp/127.0.0.1/1234) 2>/dev/null; then ready=1; break; fi
 sleep 1
done
if [ "$ready" != 1 ]; then
 import -window root "$out/startup-diagnostic.png" || true
 echo 'Simulator did not open its local SDK port' >&2
 exit 1
fi
# monkeydo may wait for app exit; capture while it runs, not after teardown.
monkeydo "$prg" "$device" >"$out/monkeydo.log" 2>&1 &
loader=$!
sleep 15
if ! kill -0 "$pid" 2>/dev/null; then echo 'Simulator exited' >&2; exit 1; fi
xdotool search --onlyvisible --name '.*' > "$out/windows.txt" || true
import -window root "$out/desktop-after-load.png"
identify "$out/desktop-after-load.png"
if grep -Ei 'error|failed|exception' "$out/monkeydo.log"; then exit 1; fi
# A captured desktop is a diagnostic, not yet verified app-screen content.
printf '%s\n' "Device: $device" "Commit: ${GITHUB_SHA:-unknown}" "Requires visual verification of app load; not a hardware test." > "$out/README.txt"
kill "$loader" 2>/dev/null || true
