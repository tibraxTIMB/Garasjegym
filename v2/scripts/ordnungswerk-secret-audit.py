#!/usr/bin/env python3
"""Read-only, redacted high-confidence scan of reachable Git blobs.
Never print matched values, filenames or blob identifiers to public CI logs.
Not a substitute for a full local secret scanner or checking unreachable refs.
"""
import base64
import collections
import json
import os
import re
import subprocess
import sys

LIMIT = 8 * 1024 * 1024
PATTERNS = {
    "supabase_secret": re.compile(rb"\bsb_secret_[A-Za-z0-9_-]{20,}\b"),
    "github_token": re.compile(rb"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,})\b"),
    "private_key_header": re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----"),
    "aws_access_key": re.compile(rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
}
JWT = re.compile(rb"\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b")
PG = re.compile(rb"postgres(?:ql)?://[^/\s:'\"@]+:([^/\s@'\"<>]+)@([^/\s:'\"<>]+)", re.I)

def classify_db_candidate(password, host):
    # Classification only: never disclose passwords, hosts, paths or object IDs.
    h = host.lower().rstrip(b".")
    p = password.lower()
    example_host = h in (b"host", b"hostname", b"example.com", b"example.org", b"example.net", b"example.test", b"example.invalid") or h.endswith((b".example.com", b".example.org", b".example.net", b".test", b".invalid", b".example"))
    placeholder = p.strip(b"[]{}<>") in (b"password", b"pass", b"passwd", b"your-password", b"your_password", b"db-password", b"db_password", b"yourpassword", b"database-password", b"database_password", b"fixture-only", b"dummy", b"placeholder", b"changeme")
    if example_host and placeholder:
        return "explicit_documentation_example"
    if h.endswith((b".supabase.co", b".supabase.com", b".pooler.supabase.com")):
        return "supabase_endpoint_placeholder_like" if placeholder else "supabase_endpoint_unknown_credential"
    if example_host:
        return "example_endpoint_unknown_credential"
    return "other_endpoint_placeholder_like" if placeholder else "other_endpoint_unknown_credential"

def scan(data, classification=None):
    hits = {key for key, regex in PATTERNS.items() if regex.search(data)}
    for token in JWT.findall(data):
        try:
            payload = token.split(b".")[1]
            obj = json.loads(base64.urlsafe_b64decode(payload + b"=" * (-len(payload) % 4)))
            if isinstance(obj, dict) and obj.get("role") == "service_role":
                hits.add("supabase_service_role_jwt")
        except (ValueError, TypeError, UnicodeError):
            pass
    for password, host in PG.findall(data):
        if host.lower() not in (b"localhost", b"127.0.0.1", b"postgres", b"db") and b"$" not in password and password.lower() not in (b"password", b"your-password", b"your_password", b"fixture-only", b"postgres"):
            category = classify_db_candidate(password, host)
            if classification is not None:
                classification.add(category)
            if category != "explicit_documentation_example":
                hits.add("remote_db_password_candidate")
    return hits

def candidate_context(data):
    # Context hints only. A candidate is never suppressed by this heuristic.
    hints = set()
    for match in PG.finditer(data):
        password, host = match.groups()
        if host.lower() in (b"localhost", b"127.0.0.1", b"postgres", b"db") or b"$" in password or password.lower() in (b"password", b"your-password", b"your_password", b"fixture-only", b"postgres"):
            continue
        if classify_db_candidate(password, host) == "explicit_documentation_example":
            continue
        line = data[max(0,data.rfind(b"\n",0,match.start())+1):data.find(b"\n",match.end()) if data.find(b"\n",match.end()) >= 0 else len(data)].lower()
        hints.add("contains_placeholder_markers" if any(x in password.lower() for x in (b"example",b"dummy",b"placeholder",b"replace",b"changeme",b"redact",b"sample",b"test",b"fake")) else "no_obvious_placeholder_marker")
        hints.add("fixture_or_example_context" if any(x in line for x in (b"fixture",b"example",b"dummy",b"synthetic",b"mock",b"test",b"sample")) else "no_explicit_fixture_context_on_line")
    return hints

def main():
    locate = "--local-locate" in sys.argv[1:]
    if locate and (os.environ.get("CI") or os.environ.get("GITHUB_ACTIONS") or not sys.stdout.isatty()):
        raise SystemExit("Local locate requires a private interactive terminal; disabled in CI.")
    assert "supabase_secret" in scan(b"sb_" + b"secret_" + b"X" * 25)
    assert not scan(b"sb_publishable_" + b"X" * 25)
    objs = subprocess.check_output(["git", "rev-list", "--objects", "--all", "--no-object-names"])
    metadata = subprocess.run(["git", "cat-file", "--batch-check"], input=objs, stdout=subprocess.PIPE, check=True).stdout
    blobs = []
    skipped = 0
    for line in metadata.splitlines():
        fields = line.split()
        if len(fields) != 3:
            raise RuntimeError("Unexpected Git object metadata")
        oid, kind, size = fields
        if kind == b"blob":
            if int(size) <= LIMIT:
                blobs.append(oid)
            else:
                skipped += 1
    counts = collections.Counter()
    classifications = collections.Counter()
    context_counts = collections.Counter()
    proc = subprocess.Popen(["git", "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    try:
        for oid in blobs:
            proc.stdin.write(oid + b"\n")
            proc.stdin.flush()
            header = proc.stdout.readline().split()
            if len(header) != 3 or header[1] != b"blob":
                raise RuntimeError("Unexpected Git blob")
            size = int(header[2])
            content = proc.stdout.read(size)
            if len(content) != size or proc.stdout.read(1) != b"\n":
                raise RuntimeError("Incomplete Git blob")
            categories = set()
            hits = scan(content, categories)
            counts.update(hits)
            if 'remote_db_password_candidate' in hits:
                context_counts.update(candidate_context(content))
            if locate and hits:
                # Object ID only, never its contents. Use git log --all --find-object=<id> locally.
                print('LOCAL ONLY:',oid.decode('ascii'), ','.join(sorted(hits)))
            classifications.update(categories)
    finally:
        proc.stdin.close()
        proc.wait()
    if proc.returncode:
        raise RuntimeError("Git scan failed")
    print(json.dumps({"scanned_blobs":len(blobs),"oversize_blobs_not_scanned":skipped,"candidate_blob_counts":dict(counts),"remote_db_classification_blob_counts":dict(classifications),"remote_db_context_hint_counts":dict(context_counts)},sort_keys=True))
    print("Scope: reachable refs in this checkout, high-confidence patterns only; owner review required for any candidate or skipped blob.")
    return 1 if counts else 0

if __name__ == "__main__":
    sys.exit(main())
