# HANDGELENK — permanent Garmin Native Excellence directive
Owner directive 2026-12-08. HANDGELENK only; no TinyWerk, PURE ERG, web-app feature work, production data or releases. Applies alongside MASTER-DEVELOPMENT-DIRECTIVE and GARMIN_NATIVE_FIRST. This is an ongoing standard, not a time-limited project. No automatic publication or paid service. Baseline reviewed: 712d6959746c5d091540bcbce4b12cdf4008c650 (six-digit private USB candidate; not the web production branch).

## Mandatory change gate
Before changing a feature: record official Garmin API and UX references, date, SDK/toolchain version, minimum API, supported app types, target models, permissions, lifecycle, memory/battery and supported alternatives. Prefer native behavior and controls where they improve accessibility and reliability. Keep existing identity, working engine, offline cache, result journal, signing and sync. No speculative API substitution. Every exception needs a reason and regression evidence. Review official SDK and device profiles before each build; upgrade in a separate isolated candidate after comparing with the pinned baseline. Never infer API support from SDK version alone.

## Model matrix (documentation reviewed 2026-12-08)
| Target | Documented API | Display | Input |
|---|---|---|---|
| fenix7pro | 5.2 | 260x260 MIP, 64 colors | buttons first, optional touch |
| venu3s | 5.2 | 390x390 AMOLED | touch first plus hardware controls |
| vivoactive4 | 3.3 | 260x260 MIP, 64 colors | native touch and hardware fallback |
Source: https://developer.garmin.com/connect-iq/compatible-devices/ . Firmware/device profiles and actual capability checks remain decisive. Current manifest 3.2.0; pinned compiler 9.2.0. Garmin overview search advertised SDK 9.3.0; verify exact release and availability in SDK Manager before upgrading. Do not raise minimum API or remove Vivoactive 4 silently.

## Native first inventory
- BehaviorDelegate maps semantic input; use where compatible with current state machine. Menu2 is already used for idle menus. Evaluate NumberPicker and Confirmation for dose/finish, ActionMenu and ViewLoop for contextual interactions only if model support and timer continuity are proven. ActionMenu starts at API 3.4, not a shared Vivoactive 4 baseline. Never register sets from navigation. GlanceView is existing, model-gated in Jungle.
- Application.Storage is existing local runtime storage. Properties/Settings must respect actual sideload support, validate values and preserve durable data. Attention uses sparse useful signals. Use Sensor and SensorDelegate, ANT+ or BLE only when needed; native pairing is model/runtime dependent. Do not add parallel sensor stacks.
- ActivityRecording + FitContributor are already used for recording/developer fields. Developer fields are not a documented arbitrary native strength SET writer. Never present custom lap data as Garmin native reps/weight or promise Connect muscle maps.
- Communications.makeWebRequest and official Mobile SDK are documented alternatives. Existing direct authenticated phone/Internet bridge remains authoritative until a complete alternative passes. Native Android companion would require separate installed app and permissions; no new companion by default.
- PersistedContent.Workout/toIntent, System.exitTo (not a separate module called System.Intents) are investigated in NATIVWERK. No automatic handoff. App type remains watch-app; no new consumer data field, widget or watch face without demonstrated benefit and approval.
- Complications and extra Glance views are optional, not a new entry point requirement. Prefer one relevant workout and no admin on wrist.

## Architecture decision and isolated feasibility
See ../nativwerk/NATIVE-EXCELLENCE-FEASIBILITY.md. Existing HANDGELENK is fallback and owns compound/AMRAP/EMOM/Tabata/partner semantics. Native individual structured strength may use Garmin player after explicit confirmation only after physical and account-specific acceptance. Preserve actuals vs prescribed dose. Never double-record, guess muscle groups from activity type, auto-import by approximate time/name, or write to Connect through unsupported endpoints. Native player owns its own recording.

## UX and QA
Use Garmin UX guidelines and Personality Library; large digits and text, semantic back/start/lap, single tap, visible focus, no color-only meaning. MIP/AMOLED/mono contrast and device resource profiles, not generic scaled layouts. Existing Jungle profiles retained. No separate watch application unless justified.
Each change logs source review, Node/host checks, model compiler checks, Monkey C Run No Evil, simulator UI & Intent Launched, FIT playback/decoder, Debugger/Profiler, ERA, Monkey Graph/Motion when relevant, and physical test. Record separately PASS/FAIL/NOT RUN with commit, tool version, model, reproduction and evidence; simulator cannot prove native player's behavior. Physical tests cover sweat, touch/buttons, cancellation, interruption, pulse, offline/reconnect, safe saving, no duplicates, battery and native Garmin Connect display. Never call a compile a physical pass. Do not publish without explicit owner approval and stable signer.

## Maintenance
This file and linked feasibility ledger are mandatory inputs to future HANDGELENK development. Record new API sources/decisions, failures and test evidence here or in the linked ledger. Recheck SDK and model support before each change. No background execution claim; ongoing work occurs through actual development runs. No private user data, keys, real workouts or other repository code in this public repo's test fixtures.
Primary: https://developer.garmin.com/connect-iq/overview/
UX: https://developer.garmin.com/connect-iq/user-experience-guidelines/ and https://developer.garmin.com/connect-iq/personality-library/
Testing: https://developer.garmin.com/connect-iq/core-topics/unit-testing/ ; https://developer.garmin.com/connect-iq/reference-guides/visual-studio-code-extension/
