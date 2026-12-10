# Kladd medan du byggjer ny WOD

Ein ny WOD i den vanlege byggjaren blir lagra automatisk i nettlesarfana. Opna
byggjaren på nytt i same fane og med same konto etter å ha navigert vekk eller
lasta sida på nytt. Namn, format, øvingar, dosering og uferdige felt kjem tilbake.
Kladden er ikkje synkronisert med serveren, andre faner eller andre einingar.
Han er ikkje ein reservekopi etter at fana er lukka.

«Forkast kladd» spør før sletting. Å gå ut av byggjaren beheld kladden. Eit
biblioteksvar med WOD-ID fjernar han etter lagring, også ved privat lagring.
Når lagringa ikkje er stadfesta, står kladden att; sjekk biblioteket før eit
nytt lagringsforsøk. Lagring og publisering krev framleis ei eiga handling.
Publiseringsvalet blir aldri lagra som del av kladden.

Dette gjeld ferske WOD-ar. Redigering og kopiering av eksisterande bibliotekøkter,
import, PT-tildeling/planøkter og Werkstatt sine arbeidskopiar brukar ikkje denne
kladdplassen. Lesefeil, ukjent format og delt tilstand blir ikkje overskrivne.

## Lokal verifisering

- `node --test scripts/wod-session-draft.test.mjs` (frå `v2/`).
- Start `vite --config vite.video-demo.config.js`. Køyr
  `python scripts/wod-session-draft-browser-test.py` med lokal Playwright/Chromium.
  Bruk `CHROMIUM_PATH` og `WOD_DRAFT_AUDIT_PORT` ved behov.
  Testen brukar den verkelege WOD-byggjaren og ei syntetisk teneste; han avviser
  nettverksførespurnader utanfor audit-tenaren. Ingen produksjonsdata blir nytta.
