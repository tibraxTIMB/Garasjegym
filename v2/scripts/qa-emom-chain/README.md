# Isolated Chromium acceptance: E2MOM authoring and ACTA

With the repository's v2 npm dependencies already installed and Python Playwright with Chromium available, run from the repository root:

```sh
bash v2/scripts/qa-emom-chain/run.sh
```

Set CHROMIUM_BIN to an existing Chromium executable if needed, for example CHROMIUM_BIN=/tmp/chromium. Use a free local port 4234. No account, secrets, production URL, database connection, or deploy is needed.

The fixture runs the production builder, saved WOD card, training timer, and result components in a synthetic shell. Both the WOD storage and result RPC are intercepted locally, with non-loopback browser requests blocked and asserted absent. At 390 × 844, it checks a 6:00 E2MOM, first three one-rep movements together each interval, then the alternative layout rotating one movement per interval. Browser time advances in 121-second jumps. The same-slot workout reaches completion, submits one ACTA result (20 kg complete, 25 kg failed, one blank), and leaves the original WOD unchanged. This is not a database, policy, physical-device, or unmodified full app integration test.

Optional: GG_J_MODE=rotate runs only the alternating path. GG_J_MODE=direct uses the fixture's direct plan editor callback instead of WOD draft insert; GG_J_EXPECT_DIRECT selects the expected direct summary (default E1MOM on base 905c8521, E2MOM after the separate label fix). The default mode does not exercise that alternate editor.
