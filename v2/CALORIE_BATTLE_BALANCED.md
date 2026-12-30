# Calorie Battle – balansert poengmodell

Nye **CAL**-økter brukar ein låst kalibrering i lagoppsettet: 3:00 per komplett
golvrunde (6:00 per golvtur med to rundar), 13 CAL/min sykkel, 10 CAL/min roing og korreksjon ×1,25. Dette er
førebelse referansar, ikkje målte verdiar frå brukarane. Endra dei før start
dersom maskinene eller golvdoseringa krev det. Meter-formatet er uendra.

- Godkjend golvtur: `(referansesekund_per_runde × rundar_per_tur - tursekund) / 60 × CAL/min × faktor`. Kvar runde får eiga tid, men poenga blir først tildelte ved fullført tur.
- Pågåande/uferdig tur: ingen bonus, trekk for medgått tid sidan førre fullførte tur × rate × faktor.
- Når eit lag er ferdig med sin fase, reknast venta ekstra maskinkaloriar
  under venting frå med faktor 1,0 (ikkje 1,25: då ville den raskare
  golvrunden sin gevinst bli oppheva).
- Poeng blir avrunda symmetrisk til tidelar per komponent og summert i
  heiltalstideler. Målt CAL blir aldri overskriven med poeng.
- Berre fullførte konkurransar får ein korrigert vinnar. Éitt lag får
  korrigert poengresultat utan fiktiv motstandar.
- Stoppa klokka, nullstilling, nedteljing og felles maskinbyte er skilte frå
  rundetidene. Stopp maskinene i pause og når begge lag har passert barrieren.
  Det er manuell måling: poengmotoren kan ikkje kontrollere maskinaktivitet
  under ein pause eller stadfeste reps fysisk.

## Lagring og deling

Nye økter lagrar kvar runde sitt sluttidspunkt, maskinbyte og kalibrering i
`result_data.group_calorie_battle.calorie_balance` (versjon 2).
Eksisterande `team_totals` og `winner` beheld råkalori-kontrakten for eldre
klientar/RPC-ar. Nye konkurransevisingar avleier korrigert poeng og vinnar frå
det same datasettet. Rå CAL er framleis redigerbart via eksisterande autoriserte
RPC; korrigering påverkar ikkje rundetidene. Medlems-, PT- og loggvisingar brukar
poeng for balanserte økter; detaljvisinga viser begge.

Eldre økter, gamle pågåande utkast og etterregistrering utan rundetider blir
ikkje endra eller gitt konstruerte rundetider. Mottakar av godkjend partnarlogg
får identisk numerisk snapshot og korrekt relativ golvslot; sensitivt fritekst-
eller identitetsinnhald blir ikkje kopiert. Ny SQL-migrasjon må vera installert
før utrulling av klienten, elles vil eldre delings-RPC droppe snapshotet.

## Verifikasjon

- `npm test`, `npm run build`
- Responsiv audit av Calorie Battle på 320×568 til 1440×900.
- `GG_PGLITE_MODULE=<installert PGlite modul> node scripts/calorie-battle-balance-postgres.mjs`
  køyrer isolert PostgreSQL-fixture av deling, korrigering, ugyldige snapshot,
  tilgang og eldre loggar. Ingen produksjonsdata.
- Utan faktisk maskintelemetri kan modellen ikkje garantere rettferd ved
  momentant mykje høgare/lågare kalorirate enn den låste referansen.

## Kontrollerte historiske lagresultat
Eldre fullførte økter med eitt lag og fire lagra, stigande sluttider for
golvturane kan etter kontroll få eit eksplisitt historisk snapshot (versjon
3, `turn_end_seconds`). Dette er **ikkje** ei automatisk endring av
gamle resultat. Enkeltrundetider manglar og blir ikkje rekonstruerte eller
viste. Maskinbyte vart ikkje tidsstempla separat, så eventuell upausa
bytetid er med i tredje tur. Vis denne avgrensinga i loggen. Det historiske
snapshotet er berre brukt til kontrollerte, allereie stadfesta lagloggar;
timeren opprettar framleis versjon 2 med fullstendige rundetider.
