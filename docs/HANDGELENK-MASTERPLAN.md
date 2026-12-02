# HANDGELENK MASTERPLAN 1.0
## Design, funksjonstilgang og tilkoplingar
Vedteken arbeidsretning 2026-12-02. Utgangspunkt: H32, commit b8fe1c0d77f2b26c00ce832f3dd6372c37ca734d. Fenix 7 Pro hovudplattform; vivoactive 4 sekundær. Privat, nullbudsjett, individuell trening. Partnar/lag og ergometerhub utsette. Ingen simulatorarbeid eller konstruerte skjermbilete. Design byggjast i faktisk Monkey C-kode. Ordinære einings-/integrasjonstestar og kompilering tillatne; ingen testtal er bevis på fysisk brukaroppleving. Fysisk godkjenning ved installert app. GG-produksjon vernast; publisering og migrering krev eiga godkjenning.

## Produktløfte
Vel økt → sjå dosering → start → tren → lagre/forkast. Ein gong oppsett, deretter ingen aktiv bruk av mobil eller manuell FIT-import under normal trening. Garmin sin ordinære synkroniseringsveg kan framleis krevja telefon/nett i bakgrunnen. Offline er normaltilstand, ikkje feil. Brukar skal aldri gjetta kva som er lagra, sendt eller berre planlagt.

## Baseline og avgrensing
H32 har lokal timer, individuelt planverk, journal, native aktivitetsopptak, knapp/touch-ruter, glance og transportkjerne. Kompilert for begge modellar; ikkje fysisk godkjend. GG-endepunkt, varig produksjonsidentitet, medlemsavgrensa adapter, automatisk tokenfornying og ende-til-ende-resultat er ikkje verifiserte. Lokal PR er avgrensa, native Garmin styrkesett/muskelkart ikkje lova. Komplekse WOD-ar kan framleis vera avviste. Ein SQLite-referansestore er ikkje ei produksjonsteneste. Glance skal vera lesande, lett og utan nettverk/sensorar.

## Designsystem (FORMWERK)
Eitt designlag for alle 24 eksisterande skjermtilstandar, heller enn fleire særskilde skjermmotorar. Sentraliser palett, typografi, geometriske felt, komponentar, tekstressursar, semantisk fokus og trykksoner. Fenix MIP: svart bakgrunn, kvit hovudtekst, sekundær lys grå, oransje aktivt val, blå kvile, grøn stadfesta, raud feil/forkast; aldri berre farge. Design for 260x260 med faktisk fontmåling og trygg sirkelgeometri, sjekk òg vivoactive 4-profil. Tal med stabil breidd og største lesbare skrift; ikkje krymp viktige tal til mikrofont. Vis éi hovudhandling, færre rammer, tydeleg radfokus, naturleg nynorsk, ikkje all-caps som standard. Intervallringar er sekundære; tilstand i tekst. Kompakte einingar (42,5 kg, 02:15); aldri ukjend = 0. Unngå å framstilla plan som utført. Feilmelding skal seia kva brukaren kan gjera. Dekorative animasjonar skal ikkje konkurrera med timer eller tappast batteri. Delte hitboxes mellom render og input, minimumsmål tilpassa sirkel og hanskar/sveitte. Touch av i Garmin-systemet skal ikkje blokkera Fenix-funksjonar. Berre bruk støtta Garmin-fonter; ingen eigen simulatorfontjakt.

