#!/usr/bin/env bash
# Built GarasjeGym and synthetic-data journeys only; never publishes.
set -euo pipefail
cd "$(dirname "$0")/.."
if ! git diff --quiet HEAD --; then
  printf '%s\n' 'Commit tracked changes on the development branch before running this evidence suite.' >&2
  exit 2
fi
python3 -c 'import playwright.sync_api'
logs=${GG_MOBILE_EVIDENCE_DIR:-$(mktemp -d -t gg-mobile-evidence-XXXXXXXX)}
mkdir -p "$logs"
logs=$(cd "$logs" && pwd)
players=()
finish() {
  local code=$?
  for p in "${players[@]}"; do kill "$p" 2>/dev/null || true; done
  printf 'Mobile evidence for %s; exit %s; logs: %s\n' "$(git rev-parse --short HEAD)" "$code" "$logs"
}
trap finish EXIT

wait_local() {
  local url=$1
  for _ in {1..25}; do
    if curl --fail --silent --max-time 2 "$url" >/dev/null; then return 0; fi
    sleep 1
  done
  printf 'Synthetic test host did not start: %s\n' "$url" >&2
  return 1
}

export VITE_SUPABASE_URL=https://formwerk-audit.supabase.test
export VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_synthetic_fixture_only
export VITE_GG_SYNCHRON_ENABLED=false
if [[ -n "${GG_CHROMIUM:-}" ]]; then
  export FORM_CHROME="$GG_CHROMIUM" CHROMIUM_PATH="$GG_CHROMIUM"
fi
export FORM_PORT=${GG_BUILT_TEST_PORT:-4240} ACTA_PORT=${GG_SYNTHETIC_TEST_PORT:-4241}
export DIRECTIVE5_PORT="$FORM_PORT" DIRECTIVE5_MEASURES_PORT="$FORM_PORT" EMOM_AUDIT_PORT="$ACTA_PORT" FORM_OUT="$logs/screens"
export GG_WARMUP_AUDIT_BASE="http://127.0.0.1:$ACTA_PORT"
if [[ -n "${GG_CHROMIUM:-}" ]]; then export GG_WARMUP_CHROME="$GG_CHROMIUM"; fi
export DIRECTIVE5_REQUIRE_EARLY_TRUTH=1 DIRECTIVE5_PLAN_READBACK=partial

npm test >"$logs/host.log" 2>&1
npm run build >"$logs/build.log" 2>&1
node scripts/check-tablet-lab-artifact.mjs
./node_modules/.bin/vite preview --host 127.0.0.1 --port "$FORM_PORT" --strictPort >"$logs/built-server.log" 2>&1 &
players+=("$!")
wait_local "http://127.0.0.1:$FORM_PORT/Garasjegym/"
./node_modules/.bin/vite --config vite.video-demo.config.js --host 127.0.0.1 --port "$ACTA_PORT" --strictPort >"$logs/audit-server.log" 2>&1 &
players+=("$!")
wait_local "http://127.0.0.1:$ACTA_PORT/ui-audit.html"

for scenario in FORM_PERSONAL_TRAINING FORM_OSLO_WOD FORM_SKILL_FOCUS; do
  env "$scenario=1" python3 scripts/formwerk-home-browser-test.py
done | tee "$logs/member-home.log"
FORM_PERSONAL_TRAINING=1 FORM_PERSONAL_PLAN_KIND=training_plan FORM_WIDTH=390 python3 scripts/formwerk-home-browser-test.py | tee "$logs/member-plan-without-course.log"
FORM_WEEK_NAVIGATION=1 FORM_DETAIL_LAZY=1 python3 scripts/formwerk-home-browser-test.py | tee "$logs/weekly-detail.log"
FORM_WEEK_NAVIGATION=1 FORM_DETAIL_LAZY=blocked FORM_WIDTH=390 python3 scripts/formwerk-home-browser-test.py | tee "$logs/detail-fallback.log"
FORM_WEEK_NAVIGATION=1 FORM_DETAIL_RACE=1 python3 scripts/formwerk-home-browser-test.py | tee "$logs/detail-order.log"
for error in foreign different missing exercises; do
  FORM_WEEK_NAVIGATION=1 FORM_DETAIL_RETRY="$error" FORM_WIDTH=390 python3 scripts/formwerk-home-browser-test.py
