# GG Strength Pilot

This diagnostic watch app has a **different application ID and filename** from HANDGELENK. It does not pair, request user or sensor permissions, record an activity itself, or write to the GarasjeGym service. It downloads one pinned, synthetic workout through Garmin's FIT import path. After an explicit second action, the operating system opens Garmin's native strength player. Normal Garmin synchronization is separate from this app.

- Build with Connect IQ 9.2.0 for Fēnix 7 Pro or Venu 3S. Name the sideloaded binary `GG-Pilot.prg`; do not replace `Handgelenk.prg`. Do not install anything before physical-test approval.
- Opening the independent app and launching the native strength player proves only this diagnostic path. It does not prove HANDGELENK's authenticated workout download and does not import results back into GG.
- The [physical test and offline FIT checklist](../STRENGTH-PILOT-CHECK.md) explains the three sets and verifying the activity and muscle map. In this standalone app, use **Hent testøkt**, then **Opne Garmin**. There is no automatic launch after download.
- Tests run the app's decision bodies with fixtures. CI compiles device binaries with temporary signing and discards them; it does not publish or distribute any package.

[Garmin FIT download](https://developer.garmin.com/connect-iq/core-topics/downloading-content/) · [Persisted workout](https://developer.garmin.com/connect-iq/api-docs/Toybox/PersistedContent/Workout.html).