## Funksjonstilgang (HANDWERK)
Fenix: START vel/stadfest/start/pause/fortset; UP/DOWN bla eller endra fokusert verdi; BACK går tilbake/avbryt redigering, LAP i aktiv økt registrerer berre uttrykkeleg vist måling; paused BACK opnar handlingar; MENU valfri snarveg, aldri nødvendig; LIGHT systemstyrt. Kvar skjerm har dokumentert inn/ut-rute for knapp og touch. Slett/forkast er eige steg med avbryt som standard. Ingen gest skal i seg sjølv registrera, lagra eller forkasta. Touch-knappar er likeverdige med fysisk handling; sveip blar eller går tilbake utan dataendring; hald er valfri hurtigjustering. Knappar skal vera nok på Fenix, ikkje lov femknappsparitet på toknapps Vivoactive. Aktiv touch kan veljast, og innstillinga skal vera tydeleg. Delte handling-ID-ar og tilgjengelegheit, ikkje duplisert forretningslogikk.

| Flate | START | UP/DOWN | BACK/LAP | Touch |
|---|---|---|---|---|
| Heim | Vel prioritert økt/val | Flytt fokus | Ut | Trykk same val |
| Bibliotek | Vel / oppdater | Bla | Heim | Trykk / sveip |
| Øktoversikt | Start | Bla alle delar/dosar | Bibliotek | Start / bla / tilbake |
| Hurtigtimer | Vel format / neste felt | Format eller verdi | Førre felt | Vel / +/- |
| Klar | Start nedteljing | Dataskjerm | Til oversikt | Start / tilbake |
| Nedteljing | Avbryt | Ingen dataendring | Avbryt | Avbryt |
| Aktiv økt | Pause | Bla data | Stadfest sett/runde | Pause / sett / sveip |
| Rediger sett | Neste felt, til slutt stadfest | Endra verdi | Avbryt | Felt / +/- / stadfest |
| Pause | Fortset eller vel handling | Bla handlingar | Val/timer utan endra data | Vel / tilbake |
| Mellom delar | Neste, berre ved tillaten overgang | Sjå neste del | Trygt avsluttingsval | Neste / avslutt |
| Samandrag | Lagre eller vel forkast | Vel handling | Trygg avbrytingsrute | Lagre / forkast |
| Forkast | Stadfest valt handling | Vel avbryt/forkast | Avbryt | Stadfest / tilbake |
| Historikk | Opna detalj / vel handling | Bla | Heim / liste | Trykk / sveip |
| Innstilling | Endra valt innstilling | Bla | Heim | Trykk |
| Glance | Opna app | Garmin-system | Garmin-system | Systemstøtta val |

## Funksjonell arkitektur
- HOME: dagens WOD, tildelt økt, komande, hurtigstart, historikk, innstilling. Forelda cache eksplisitt merkt; ingen framstilling som live utan nettstadfesting. Ingen persondata i glance utover nødvendig lokalt samandrag.
- LIBRARIUM: prioriterte og søkbare/sideinndelte planar, tilgjengelegheitsgrunn og oppdatering, ikkje stille avkapping ved fire plan.
- PLANWERK: full øktoversikt med alle delar, RX/Scaled/Foundation og korrekt dosevariant, oppvarming, pausar, tid og arbeid. Komplekse løft, supersett, Chipper, E2MOM, 75 sekund, side og høgd via eksplisitt schema; ikkje flata ut uavklart dose. Unsupported → klar beskjed i staden for feilaktig gjennomføring.
- UHRWERK: tid/tilstand uavhengig av visning, planlagt/aktiv/neste; pause mellom delar og brukarstyrt byte. Time cap og fullført er ulike. Ingen auto-lagring ved time cap. Ikkje stadfest arbeid ut frå timer åleine.
- EISENLOG: eitt LAP når planlagt sett er eintydig, elles raskt avvik; reps, kg, tid, høgd, faktisk kompleksstatus. Angre lokal/GG-observasjon, men uendra native lap merka. Berre faktiske målte resultat. Ingen påstått livstids-PR frå 12 lokale loggar.
- PULSWERK: aktuell puls og snitt/maks når tilgjengeleg, inga falsk 0; native sensorstatus, soner og kviledata etter dokumentert evidens, ikkje påstå identifisert pulsbelte utan kjelde. Avgrensa oppdateringsfrekvens.
- ACTA: samla tid, delar, resultat og tydeleg stadfesting. Lagring krev brukarsamtykke; avbrot kan lagrast eksplisitt som ufullført eller forkastast. Forkast før lagring: varig intensjon, native discard, fjern kladd, ingen GG-jobb. Feil må vera synleg og kunne prøvast på nytt. Lagre resultat før transport; handsam krasj, minnegrense og strømtap. Ikkje slett usynkroniserte resultat for å frigjera plass.
- GLANCE: dagens eller neste lagra WOD, siste økt og ventande loggar. Ikkje eit andre treningssystem. Native tidsavgrensing ved opning må godkjennast fysisk.

