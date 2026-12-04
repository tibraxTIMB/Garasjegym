# EISENBRÜCKE E01 — exercise catalogue audit

Snapshot: 4 December 2026, 239 active GarasjeGym exercise definitions. FIT SDK 21.217.0 (the existing pinned dependency). The official source is https://github.com/garmin/fit-javascript-sdk/blob/21.217.0/src/profile.js.

`e01-catalogue.json` contains UUID, original name, original category, equipment, audit status and numerical Garmin category/subtype pair or review alternatives for every exercise.

- exact (107): curated semantic/equipment match to a valid FIT enum; not yet proven on a physical device or in Garmin Connect.
- review (95): candidate only; actual equipment, technique, subtype or activity modality must be resolved explicitly.
- unmapped (37): no defensible equivalent identified. Preserve original exercise, do not silently substitute.

Numeric enum validity is not evidence of a Garmin Connect exercise display or a completed physical workout. In particular cardio, holds, yoga, mobility and Pilates require appropriate duration/distance or modality semantics, not synthetic strength sets.

Back squat must not map to sandbag back squat; Row means rowing machine. Pendlay Row remains review because barbell row doesn't explicitly specify the floor reset. Thruster is equipment-dependent; Dumbbell Thruster has a separate exact code. No user account data or workout results are included.

This is a non-runtime audit snapshot on the development branch. It does not alter the live catalogue, existing exports, exercise names, workout logs or Garmin activities. E02 must implement permanent approval, equipment-aware lookup and safe handling of unknown variants; do not import review candidates automatically. E03–E06 still need to prove native Connect activity enrichment and duplicate prevention.

Validation: `node --test v2/scripts/exportwerk-fit.test.mjs` from repository root after installing the pinned v2 dependencies.
