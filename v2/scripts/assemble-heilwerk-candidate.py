"""Assemble a test-only package from successful jobs in the SAME workflow run."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sys

root = Path(sys.argv[1]).resolve()
repo = Path(__file__).resolve().parents[2]
sha = os.environ["GITHUB_SHA"]
run = os.environ["GITHUB_RUN_ID"]
assert re.fullmatch(r"[a-f0-9]{40}", sha)
assert re.fullmatch(r"[0-9]+", run)
assert os.environ["GITHUB_REF_NAME"] == "fix/heilwerk-integrated-candidate"

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

mobile = root / "mobile-FIXTURE-ONLY"
watch = root / "watch-TEST-SIGNED"
native = root / "native-DISABLED"
assert (mobile / "index.html").is_file()
assert (mobile / "tablet-lab.html").is_file()
assert "connect-src 'none'" in (mobile / "tablet-lab.html").read_text()
assert any(b"fixture.supabase.test" in p.read_bytes() for p in (mobile / "assets").glob("*.js")), "Fixture configuration not verified"
# The Supabase SDK contains the literal prefix used to classify keys.
# Reject a credential-shaped value, not its bare type marker.
secret_pattern = re.compile(rb"sb_secret_[A-Za-z0-9_-]{16,}")
jwt_pattern = re.compile(rb"\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b")
assert not secret_pattern.search(b'prefix = "sb_secret_"')
assert secret_pattern.search(b"sb_secret_" + b"A" * 24)
assert jwt_pattern.search(b"eyJfixture.payload.signature")
for p in mobile.rglob("*"):
    if p.is_file() and p.suffix.lower() in (".html", ".js", ".mjs", ".json", ".map", ".css", ".txt", ".webmanifest", ".svg"):
        data = p.read_bytes()
        assert not secret_pattern.search(data), "Possible secret key in " + p.relative_to(mobile).as_posix()
        assert not jwt_pattern.search(data), "Possible JWT in " + p.relative_to(mobile).as_posix()
        for token in re.findall(rb"sb_publishable_[A-Za-z0-9_-]{16,}", data):
            assert token == b"sb_publishable_synthetic_fixture_only", "Unexpected publishable key in " + p.relative_to(mobile).as_posix()
models = ("fenix7pro", "venu3s", "vivoactive4")
checks = {}
for line in (watch / "SHA256SUMS.txt").read_text().splitlines():
    hashval, rel = line.split(None, 1)
    checks[rel.lstrip("*")] = hashval
for model in models:
    rel = model + "/Handgelenk.prg"
    p = watch / rel
    assert p.is_file() and p.stat().st_size > 0 and digest(p) == checks[rel], "Watch checksum mismatch: " + model
bundle = native / "v13-receipt-candidate.json"
metadata = json.loads(bundle.read_text())
assert metadata["baseVersion"] == 13 and metadata["defaultEnabled"] is False
assert len(list((root / "screenshots").glob("*.png"))) >= 6, "Missing browser evidence"
for name in ("HEILWERK-LAUNCH.md", "HEILWERK-INTEGRATION.md", "HEILWERK-H07-acceptance.md"):
    shutil.copyfile(repo / "docs" / name, root / name)
(root / "LES-MEG.txt").write_text(
    "HEILWERK RC1 - TEST ONLY / IKKJE PRODUKSJON\n"
    "Mobil: syntetisk konfigurasjon, ingen produksjonsinnlogging. Tablet Lab er isolert.\n"
    "Klokke: modellspesifikke PRG-filer, mellombels signering, ikkje permanent oppdatering.\n"
    "NATIVWERK: deaktivert kandidat, ikkje deploy.\n"
    "Ikkje installer over ei ulag ra økt. Ikkje publiser denne pakken.\n"
    "Sjå HEILWERK-LAUNCH.md for attståande godkjenningsportar.\n",
    encoding="utf-8",
)
manifest = {
    "candidate": "HEILWERK-RC1",
    "integrationSha": sha,
    "mobileSha": sha,
    "watchSha": "bed2521dc0c59ba43d91ab9a941c38b7fbfdcaf0",
    "nativeSha": "3267499bdb6e9f88b566607b5eac40134371f572",
    "productionBase": "ae50066f4a676b12da1682a6b010f033eb56eabb",
    "workflowRun": run,
    "automatedJobsPassed": ["mobile", "native-contract", "watch"],
    "mobileConfiguration": "synthetic",
    "watchSigning": "ephemeral-test-only",
    "nativeEnabled": False,
    "physicalAcceptance": "not-performed",
    "productionApproved": False,
}
(root / "candidate-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
entries = []
for p in sorted(root.rglob("*")):
    assert not p.is_symlink(), "Unexpected link"
    if p.is_file():
        rel = p.relative_to(root).as_posix()
        assert "\n" not in rel and "\r" not in rel
        assert not p.name.startswith(".env") and p.suffix.lower() not in (".pem", ".der", ".key", ".p12", ".pfx"), "Signing material must not be included"
        if rel != "SHA256SUMS.txt":
            entries.append(digest(p) + "  " + rel)
(root / "SHA256SUMS.txt").write_text("\n".join(entries) + "\n")
print("HEILWERK RC1: versioned test-only package assembled; production approval remains false")
