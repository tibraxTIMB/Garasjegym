# REGENERATION ENGINE — arbeidslogg
2026-12-21 · R01–R04 første del, R05/R07 tidleg pilot.

## Arbeidsmåte
Bruk eksisterande Life & Performance-kandidat (PR #278), aldri legacy main. Målretta lesing og lokale testar før commits. Samle relaterte endringar; ikkje start CI om att utan ny grunn. Full Vite, browser, release og rolletest før eventuell integrering. Ingen publisering eller databaseendring på grunnlag av denne loggen.

## Kontrollert grunnlag
- Aktiv produksjonskode: v2/ på garasjegym-2.0-sturm­kopf. Sjekka produksjons-SHA cb2ed104; eksisterande kandidat a71b5131 var fire commits framfor.
- Garmin Health-funksjon er installert. Offisiell Personal API er for den einskilde eigaren, ikkje ein fleirbrukar-integrasjon. Autorisasjon og normalisert datadekning på dei fem kjernemålingane er verifisert med ein mellombels, skriveverna diagnostikk. Den ordinære eigarstyrte helselesaren har separat aktiveringsflagg som framleis er av. Ingen nøkkelverdi skal lesast ut eller lagrast i repoet.
- Gjenbruk eksisterande anatomicalIntelligence, trainingActivity, recoveryExposure, recoveryDose, recoveryHistory og LifePerformance. Ingen parallelle databasar, ny hovudmeny eller nye abonnementsutgifter.
- Eksisterande 46 relevante testar køyrde lokalt på henta kjeldefiler. 10 nye fusjons-/baseline-testar, tre nye Garmin-parser-/feiltestar, totalt 59/59 lokalt. Live test av parseren er gjennomført; full appbuild, ordinær eigarsesjon og mobilregresjon står att.

## Modell 0.1.0
Brukar dokumentert individuell treningshistorikk, repetert rørslemønstereksponering og separate fysiologiske signal. Observasjonsvindauge fire kalenderdagar samanlikna med dei føregåande 24; minimum 14 baseline-dagar, tre nylege dagar, siste måling i dag/i går. Robust median/MAD og konservativt minimumsavvik er provisoriske ingeniørreglar, ikkje validerte kliniske grenser. Ingen automatisk friskmelding, skadeprediksjon eller prosent for vevsrestitusjon. Subjektive symptom har prioritet. Manglande eller utdaterte data vert aldri gjort om til normalverdiar. Ingen automatisk endring av WOD.

Garmin-data vert henta manuelt i dagens pilot og berre halde i minnet til framsida vert avmontert. Lokal treningshistorikk kan bli lesen utan å opne panelet, med eksisterande autentisert eigarfilter og avgrensa datamengde. Ingen vedvarande helselagring, automatisk Garmin-polling eller PT-deling.

## Kjeldegrunnlag og avgrensing
- Garmin Personal API: https://developer.garmin.com/gc-developer-program/personal/personal-api/
- HRV-styrt treningsforsking: https://doi.org/10.1111/sms.13802 (individuell variasjon; ikkje validering av denne modellen).
- Subjektive signal: https://pmc.ncbi.nlm.nih.gov/articles/PMC7534939/ (sjølvrapport er supplerande, samanhengar varierer).
- Ingen modell for sene/brusk/ledd- eller nevromuskulær restitusjon er ferdig; eksponering er ikkje måling av vev.

## Neste
1. Verifiser eigar/origin og aktiver det eksplisitte helseflagget etter eigarsamtykke; test ordinær autentisert eigarsesjon. Kartlegg Activity API, personleg scope og duplikat mot GG. Live-lesing av aktivitet og fem kjernemålingar er stadfesta utan å lagre helsedata.
2. Full kandidatbuild, browser og sikkerheits-/rolletest; sjekk samtykke før automatisk Garmin-datahenting/persistens. Ingen produksjonsmigrering utan backup, replay og eksplisitt godkjenning.
3. Utvid fysiologiske øvingsprofilar med dokumentert dosering og mekanisk eksponering, deretter historisk tilvenning og individuelle belastningstrendar. Valider både falskt positive/negative scenario og datadekning; ikkje bruk resultata som medisinsk diagnostikk.
4. Integrer planlagt WOD og PT berre med godkjend samtykke, bygg eige kompakt vindauge og test begge brukarmodusane. Full regresjon og eigargodkjend release etter KLARHEIT.

## Garmin adapter – live kontrakt 2026-12-21
Garmin sine noverande payloadar bruker `hrvSummaries`, `data[].heartRate.restingValue`, `data[].stress.avgLevel` og eit eige dagleg steg-endepunkt. Implementert med kompatibel eldre struktur, ingen interpolering og uavhengig feilhandtering. Den oppdaterte lesaren vart verifisert med verkeleg API; diagnostikkfunksjonen vart deretter lukka att (HTTP 410). Ingen persondata, faktisk dekningsgrad per person eller nøkkel er lagra her. Helseflagget er separat og ikkje omgått.

## R03 – individuell øvingshistorikk (modell 0.2.0)
Utvida den eksisterande autentiserte historikklesinga til 28 kalenderdagar i LifePerformance; framleis maksimum 100 økter, same eigarfilter, ingen fleire separate førespurnader eller Garmin-kall. Andre brukarar av lesaren beheld 7/14 dagar. Samanlikn kvar styrke-/power-/blanda øving si siste registrerte dag (i siste sju dagar) med medianen av minst tre forskjellige registrerte øvingsdagar frå dag 8–28. Same gjennomgåtte øvingsalias, aldri samanlikning på tvers av ulike øvingar. Reps og kg × reps har separate einingar; vektvolum krev registrert vekt i alle relevante reps-sett, og når tilgjengeleg får denne målinga prioritet. Ufullstendige eller avkorta registreringar gjev ikkje talfest trend. Ein deskriptiv «høgare registrert volum»-indikator krev minst 30 % over median og over tidlegare maksimum; dette er ei konservativ, provisorisk produktregel, ikkje ei klinisk grense, validert belastningsmodell eller skadeprediksjon. Det kan vere planlagd progresjon. Ingen nytt hovudpanel; høgst tre øvingar i eksisterande «Grunnlag for vurderinga», medan råd framleis prioriterer subjektive symptom og kombinerte Garmin-/eksponeringssignal. Ingen automatisk endring i økt.
Fagleg bakgrunn: https://bjsm.bmj.com/content/50/17/1030.long (kombiner interne og eksterne mål; ingen einsleg validert markør for skade/maladaptasjon); https://pmc.ncbi.nlm.nih.gov/articles/PMC13215239/ (volum åleine skildrar ikkje intensitet eller intern belastning). Ingen av kjeldene validerer GG-regelen.
Verifikasjon: 69/69 relevante lokale testar med syntetiske data, inkludert 10 nye målretta øvings-/historikktestar. Full Vite-build og mobilregresjon ikkje gjennomført i denne avgrensa arbeidskopien. Garmin-aktiveringsflagg ikkje endra.

## R04 – mekanisk rørsleeksponering (modell 0.3.0)
Eksakte rørsleprofilar for ni typar registrert eksponering: arbeid over hovudet, heng, armstøtte, grep/hald/bering, løp/hopp/landing, knebøy/utfall/steg, markløft/hoftebøy, statisk hald, og eksplisitte negative repetisjonar. Ei øving kan vere i fleire kategoriar; ein kategori tel høgst ein gong per kalenderdag. Ingen summering til ein skade-, restitusjons- eller vevsbelastningsscore. Eksisterande muskelprofil og rørslekatalog vert brukte; andre rørsler vert ikkje tolka frå ordfragment. Eigne positive resultat eller stadfesta utføring er naudsynt; lagresultat, plan og hopp over øving er ikkje personleg utføring. Berre dokumentert målt eksponering på minst to dagar kan utløyse frekvensindikator, og talet på registrerte kategoridagar siste sju dagar må vere minst to over historisk median og over maksimum dei tre føregåande sjudagarsperiodane. Historikken må vere ikkje-avkorta, med minst to dagar med individuell registrering i kvar av dei fire vekene og utan identifisert tvitydig/ufullstendig økt. Dette er ei deskriptiv produktregel, ikkje ein fysiologisk terskel; uregistrerte økter og øvingstypar utan profil er ukjende. Manglande øvings- eller Garmin-data vert ikkje rekna som kvile.
Ingen nye førespurnader: nyttar same 28-dagars GG-data. Inntil tre kategoriar i eksisterande «Grunnlag for vurderinga»; samsvarande vedvarande Garmin-endring kan gje eitt samla råd. Sjølvrapporterte symptom har framleis prioritet. Ingen endring i planlagd økt. Ikkje diagnostikk eller individuell restitusjonsberekning. Fagleg bakgrunn: https://bjsm.bmj.com/content/50/17/1043 og https://bjsm.bmj.com/content/50/17/1030.long; kjeldene validerer ikkje GG-profilane eller reglane.
Verifisert 79/79 lokale relevante testar, 10 nye testscenario, ingen verkelege helseverdiar i repo. Full appbuild, mobilregresjon og aktivert eigarsesjon mot Garmin står att. Neste prioriterte tekniske steg: normalisert Garmin-aktivitetsmetadata og sikker duplikatkontroll mellom GG og Garmin (utan å telje same treningsøkt to gonger).
