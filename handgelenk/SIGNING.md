# HANDGELENK stable signing

The original developer key, if it exists, is required to preserve the signer of an existing distributed app. No key is stored in GitHub source or downloaded artifacts. Do not create a new key on each run. If the old key is unavailable, a one-time owner-controlled new signing identity may be necessary; preserve existing sessions and verify installation behavior before replacement. Never claim old app data will survive a different signing identity.

Build on a machine or controlled runner with Connect IQ SDK 9.2.0, OpenSSL and Bash. Store the private RSA 4096 DER key outside the checkout, backed up privately. Derive its public fingerprint without printing the private key:

```sh
openssl rsa -inform DER -in "$HG_DEVELOPER_KEY" -pubout -outform DER 2>/dev/null | sha256sum
```

Set HG_EXPECTED_SIGNER_SHA256 to the independently retained public fingerprint. Run `bash handgelenk/scripts/build-signed-release.sh` with HG_DEVELOPER_KEY and HG_EXPECTED_SIGNER_SHA256 set. Outputs only PRGs, public fingerprint, commit SHA and checksums. Same key for later updates. Existing ephemeral CI builds remain TEST ONLY. No credentials in chat, repository or artifacts.

If using GitHub Actions, provision the original private key only via an owner-controlled protected secret/environment. Do not place it in repository variables or commit files. No such secret or signing authority is verified by this candidate. Physical upgrade from previous build is mandatory before release.

Garmin documentation: https://developer.garmin.com/connect-iq/connect-iq-basics/getting-started/
