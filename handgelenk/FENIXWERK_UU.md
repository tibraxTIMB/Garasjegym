# FENIXWERK – UU-spesifikasjon v1.0
Dato: 6. desember 2026. Eining: Garmin fēnix 7 Pro 260 × 260 MIP. Krava gjeld native Monkey C, ikkje nettlesarprototypen. Venu RC2 og Vivoactive 4 beheld sine profilar. Dette er interne produktkrav, ikkje sertifisert universell utforming eller dokumentert WCAG-samsvar.

## 1. Fontnivå og hierarki
Mål i logiske pikslar/native fontboks, ikkje punktstorleik: primær tid/reps ≥ 48 px når formatet og plass tillèt det, sekundær nøkkelverdi ≥ 28 px, øvingsnamn og handling ≥ 28 px der teksten passar, støtteinformasjon ≥ 19 px. Native talfontar prioriterast. Mål faktisk breidd og høgd med getTextWidthInPixels/getFontHeight. Ingen avkorting av tal, einingar, faresignal eller handlingsord. Lange øvingsnamn kan ha godkjend kortnamn, fulltekst på øvingsside. Delt skjerm dersom teksten ikkje får plass; ikkje krymp ukritisk. Ingen tynn pynteskrift; bruk korte ord og konsekvent norsk. Store bokstavar for korte modus- og knappemerke, ikkje lange setningar. Eksisterande rep-instrument har enno tett vertikal layout; 48 px er eit akseptansemål, ikkje dokumentert faktisk fontstorleik.

## 2. Menyar og val
Hovudside: dagens WOD som primær, økter/logg sekundær. Maks 3 synlege val i vanlege menyar; unntak for korte oversikter med 4 val. Native meny med radhøgd 66 px. Fullbreidd fokusflate, tydeleg form, ikkje berre farge; inaktive val lesbare på svart. Standardfokus alltid trygg handling: fortset/tilbake/lagre. Forkast krev eksplisitt stadfesting. Ingen skjulte handlingar på tomrom. Store handlingsflater som samsvarar med hit-test. Mål 40 px høgd eller meir for touch der geometrien tillèt det; eksisterande pause 38 px og enkelte små sekundærflater er dokumenterte avvik.

## 3. Farge og illustrasjon
Svart #000000, kvit #FFFFFF, sekundær #DDDDDD, oransje #FFAA00, kvile blå #00AAFF, fare raud #FF5555. Internt mål ≥ 7:1 for viktig tekst mot bakgrunn, ≥ 4.5:1 for sekundær tekst, ≥ 3:1 for kontrollkontur. Kontrast må sjekkast på faktisk MIP, i sol og mørke. Tekst og symbol/fokusform skal vere lesbare i gråtonar. Berre enkle vektorsymbol: telefon med av/på-tekst, klokke, kvile/pause, stadfesting, fare. 2–3 px strek, ingen dekorative detaljar i live-timer. Øvingsillustrasjon høyrer til før økta eller eiga detaljside; ikkje press inn i rep-/timerinstrumentet. Piktogram skal aldri erstatte viktige ord.

## 4. Knappar og touch
START/STOP: start, pause, fortset og vel markert handling. BACK/LAP: sett/runde/neste øving under aktivitet, tilbake/avbryt i meny. UP/DOWN: datasider under aktivitet, navigasjon/verdi i editor. UP/MENU langtrykk: Garmin-kontekst der firmware leverer MENU. LIGHT/kontrollmeny og systemlås eig Garmin. Ingen nye knappesnarvegar som konkurrerer med Garmin. BERRE KNAPP sperrar live touch, pause/resultat tilgjengelege. Ingen sveip skal registrere sett eller runde. Alle sentrale handlingar skal kunne utførast utan touch. Fysisk verifisering av systemlås, long-press og event-mapping er obligatorisk.

