#!/usr/bin/env python3
"""Validate actual Garmin test output, not only monkeydo exit status."""
import re
import sys
from pathlib import Path

EXPECTED = {
    "nativeHandoffSymbols", "pruefwerkTimerLifecycle", "pruefwerkEmom",
    "pruefwerkInterval", "pruefwerkCapAndCancel", "pruefwerkHomeHitGeometry",
}
CANARY = "pruefwerkFailureCanary"

def validate(log, negative=False):
    log = log.replace("\r", "")
    # Garmin documents a RESULTS table and a count/summary. Require explicit
    # names AND outcomes to prevent empty output or a partial run passing.
    sections = re.split(r"(?m)^\s*RESULTS\s*$", log)
    if len(sections) != 2:
        raise ValueError("Exactly one native RESULTS section required")
    table = sections[1]
    results = re.findall(r"(?m)^\s*(\w+)\s+(PASS|FAIL|ERROR)\s*$", table)
    expected = EXPECTED | ({CANARY} if negative else set())
    if len(results) != len(expected) or {name for name, _ in results} != expected:
        raise ValueError("Native result names/count do not match test contract")
    counts = re.findall(r"(?m)^\s*Ran\s+(\d+)\s+tests?\s*$", table)
    if counts != [str(len(expected))]:
        raise ValueError("Missing or wrong native execution count")
    expected_status = "FAILED" if negative else "PASSED"
    summary = re.findall(r"(?m)^\s*(PASSED|FAILED)\s*\(([^)]*)\)\s*$", table)
    if len(summary) != 1 or summary[0][0] != expected_status:
        raise ValueError("Missing or wrong native summary")
    pairs = dict(re.findall(r"(\w+)\s*=\s*(\d+)", summary[0][1]))
    failed = pairs.get("failed", pairs.get("failures"))
    if failed != ("1" if negative else "0") or pairs.get("errors") != "0":
        raise ValueError("Failure/error counts disagree")
    if "passed" in pairs and pairs["passed"] != str(len(EXPECTED)):
        raise ValueError("Pass count disagrees")
    for name, status in results:
        if status != ("FAIL" if name == CANARY else "PASS"):
            raise ValueError("Unexpected outcome: " + name)
    return len(results)

def selftest():
    def fixture(negative=False):
        rows = [name + " PASS" for name in sorted(EXPECTED)]
        if negative:
            rows.append(CANARY + " FAIL")
        return ("RESULTS\nTest: Status:\n" + "\n".join(rows)
                + f"\nRan {len(rows)} tests\n"
                + ("FAILED (passed=6, failed=1, errors=0)" if negative
                   else "PASSED (passed=6, failed=0, errors=0)"))
    assert validate(fixture()) == 6
    assert validate(fixture(True), True) == 7
    assert validate(fixture().replace("passed=6, failed=0", "failures=0")) == 6
    for log, negative in [
        ("", False), (fixture().replace("Ran 6 tests", "Ran 0 tests"), False),
        (fixture().replace("pruefwerkEmom PASS", "pruefwerkEmom FAIL"), False),
        (fixture(True), False), (fixture(), True),
        (fixture().replace("errors=0", "errors=1"), False),
        (fixture().split("Ran")[0], False),
        (fixture(True).replace(CANARY+" FAIL", CANARY+" PASS"), True),
    ]:
        try:
            validate(log, negative)
        except ValueError:
            continue
        raise AssertionError("Invalid test evidence accepted")
    print("PASS: strict native-result evidence parser self-test")

if __name__ == "__main__":
    if sys.argv[1:] == ["--self-test"]:
        selftest()
    else:
        if len(sys.argv) != 3 or sys.argv[1] not in ("positive", "negative"):
            raise SystemExit("usage: check-run-no-evil.py positive|negative logfile")
        try:
            n = validate(Path(sys.argv[2]).read_text(errors="replace"), sys.argv[1] == "negative")
        except ValueError as exc:
            raise SystemExit(f"FAIL: {exc}")
        print(f"PASS: {sys.argv[1]} native test evidence, {n} executed")