## Tilkoplingar (BRÜCKE LIVE / DOPPELAKTE)
GarasjeGym = master for WOD, dose, brukar, tildeling og resultathistorikk. Klokka = treningsinstrument og eigen målelogg. Garmin Connect = native aktivitets- og pulshistorikk. To sjølvstendige kvitteringar, ikkje to identiske datasett.
1. Oppsett frå GG: godkjend innlogga medlem opprettar einingspar, kortliva eingongskode knytt til medlem, atomisk bruk og tilbakekalling. Ingen passord/service-role/developer key i app eller offentleg repo. Bruk berre HTTPS, avgrensa token, servervalidering, trygg fornying og avlogging. Bruk normal Garmin-kommunikasjonsveg; krev ikkje bakgrunnsnett som API ikkje støttar.
2. Isolert GG-test: varig transaksjonell store, faktisk brukaravgrensa adapter, verifiser RLS/autorisasjon og eksakte PT-linkar. Ikkje stol på memberId frå klokke. Verifiser at komande dato, tid, WOD-revisjon, variant og tildelings-ID held seg. Paginering innan målt minnebudsjett. Oppdater medan app er open; utdatert offline cache merka. Ingen bakgrunnssynk-lovnad utan faktisk API-støtte.
3. Resultat: stabil attempt-ID, idempotent save-token, serverkvittering med logg-ID, automatisk retry med avgrensa backoff ved nettutfall, ingen dobbel logg. Ufullført økt fullfører ikkje tildeling. Retry ved neste opning dersom lukka app ikkje kan sende.
4. Garmin Connect: nøyaktig éi native ActivityRecording per stadfesta økt, korrekt sport, faktisk puls og tid. Garmin si ordinære synkronisering, ingen manuell FIT-import i normal flyt. FIT lagra på klokke ≠ Garmin Connect synka; ikkje visa sistnemnde som stadfesta utan evidens. Developer fields kan innehalda eksplisitte settdetaljar, ikkje lov native styrketabell/muskelkart. Garmin-øvingsmapping må vera godkjend, ukjende alias skal ikkje gjettast.
5. Koplingsstatus: Ikkje kopla / koplar / sist oppdatert / offline cache / GG ventar N / GG kvittert / lokal lagringsfeil / Garmin-aktivitet lagra / Garmin-synk ukjend. Innstilling for koplingsstatus, oppdatering, trygg fråkopling og re-pair; ingen tap av pending data ved utløpt token eller oppdatering.
6. Stabil distribusjon: same app-ID og trygg vedvarande signeringsnøkkel; aldri laste opp nøkkel i offentlege artefakt. Test oppgradering utan tap av cache/journal/preferansar. Dersom sikker gratis hosting eller Garmin-krav blokkerer, stopp og dokumenter.