## 5. Skjermkrav (alle 33 renderstatar)
| Skjerm | Krav ved raskt blikk | Primærhandling |
|---|---|---|
| 22 Heim | Dagens WOD, mobilstatus, to tydelege val | Opne dagens |
| 0–1 Hurtigtimer | Modus, stor parameter, inga skjult handling | START |
| 12–13 Bibliotek/førebuing | Namn, format, dose; full WOD på eiga side | Vel / start |
| 2 Live | Kva no, primær tid/reps, fase, neste handling; tidsformat prioriterer tid | LAP / START |
| 3 Rundar/sett | Siste registrering og teljar, ikkje lange tabellar | Til timer |
| 11 Puls | Stor puls, sone med tekst, manglande signal tydeleg | Til timer |
| 16 Øvingsoversikt | Fullt øvingsnamn og dose | Til timer |
| 26–27 Framdrift/plan | Del/runde no, kva kjem etterpå | Til timer |
| 14 Overgang | Neste del, nedteljing berre når relevant | Start neste |
| 7,17,21,32 Editor | Reps/vekt skilde, fokus synleg, ingen ukjend vekt som null | Stadfest / avbryt |
| 15 AMRAP-resultat | Rundar og ekstra reps, separate felt | Stadfest |
| 19 Pause | Fortset, avslutt del, avslutt økt; trygg standard | Fortset |
| 4,18 Avslutning | Konsekvens, to tydelege val | Stadfest / tilbake |
| 20,29–31 Resultat | Lagra/ikkje lagra, resultat, retting | Lagre |
| 23 Forkast | Eksplisitt fare og trygg standard | Avbryt |
| 5 Kvittering | Lokal/Garmin/GG-status skild | Heim / prøv igjen |
| 6,24,28 Innstillingar | Korte namn/verdiar, status, ingen tvitydig knapp | Vel |
| 8–10,25 Historikk | Dato, økt, resultat, synkstatus | Opne |
| Kommando-overlay | Maks tre synlege, trygt førsteval | Vel / tilbake |

## Kvalitetsport
Automatisk: kompilering på alle tre profilar; syntetisk fontmåling av tekst og rund geometri; ingen tapte val/handlingar; regressjonstest for menyfokus. Fysisk: Fenix i sol/mørke, høg puls, bruk utan touch, hanskar/sveitt, korrigering, fullført/uavslutta økt; minst tre brukarprofilar inkludert person med redusert syn når mogleg. Mål: forstå aktiv øving, dose og handling på om lag eitt sekund (må testast med menneske); ingen utilsikta logg eller forkasting; alle kritiske ord lesbare. Test med korrektive briller etter brukarens behov; ikkje påstå simulering av synsnedsetjing som faktisk brukartest. Registrer faktiske fontar, kontrast i lys, batteribruk og feil. Ingen UU-godkjenning utan fysisk kontroll.

## Første kodeendringar
Fenix får lysare sekundærtekst, større native menyfont for korte namn utan undertekst, synleg fullflate på heimval og pauseval, og eigen kontrastmarkør (pil) på aktiv pauserad. Nye kjeldebaserte testar. Illustrasjonar, ytterlegare layoutløft på live/innstillingar og fysisk verifisering står att. F02–F08 CI 47667162422 godkjend før denne endringa.

## WOD-oversikt 1.0 (Fenix + Venu)
Skjerm 13 startar på oversikt over valde WOD, med verkeleg øktnamn og opp til tre øktdelar per side, utan å dikte dose eller tidsbruk. UP/DOWN på Fenix, sveip opp/ned på Venu; vidare bla viser kvar øving og doseringsside. Alle delar er tilgjengelege, også >3. START og same synlege touchknapp startar frå alle sidene, alltid frå første del. BACK/fysisk retur eller høgresveip går ut av førebuinga. Vivoactive 4 beheld tidlegare presentasjon. Delillustrasjonar/øvingsteikningar er ikkje implementerte i dette steget; tekst og dose har prioritet. UU-testfeil frå manglande profil og fontmetode i JS-harness er retta. Kjeldebasert test for oversiktsrender, alle dose-sider og touchstart. Ny CI og fysisk fontkontroll står att.
