#!/usr/bin/env bash
set -euo pipefail
device="$1"
case "$device" in fenix7pro|venu3s|vivoactive4) ;; *) exit 2 ;; esac
root="$(pwd)"
out="$root/pruefwerk-evidence/$device"
mkdir -p "$out"
report="$out/status.txt"
printf 'Device=%s\nCommit=%s\nSDK=9.2.0\n' "$device" "$GITHUB_SHA" > "$report"
tmp="$(mktemp -d "$RUNNER_TEMP/pruefwerk.XXXXXX")"
sim_pid=""
cleanup() {
    if [ -n "$sim_pid" ]; then kill "$sim_pid" 2>/dev/null || true; wait "$sim_pid" 2>/dev/null || true; fi
    rm -rf "$tmp"
}
trap cleanup EXIT
export LIBGL_ALWAYS_SOFTWARE=1
export LC_ALL=C.UTF-8
parser="$root/handgelenk/nativwerk/native-excellence/check-run-no-evil.py"
python3 "$parser" --self-test | tee "$out/parser-test.log"
cp -R handgelenk "$tmp/project"
cd "$tmp/project"
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -out "$tmp/key.pem" 2>/dev/null
openssl pkcs8 -topk8 -inform PEM -outform DER -in "$tmp/key.pem" -out "$tmp/key.der" -nocrypt
rm "$tmp/key.pem"
test -s "$HOME/.Garmin/ConnectIQ/Devices/$device/compiler.json"
monkeyc -f monkey.jungle -d "$device" -y "$tmp/key.der" -o "$tmp/app.prg" >"$out/app-compile.log" 2>&1
test -s "$tmp/app.prg"
echo 'APP_COMPILE=PASS' >> "$report"
cp nativwerk/native-excellence/NativeCapabilityTests.mc source/
monkeyc --unit-test -f monkey.jungle -d "$device" -y "$tmp/key.der" -o "$tmp/positive.prg" >"$out/test-compile.log" 2>&1
test -s "$tmp/positive.prg"
echo 'NATIVE_TEST_COMPILE=PASS' >> "$report"
# Disposable failing test, excluded from product and ordinary test binaries.
cat > source/PruefwerkCanary.mc <<'MC'
using Toybox.Test as Test;
using Toybox.Lang as Lang;
(:test)
function pruefwerkFailureCanary(logger as Test.Logger) as Lang.Boolean {
    return false;
}
MC
monkeyc --unit-test -f monkey.jungle -d "$device" -y "$tmp/key.der" -o "$tmp/negative.prg" >"$out/canary-compile.log" 2>&1
test -s "$tmp/negative.prg"
echo 'NEGATIVE_CANARY_COMPILE=PASS' >> "$report"
sim="$CONNECT_IQ_HOME/bin/simulator"
if [ ! -x "$sim" ]; then echo 'SIMULATOR=BLOCKED_MISSING_EXECUTABLE' | tee -a "$report"; exit 1; fi
ldd "$sim" >"$out/runtime-libraries.txt"
if grep -q 'not found' "$out/runtime-libraries.txt"; then
    echo 'SIMULATOR=BLOCKED_RUNTIME_LIBRARIES' | tee -a "$report"; exit 1
fi
fontdir="$HOME/.Garmin/ConnectIQ/Fonts"
if [ ! -d "$fontdir" ] || ! find "$fontdir" -type f -name '*.cft' -print -quit | grep -q .; then
    echo 'SIMULATOR=BLOCKED_OFFICIAL_GARMIN_FONTS_MISSING' | tee -a "$report"
    echo 'NATIVE_TEST_EXECUTION=NOT_RUN' >> "$report"
    echo 'Official SDK Manager installation including device fonts required. Do not substitute or redistribute fonts.' >&2
    exit 1
fi
start_sim() {
    local label="$1"
    "$sim" >"$out/$label-simulator.log" 2>&1 &
    sim_pid=$!
    for i in $(seq 1 40); do
        if ! kill -0 "$sim_pid" 2>/dev/null; then break; fi
        if (echo >/dev/tcp/127.0.0.1/1234) 2>/dev/null; then return 0; fi
        sleep 1
    done
    echo "SIMULATOR=FAIL_STARTUP_$label" | tee -a "$report"
    return 1
}
stop_sim() {
    kill "$sim_pid" 2>/dev/null || true
    wait "$sim_pid" 2>/dev/null || true
    sim_pid=""
}
run_tests() {
    local label="$1" rc=0
    start_sim "$label"
    timeout --kill-after=5s 90s monkeydo "$tmp/$label.prg" "$device" -t >"$out/$label-native.log" 2>&1 || rc=$?
    echo "$label monkeydo exit=$rc" >> "$report"
    stop_sim
    if [ "$rc" -eq 124 ] || [ "$rc" -ge 128 ]; then echo "NATIVE_EXECUTION=FAIL_$label" >>"$report"; return 1; fi
    python3 "$parser" "$label" "$out/$label-native.log"
}
run_tests positive
echo 'NATIVE_TEST_EXECUTION=PASS_6' >> "$report"
run_tests negative
# The same failing output must never be accepted by the normal gate.
if python3 "$parser" positive "$out/negative-native.log"; then
    echo 'NEGATIVE_CANARY=FAIL_FALSE_PASS' >>"$report"; exit 1
fi
echo 'NEGATIVE_CANARY=PASS_DETECTED' >> "$report"
# Existing visual capture is diagnostic, requires independent visual acceptance.
cd "$root"
if bash handgelenk/integration/visual-capture.sh "$device" "$tmp/app.prg"; then
    mv visual-output "$out/visual-output"
    echo 'SIMULATOR_VISUAL=CAPTURED_REVIEW_REQUIRED' >>"$report"
else
    if [ -d visual-output ]; then mv visual-output "$out/visual-output"; fi
    echo 'SIMULATOR_VISUAL=FAIL_CAPTURE' >>"$report"
    exit 1
fi
echo 'PHYSICAL_AND_GARMIN_CONNECT=NOT_RUN' >>"$report"
