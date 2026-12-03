# GIPFELWERK — MIP instrument design candidate
Target: 95% of practical MIP design quality, measured only after physical review. Both Fenix 7 Pro and Vivoactive 4 use 260x260 layout; preserve shared touch targets and hardware navigation. No timer semantics or workout storage changes.
- G01 measured typography and primary clock with separate metadata/dose slots.
- G02 circular clipping bounds, unchanged shared hit targets, explicit separation of ready actions.
- G03 native vector pulse mark and progress bar; no bitmap/gradient dependency.
- G04 measured focus/menu controls retained; pause key hint and exercise count made clearer. Full menu simplification still to verify.
- G05 central clock moved up, phase/context combined; avoid ready detail over actions. Touch mode detail constrained to preserve actions.
- G06 optional graph, pulse icon, high contrast; native pulse source unchanged.
- G07 clearer current exercise/dose and remaining-set info; editor geometry unchanged.
- G08 EMOM multi-item and interval/rest label behavior retained; formats share layout. Full format-specific simulator walkthrough outstanding.
- G09 no heavy animations; existing transition state and safe actions retained; no transition timing change.
- G10 phone-only Performance/Fokus/Trenar presets, graph and contrast toggles, member revision/ack; old config keys accepted.
- G11 build both actual device profiles via pinned SDK. Font metrics differ; verify device-specific results.
- G12 synthetic circle/profile tests and native compilation required; physical screenshots and 95% acceptance not yet achieved.
Deployment: KZ SQL remains staged, no production changes, no private signing or OTA claims. Existing older watch config remains valid. Test account scope and revocation in isolated database before enabling.

## G12 release gate refinement
Remote data page profiles added (local, focus, performance, complete). Timer is mandatory and non-applicable plan pages filtered. Local configuration is retained as fallback; remote settings are read only while applicable. No new production deploy. Real device display acceptance, stable private signing and production enablement remain separate gates.