done | tee "$logs/detail-retry.log"
FORM_WEEK_NAVIGATION=1 FORM_WEEK_LEGACY_CAP=1 python3 scripts/formwerk-home-browser-test.py | tee "$logs/week-legacy-cap.log"
for status in active missing; do
  FORM_ASSIGNMENT_LAUNCH="$status" python3 scripts/formwerk-home-browser-test.py
done | tee "$logs/assignment-launch.log"
for status in unknown partial limit complete; do
  FORM_WEEK_NAVIGATION=1 FORM_DETAIL_STATUS="$status" FORM_WIDTH=390 python3 scripts/formwerk-home-browser-test.py
done | tee "$logs/detail-status.log"
for note in stale saved; do
  FORM_WEEK_NAVIGATION=1 FORM_DETAIL_NOTE="$note" FORM_WIDTH=390 python3 scripts/formwerk-home-browser-test.py
done | tee "$logs/detail-note.log"
python3 scripts/pt-unified-move-browser-test.py | tee "$logs/pt-move.log"
python3 scripts/pt-studio-calendar-window-browser-test.py | tee "$logs/pt-plan-progression.log"
python3 scripts/pt-staff-completion-browser-test.py | tee "$logs/pt-staff-completion.log"
python3 scripts/pt-week-copy-browser-test.py | tee "$logs/pt-week-copy.log"
python3 scripts/pt-wod-replacement-browser-test.py | tee "$logs/pt-wod-replacement.log"
python3 scripts/pt-appointment-assignment-browser-test.py | tee "$logs/pt-appointment-assignment.log"
python3 scripts/pt-result-outcome-browser-test.py | tee "$logs/pt-coach-outcome.log"
python3 scripts/member-appointment-browser-test.py | tee "$logs/member-appointment.log"
for scenario in '' fresh missing leave; do
  DIRECTIVE5_COLD_WOD="$scenario" python3 scripts/directive5-pt-plan-member-e2e.py
done | tee "$logs/pt-to-result.log"
for outcome in time_cap missing; do
  DIRECTIVE5_PLAN_READBACK="$outcome" DIRECTIVE5_COLD_WOD='' python3 scripts/directive5-pt-plan-member-e2e.py
done | tee "$logs/pt-result-status.log"
DIRECTIVE5_SEQUENCE_REVIEW=1 python3 scripts/directive5-pt-plan-member-e2e.py | tee "$logs/pt-partial-review.log"
python3 scripts/directive5-measured-only-browser-test.py | tee "$logs/measured-results.log"
for test in acta-clear-set acta-timer-origin acta-amrap-completion acta-amrap-actual-reps emom-timing; do
  python3 "scripts/$test-browser-test.py"
done | tee "$logs/timer-builder.log"
python3 scripts/composite-fullscreen-browser-test.py | tee "$logs/warmup-fullscreen.log"
GG_RIR_AUDIT_BASE="http://127.0.0.1:$ACTA_PORT" python3 scripts/compact-rir-browser-test.py | tee "$logs/compact-rir.log"
WOD_DRAFT_AUDIT_PORT="$ACTA_PORT" python3 scripts/wod-session-draft-browser-test.py | tee "$logs/wod-draft-rir.log"
python3 scripts/group-booking-trust-browser.py >"$logs/group-member.log" 2>&1
python3 scripts/staff-class-edit-browser.py >"$logs/group-staff.log" 2>&1
python3 scripts/staff-group-attendance-browser.py >"$logs/group-attendance.log" 2>&1
