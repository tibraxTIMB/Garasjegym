# REGENERATION ENGINE — arbeidslogg
2026-12-21 · R01–R04 første del, R05/R07 tidleg pilot.

## Arbeidsmåte
Bruk eksisterande Life & Performance-kandidat (PR #278), aldri legacy main. Målretta lesing og lokale testar før commits. Samle relaterte endringar; ikkje start CI om att utan ny grunn. Full Vite, browser, release og rolletest før eventuell integrering. Ingen publisering eller databaseendring på grunnlag av denne loggen.

## Kontrollert grunnlag
- Aktiv produksjonskode: v2/ på garasjegym-2.0-sturm­kopf. Sjekka produksjons-SHA cb2ed104; eksisterande kandidat a71b5131 var fire commits framfor.
- Garmin Health-funksjon er installert. Offisiell Personal API er for den einskilde eigaren, ikkje ein fleirbrukar-integrasjon. Live key/token, aktivert status, faktisk datastruktur og fullstendigheit er ikkje verifiserte. Ingen nøkkelverdi skal lesast ut eller lagrast i repoet.
- Gjenbruk eksisterande anatomicalIntelligence, trainingActivity, recoveryExposure, recoveryDose, recoveryHistory og LifePerformance. Ingen parallelle databasar, ny hovudmeny eller nye abonnementsutgifter.
- Eksisterande 46 relevante testar køyrde lokalt på henta kjeldefiler. 10 nye fusjons-/baseline-testar, totalt 56/56 lokalt; ikkje full appbuild eller live Garmin-test.

## Modell 0.1.0
Brukar dokumentert individuell treningshistorikk, repetert rørslemønstereksponering og separate fysiologiske signal. Observasjonsvindauge fire kalenderdagar samanlikna med dei føregåande 24; minimum 14 baseline-dagar, tre nylege dagar, siste måling i dag/i går. Robust median/MAD og konservativt minimumsavvik er provisoriske ingeniørreglar, ikkje validerte kliniske grenser. Ingen automatisk friskmelding, skadeprediksjon eller prosent for vevsrestitusjon. Subjektive symptom har prioritet. Manglande eller utdaterte data vert aldri gjort om til normalverdiar. Ingen automatisk endring av WOD.

Garmin-data vert henta manuelt i dagens pilot og berre halde i minnet til framsida vert avmontert. Lokal treningshistorikk kan bli lesen utan å opne panelet, med eksisterande autentisert eigarfilter og avgrensa datamengde. Ingen vedvarande helselagring, automatisk Garmin-polling eller PT-deling.

## Kjeldegrunnlag og avgrensing
- Garmin Personal API: https://developer.garmin.com/gc-developer-program/personal/personal-api/
- HRV-styrt treningsforsking: https://doi.org/10.1111/sms.13802 (individuell variasjon; ikkje validering av denne modellen).
- Subjektive signal: https://pmc.ncbi.nlm.nih.gov/articles/PMC7534939/ (sjølvrapport er supplerande, samanhengar varierer).
- Ingen modell for sene/brusk/ledd- eller nevromuskulær restitusjon er ferdig; eksponering er ikkje måling av vev.

## Neste
1. Eigaren verifiserer live Garmin status og normaliserte data utan å eksponere nøkkel eller helsedata. Kartlegg Activity API, personleg scope og duplikat mot GG.
2. Full kandidatbuild, browser og sikkerheits-/rolletest; sjekk samtykke før automatisk Garmin-datahenting/persistens. Ingen produksjonsmigrering utan backup, replay og eksplisitt godkjenning.
3. Utvid fysiologiske øvingsprofilar med dokumentert dosering og mekanisk eksponering, deretter historisk tilvenning og individuelle belastningstrendar. Valider både falskt positive/negative scenario og datadekning; ikkje bruk resultata som medisinsk diagnostikk.
4. Integrer planlagt WOD og PT berre med godkjend samtykke, bygg eige kompakt vindauge og test begge brukarmodusane. Full regresjon og eigargodkjend release etter KLARHEIT.
