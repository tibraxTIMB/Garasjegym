#!/usr/bin/env bash
# BUILD ONLY. No upload, deploy, ref change, or install.
set -euo pipefail
umask 077
pin=b5aa53f14028a73a90a8adedae6293a025e87d40
[[ $# == 3 && ( "$3" == trial || "$3" == stable ) ]] || { echo "Usage: $0 EXACT_CHECKOUT NEW_OUTPUT_ZIP trial|stable" >&2; exit 2; }
repo="$(realpath "$1")"
out="$(realpath -m "$2")"
mode="$3"
[[ "$out" == *.zip && "$out" != "$repo/"* && ! -e "$out" && ! -L "$out" && -d "$(dirname "$out")" ]] || { echo 'Invalid or existing output; ZIP must be outside checkout' >&2; exit 2; }
[[ "$(git -C "$repo" rev-parse HEAD)" == "$pin" ]] || { echo 'Wrong source commit' >&2; exit 1; }
[[ -z "$(git -C "$repo" status --porcelain --untracked-files=all)" ]] || { echo 'Checkout must be clean' >&2; exit 1; }

if [[ "$mode" == stable ]]; then
  : "${HG_DEVELOPER_KEY:?Stable build refused: existing private DER key required}"
  : "${HG_EXPECTED_SIGNER_SHA256:?Stable build refused: pinned public-key fingerprint required}"
fi
for c in monkeyc openssl zip unzip sha256sum; do command -v "$c" >/dev/null; done
tmp="$(mktemp -d "$(dirname "$out")/.handgelenk-usb.XXXXXXXX")"
trap 'rm -rf "$tmp"' EXIT
pack="$tmp/pack"
mkdir "$pack"
models=(fenix7pro venu3s vivoactive4)
folders=(Fenix-7-Pro Venu-3S Vivoactive-4)
for dev in "${models[@]}"; do test -s "$HOME/.Garmin/ConnectIQ/Devices/$dev/compiler.json"; done

if [[ "$mode" == stable ]]; then
  # Existing verified signer only; this is not production authorization.
  export HG_OUTPUT_DIR="$tmp/verified"
  bash "$repo/handgelenk/scripts/build-signed-release.sh"
  cp "$HG_OUTPUT_DIR/SIGNER-SHA256.txt" "$pack/SIGNER-SHA256.txt"
  for i in "${!models[@]}"; do
    mkdir "$pack/${folders[i]}"
    cp "$HG_OUTPUT_DIR/${models[i]}/Handgelenk.prg" "$pack/${folders[i]}/Handgelenk.prg"
  done
  label='USB-testkandidat med eksisterande verifisert signatur'
else
  openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -out "$tmp/test.pem" 2>"$tmp/keygen.log"
  openssl pkcs8 -topk8 -inform PEM -outform DER -in "$tmp/test.pem" -out "$tmp/test.der" -nocrypt
  openssl rsa -inform DER -in "$tmp/test.der" -pubout -outform DER 2>/dev/null |
    sha256sum | cut -d ' ' -f 1 > "$pack/SIGNER-SHA256.txt"
  for i in "${!models[@]}"; do
    mkdir "$pack/${folders[i]}"
    (cd "$repo/handgelenk"; monkeyc -f monkey.jungle -d "${models[i]}" -y "$tmp/test.der" -o "$pack/${folders[i]}/Handgelenk.prg")
  done
  label='USB-testkandidat med ny mellombels signatur'
fi
for folder in "${folders[@]}"; do test -s "$pack/$folder/Handgelenk.prg"; done

printf '%s\n' "$pin" > "$pack/SOURCE-SHA.txt"
{
  printf '# HANDGELENK – KACHELWERK / ACTA\n\n%s. Ikkje butikkapp, OTA eller fysisk godkjend.\n\n' "$label"
  printf '%s\n\n' 'Ikkje overskriv ei installert utgåve med ulagrat arbeid eller ventande resultat. Ved ny signatur: ikkje avinstaller gammal utgåve for å tvinga oppdateringa. Vent heller på eit bygg med same nøkkel.'
  cat "$repo/handgelenk/PRIVATE_INSTALL.md"
} > "$pack/LES-MEG.md"
(
  cd "$pack"
  sha256sum */Handgelenk.prg LES-MEG.md SOURCE-SHA.txt SIGNER-SHA256.txt > SHA256SUMS.txt
  sha256sum -c SHA256SUMS.txt
  zip -q "$tmp/deliver.zip" */Handgelenk.prg LES-MEG.md SOURCE-SHA.txt SIGNER-SHA256.txt SHA256SUMS.txt
)
unzip -tq "$tmp/deliver.zip"
unzip -Z1 "$tmp/deliver.zip" | LC_ALL=C sort > "$tmp/zip.paths"
printf '%s\n' Fenix-7-Pro/Handgelenk.prg LES-MEG.md SHA256SUMS.txt SIGNER-SHA256.txt SOURCE-SHA.txt Venu-3S/Handgelenk.prg Vivoactive-4/Handgelenk.prg | LC_ALL=C sort | diff - "$tmp/zip.paths"
ln -T "$tmp/deliver.zip" "$out"
wc -c "$out"
sha256sum "$out"
