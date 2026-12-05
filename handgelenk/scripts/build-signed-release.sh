#!/usr/bin/env bash
# Private key stays outside the repository and all distributable files.
set -euo pipefail
umask 077
: "${HG_DEVELOPER_KEY:?Set HG_DEVELOPER_KEY to the existing private DER key}"
: "${HG_EXPECTED_SIGNER_SHA256:?Set the expected SHA256 of the public DER key}"
[[ "$HG_EXPECTED_SIGNER_SHA256" =~ ^[a-f0-9]{64}$ ]] || { echo 'Invalid signer fingerprint' >&2; exit 1; }
key="$(realpath "$HG_DEVELOPER_KEY")"
cd "$(dirname "$0")/.."
repo="$(git rev-parse --show-toplevel)"
case "$key" in "$repo"/*) echo 'Private key must be outside repository' >&2; exit 1;; esac
test -f "$key"
# Validate key type, size and public identity without printing private key data.
openssl rsa -inform DER -in "$key" -check -noout >/dev/null 2>&1
bits="$(openssl rsa -inform DER -in "$key" -pubout 2>/dev/null | openssl pkey -pubin -text -noout | sed -n '1s/.*(\([0-9]*\) bit).*/\1/p')"
test "$bits" = 4096 || { echo 'Expected RSA 4096' >&2; exit 1; }
signer="$(openssl rsa -inform DER -in "$key" -pubout -outform DER 2>/dev/null | sha256sum | cut -d ' ' -f1)"
test "$signer" = "$HG_EXPECTED_SIGNER_SHA256" || { echo 'Signer fingerprint mismatch; refusing to build' >&2; exit 1; }
out="$(realpath -m "${HG_OUTPUT_DIR:-$repo/handgelenk/bin/signed-release}")"
test ! -e "$out" || { echo 'Output must be a new directory' >&2; exit 1; }
case "$key" in "$out"/*) echo 'Key must not be inside output' >&2; exit 1;; esac
mkdir -p "$out"
for model in fenix7pro venu3s vivoactive4; do
  mkdir "$out/$model"
  monkeyc -f monkey.jungle -d "$model" -y "$key" -o "$out/$model/Handgelenk.prg"
  test -s "$out/$model/Handgelenk.prg"
done
git rev-parse HEAD > "$out/SOURCE-SHA.txt"
printf '%s\n' "$signer" > "$out/SIGNER-SHA256.txt"
printf '%s\n' 'Signed with the supplied stable key. Physical acceptance and production authorization are separate.' > "$out/LES-MEG.txt"
(cd "$out"; sha256sum */Handgelenk.prg SOURCE-SHA.txt SIGNER-SHA256.txt LES-MEG.txt > SHA256SUMS.txt; sha256sum -c SHA256SUMS.txt)
