# Delvis treningsøkt og PT-godkjenning

Dette er ein lokal akseptansetest, ikkje ei produksjonsmigrering. Bygg appen
med `VITE_SUPABASE_URL=https://formwerk-audit.supabase.test` og
`VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_synthetic_fixture_only`, og
server byggjet frå `/Garasjegym/`. Oppgje porten med `DIRECTIVE5_PORT`.

`DIRECTIVE5_SEQUENCE_REVIEW=1 python scripts/directive5-pt-plan-member-e2e.py`
køyrer den ekte appen i Chromium med syntetiske Auth/REST-svar. For lokal
databasetest, set i tillegg `DIRECTIVE5_LOCAL_DB=1`, `GG_SUPABASE_ROOT`
til absolutt sti til `v2/supabase` og `PGLITE_MODULE` til lokal
`@electric-sql/pglite@0.3.15` si `dist/index.js`. Bruk `FORM_CHROME` ved
behov for å velja lokal Chromium. Ingen kontoar eller servernøklar trengst.

Lokal databasevariant køyrer heile migreringsrekkja i minnet, med syntetiske
roller og eit avgrensa adapterlag. Nettlesaren sparar nøyaktig same
øktpayload gjennom den ordinære lagringsfunksjonen. PT-godkjenning,
treningsloggen, og neste økt sin startkontroll brukar den lokale databasen.
Andre REST-kall og autentisering er syntetiske. All trafikk utanfor
testserveren og den reserverte fixture-adressa blir stoppa av testen.

Køyr lokal databasevariant på nytt med `GG_PT_REVIEW_BASELINE=1` for å
stadfesta det gamle utfallet: ei delvis økt blir lagra, men neste økt er alt
ledig før PT har godkjent. Kandidaten skal visa delvis økt, halda neste låst,
og først sleppa opp etter eksplisitt godkjenning; historikken blir ikkje
omskriven. Den same avtalen gjeld etter at medlemmet opnar appen på nytt.

Testen erstattar ikkje godkjenning av skjemaendring, reservekopi, eller
verifisering av vertsbasert Supabase Auth/Data API og produksjonspublisering.
