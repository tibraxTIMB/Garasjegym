# Testa utrulling av PT-godkjenning

Dette er ein versjonert **kandidat**, ikkje ei godkjend endring i produksjon.
Fila vart oppretta med Supabase CLI `migration new` og flytta ut av
`migrations/`. Ho erstattar berre den eksisterande triggerfunksjonen, utan å
endra tabellar, tilgangar eller historiske registreringar. Ho nektar å køyra
dersom utgangspunktet ikkje samsvarar med den gjennomgåtte funksjonen.

Test med Node og lokal `@electric-sql/pglite@0.3.15`:
`PGLITE_MODULE=/absolutt/sti/til/dist/index.js node v2/supabase/preflight/pt_sequence_guard_rollout.mjs`.
Dette brukar ein tom lokal database, eit skjema utan produksjonsdata og det
versjonerte migreringsløpet. Det prøver utrulling, tilbakeføring og avvising av
feil startversjon. Ingen kontoar, servernøklar eller hosta database er involverte.

Det finst eigne testar for resultatlagring, tilordna PT og godkjenning i
nettlesar/lokal database. Tilbakeføring set funksjonen attende, men skriv
ikkje om dei vurderingsflagga som vart sette medan rettinga var aktiv.
Ikkje aktiver kandidaten utan dokumentert godkjenning og ei verifisert
gjenoppretteleg reservekopi, jf. `docs/OPERATIONS.md`. Den ordinære
publiseringskontrollen for nettappen gjeld framleis.
