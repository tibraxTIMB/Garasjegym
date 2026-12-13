# Varier rundane – integrasjonskontrakt
AMRAP er framleis AMRAP. Vanleg AMRAP har ingen matrix-verdi. Ingen ny tidsmodus, ikkje fleire skjermar.

- Valet "Varier rundane" skal liggje diskret ved dagens Reps per runde. Opne berre ved behov. Gjenbruk øvings- og doseringsfelt, med kopier/flytt/fjern og eit lite mønsterval. Bruk stabil identitet per øvingsrad; ikkje øvingsnamn som nøkkel.
- Versjon 1 er repbasert og repeterer sekvensen fram til tidsgrensa. Ikkje aktiver for tids-, distanse-, kalori-, kompleks- eller samspeloppgåver før resultateining og gjennomføring er verifisert. Rader som ikkje finst i denne runden er ikkje utført arbeid.
- Normaliser plan ved lagring og ved oppstart; bevar den i WOD-snapshot og delresultat. Ikkje endre gamle WOD-ar. Valider alle aktive doseringsnivå. Berre opne funksjonen i UI etter at lagring, hydrering og timer/resultat er testa saman.
- Timer: vis oppgåvene i gjeldande runde, neste runde, eitt stort rundetrykk og angre. Rundeskift kjem berre frå stadfesta trykk. AMRAP-tida er fast, uavhengig av sekvenslengda.
- Resultat: bruk amrapMatrixScore for total og per øving, med faktisk registrerte rundar + ekstra reps. Aldri fast rundesum for varierande plan. Dosert vekt er ikkje bevis for faktisk brukt vekt; ikkje automatisk PR.
- Test minst éi ulik rundelengd, ein runderepetisjon, delvis siste runde, angre, sluttid, opning av historikk, kopi og eksisterande AMRAP utan Matrix.
Denne pakken inneheld berre rundemotor og einingstest. UI, schema/hydrering, timer og historikk er medvite ikkje kopla til før ende-til-ende-integrasjon.

Persistence: `amrap_rounds` is stored per schema item, with a common count and explicit round/position cells. This avoids dangling editor keys on copy/hydration. The builder preserves it and validates structural consistency, and historical snapshots retain it. The authoring control and runtime remain disabled until complete integration.

Runtime candidate: timer reads per-row round cells, shows current and next tasks based on confirmed laps, and blocks unsupported/malformed plans before start. Score save validates the next-round maximum; history uses the stored plan to calculate repetitions. Authoring remains disabled pending real browser tests and complete result verification.