## Byggerekkjefølgje — M01–M12
| Pakke | Leveranse | Godkjenningsport |
|---|---|---|
| M01 KODEAUDIT | Kartlegg alle skjermar, handlingar, inputruter, feil og lagringsgrenser. Prioriter fare for datatap. | Kvar skjerm har handlingar, inn/ut-rute, eigar og test. |
| M02 FORMWERK | Delte designkomponentar, font og palett, trygg sirkelgeometri, lesbar tekst og trykksoner. | Ingen skjermspesifikk blindvei, felles designkontrakt. |
| M03 HANDWERK | Felles handlingar, valfokus, normalisert BACK/LAP, tydeleg talredigering, touchparitet. | Alle Fenix-funksjonar nåbare utan MENU/touch; touch-alternativ. |
| M04 KAMPFMODUS | Klar/aktiv/kvile/pause/datafelt; aktiv/neste øving og settprogresjon, kapasitetsgrense. | Ein LAP når dose er eintydig, inga auto-stadfesting. |
| M05 PLANWERK | Alle delar, kompleks, supersett, tidsformat, belastningsvariant, høgd/side; eksplisitt avvising ved manglande data. | Ingen stille tap eller feil oversett øving/dose. |
| M06 ACTA | Resultatgjennomgang, korriger, lagre ufullført, forkast, gjenopprett, trygg journal og oppdatering. | Ingen tap/dobbeltsending; forkasta økt vert ikkje ny logg. |
| M07 BRÜCKE AUTH | Isolert testkopling, serverstore, medlemsscope, paring, revoke, fornying og status. | Faktisk autorisert medlem, krysstilgang avvist, ingen hemmelegheiter i repo. |
| M08 LIBRARIUM LIVE | Dagens, tildelte, komande og bibliotek; daterte økter, cache og sideinndeling. | Rette planar per medlem/dato, offline framleis brukbar. |
| M09 DOPPELAKTE | Faktisk GG-resultat, PT-linkar, idempotens/retry, native FIT og Garmin-status. | Reelt lagra GG-logg og fysisk Garmin-aktivitet, ingen dobbel. |
| M10 GLANCE + ENERGI | Widget, koplingsstatus, låg ressursbruk og feiltoleranse. | På fysisk Fenix: lesbar glance, appopning, ressursar. |
| M11 DISTRIBUSJON | Stabil signering, oppgradering, privat installering for begge modellar. | Ny versjon utan tap; gamle usynkroniserte resultat framleis kan sendast. |
| M12 1.0 PORT | Ordinære kodetestar, kompilering, fysisk akseptanse og eksplisitt godkjenning. | Alle obligatoriske kriterium nedanfor, inga falsk live-status. |

M01–M06 fyrst for UX/data; M07–M09 deretter for faktiske koplingar. Ingen nye tillegg før kjernen er godkjend. Kvar pakke: les faktisk kjelde, avgrens diff, implementer, ordinær regresjonstest, bygg begge, rapporter reelle resultat/feil, commit. Ved blokkering: dokumenter og jobb berre vidare med uavhengige pakkar. Ikkje gjenta simulatorkøyringar. Ingen kontinuerleg bakgrunnsarbeid.

## 1.0 obligatorisk godkjenning (ikkje oppfylt i H32)
- Fenix fysisk: start frå urskive og aktivitetsmeny, all funksjonstilgang med knappane, alle normale handlingar med touch når aktivt. Vivoactive 4: verifisert toknapp/touch.
- Fysisk skjermkontroll: alle flater, lange namn, store tal, mørke/lys, ingen avkapping av kritiske felt, tydelege focus og feil.
- Minst ei reell lokal økt, ei samansett tildelt GG-økt, ein tidsstyrt økt, eit eksplisitt avbrot/forkasting og ein offline-til-online retry. Test kassert økt i begge system, aldri berre UI-tekst.
- Faktisk lagring av målte data i rett GG-medlemslogg, ingen dobbel etter retry, korrekt PT-status. Faktisk aktivitet i Garmin Connect etter Garmin-sync. Native felt dokumenterte, avgrensingar tydelege.
- Strømtap/avbrot og oppgradering utan tap av pending resultata. Minne- og batterivurdering på ekte eining, ikkje uverifiserte tal.
- Stabil signering og privat distribusjon; inga prodendring utan uttrykkeleg publiseringsgodkjenning.
