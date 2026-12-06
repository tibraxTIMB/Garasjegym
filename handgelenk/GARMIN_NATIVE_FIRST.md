# HANDGELENK — Garmin Native First (obligatorisk utviklingsstandard)

Gjeld alle klokkemodellar og alle framtidige endringar i menyar, trening, touch og knappar. Venu 3S er touch-first; Fenix og Vivoactive har eigne modellprofilar. Kontroller alltid mot den aktuelle modellen, ikkje berre mot denne teksten.

## Primærreferansar, Venu 3S
- [Garmin: styrketrening](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-US/GUID-49D892BF-429E-454D-B0C6-D4AE07E9D4A0.html)
- [Garmin: touch](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-US/GUID-76DE4728-5749-4F73-A611-B77A796EFE5E.html)
- [Garmin: knappar](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-GB/GUID-10835D5E-CDD4-42B7-9592-632C063C41F8.html)

## Krav
- Ein berøring vel det synlege elementet; ingen skjulte treffflater eller dobbelttrykk for vanlege val.
- Vertikale sveip blar i lister og treningsdata. Høgresveip skal gå tilbake utan å registrere sett, rundar eller endre verdiar. Live-sider kan returnere til timer som ein eksplisitt avgrensa tilpassing til Connect IQ.
- Fysisk action-knapp startar/stoppar aktivitet; tilbake/lap markerer sett eller neste steg under aktivitet. I menyar er tilbake navigasjon, ikkje registrering. Ingen forseinka val på Venu.
- Styrke: sett, kvile, valfri justering av reps og vekt, neste sett, avslutning og eksplisitt lagring. Ikkje krev administrasjon under aktivt arbeid.
- Bruk native menyar der dei er kompatible med kontinuerleg timer. Touch og knappar skal ikkje dobbelregistrere; utilsikta berøring skal ikkje føre til forkasting.
- Avvik skal dokumenterast med treningsbehov eller Connect IQ-avgrensing. Ingen avvik vert automatisk godkjende.

## Kvalitetsport før utgjeving
1. Kryssreferer endringa mot offisiell Garmin-rettleiing og fysisk original styrkeapp for modellen. Logg avvik.
2. Test treffflater, enkelttrykk, sveip, tilbake, langtrykk, knapp og touch om kvarandre. Test òg at navigasjon aldri registrerer arbeid.
3. Test styrke og alle støtta WOD-format frå start via pause/kvile til lagring, forkasting og synkronisering. Test høg puls/sveitte fingrar på fysisk klokke.
4. Kjør automatiske regresjonstestar og bygg kvar målmodell separat. Simulator/kjeldekodetest er ikkje fysisk godkjenning.
5. Marker kvar port som bestått/ikkje bestått/ikkje verifisert. Ikkje kall utgåva saumlaus før fysisk test er bestått.

## Første revisjon
Venu: fjerna det særskilde START-dobbelttrykket og forseinka val i pause/resultat. Andre modellprofilar er uendra. Attståande avvik å undersøkje: horisontale sveip i verdi-editorar, fysisk knappelogikk i alle skjermtilstandar, styrke/kvile-flyt og eksakt visuell samsvar med Garmin. Fysisk test og byggstatus må dokumenterast separat.

## Andre revisjon — Venu-editorar
- Vertikalt sveip flyttar fokus i sett-, resultat- og etterregistreringseditorar. Horisontalt sveip endrar ikkje reps, vekt eller resultat. Høgresveip brukar eksisterande tilbake/avbryt-flyt; ved resultatregistrering kan dette vise den eksisterande avslutningsdialogen. Venstresveip er utan handling. Eksplisitte pluss/minus-kontrollar er framleis tilgjengelege. Andre modellar er uendra.
- Kjeldekodetest dekkjer alle seks editor-skjermar, fokus, retningsendring, ingen utilsikta registrering, og uendra eldre profil.
- Garmin original brukar vertikale sveip mellom aktivitetsdata, høgresveip til urskive/glances og venstresveip tilbake til aktivitet. HANDGELENK si høgresveip-retur til timer på live-sider er framleis eit dokumentert avvik; fysisk styrke/kvile-flyt er framleis ikkje verifisert.

## Tredje revisjon — målt styrke
Venu si målt-styrkevising (éin planlagd øving med sett) skil no mellom klar, arbeid, kvile og alle sett logga. Under arbeid viser hovudtimer målt sett-tid; under kvile tid sidan siste stadfesta sett. Før første sett viser han null. Når alle sett er logga, viser han samla aktivitetstid. Kvile er ikkje pause av aktivitetsopptaket. Dette er ein visingsendring, utan endring av FIT-, rundetid-, dose- eller lagringslogikk. Kviletid byrjar ved stadfesting, ikkje ved ein eventuell tidlegare avslutning før doseeditoren. Fleirøvingstyrke, hurtigstyrke og tidstyrte WOD-format er uendra. Neste steg: valfri redigering av sist logga sett i kvilefasen med trygg synkronisering og separate testar. Fysisk Garmin-samanlikning står att.

## Fjerde revisjon — retting i kvile
For Venu, éin førehandsdefinert styrkeøving, kan utøvaren opna «Endre siste sett» frå treningsmenyen (langtrykk på dosering). Reps og vekt vert endra i eit eige utkast; eksplisitt lagring endrar siste rad utan ny LAP. Høgresveip avbryt. Ved lokal lagringsfeil vert rada tilbakestilt og rettinga ikkje stadfesta. FIT sine rå rundefelt kan ikkje skrivast om; eksisterande korrigeringsmerking og korrigert sluttsamandrag vert nytta. GG-resultat brukar den korrigerte rada. Fysisk test og Garmin Connect-samanlikning står att.

## Femte revisjon — ergonomi og treffflater
Venu-resultatvising nyttar separate 34/34/30 logiske einingar (51/51/45 skjermpikslar på 390px) med synlege mellomrom og ei smalare, separat forkastingsrad. Teikning og trefftest nyttar same rektangel. Rettedialogen får synleg Avbryt-knapp og felles geometri for lagring/avbryting; høgresveip står ved lag. Avbryt-knappen er mindre (33 skjermpikslar høg) på grunn av rund skjerm, med sveip som alternativ. Andre klokkers resultatlayout er bevart. Kjeldekodetestar sjekkar kvar logisk piksel, avstand og rundskjermgeometri; fysisk sveittetest står att.

## Sjette revisjon — visuell konsistens
Kryssreferanse: Garmin Venu 3 series Owner's Manual, Touchscreen Tips, Overview, Recording a Strength Training Activity og Starting an Activity. Brukarhandlingane skal vera separate, synlege og føreseielege. Manualen dokumenterer ikkje eksakte pikselmål eller fargar; HANDGELENK beheld si eiga oransje identitet. Venu nyttar no synlege heile treffrektangel også på start/fortset/tilbake, pauseval, sekundær heimeflis og rettingsdialog. Fokus har fylt flate; andre val har kontur. Farehandlingar er raude. Overflødig trykk/sveip-instruks i pausemenyen er fjerna. Eldre modellprofilar er uendra. Steg 5 sitt første CI-løp feila på ei forelda regex-forventning til resultatmenyen; testen er oppdatert til felles geometri, med eksisterande pikseltest bevart. Nytt CI-resultat og fysisk samanlikning er ikkje verifiserte ved denne commit-en.

## Sjuande revisjon — samansett WOD-flyt
Kryssreferanse: Garmin Venu 3-serien, «Starte en aktivitet» og «Registrere en styrketreningsaktivitet». Aktivitet og steg er separate, avslutta aktivitet skal få eksplisitt lagring. Felles klokkelogikk: dersom førebuinga til ein seinare WOD-del er avbroten, opnar tilbake ei avslutningsstadfesting med høve til å behalda all tidlegare stadfesta aktivitet. Brukaren kan returnera og starta delen eller avslutta som ufullført. Første del utan aktivitet går framleis tilbake til førehandsvisinga. Gjenteken ferdigmelding kan ikkje skriva ny del eller nullstilla AMRAP-skår til kontroll. Regresjonstestar dekkjer desse tilstandane. Gjeld alle modellane, sidan det er felles WOD-logikk. Full fysisk formatmatrise og synkronisering er ikkje godkjende av denne endringa.

## Åttande revisjon — kvalitetsport
Dato 2026-12-06. CI for steg 6 var godkjent (run 47652099436). Steg 7 sitt første løp (47653721903) hadde 105 beståtte og 1 feila test; kompilering vart ikkje starta. Den nye testen mangla planMenuFrom, partialFinish og finishReason i testobjektet. Desse felta finst i den verkelege HandgelenkView og er no representerte i testen. Matrise for alle sju interne timermodusar, siste/mellomliggjande del og relevante avslutningsstatusar er lagt til; AMRAP krev eksplisitt skårstadfesting. Dette er kjeldekodetestar, ikkje fullstendig fysisk format- eller synktest.
Garmin-referansar: [styrke](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/NB-NO/GUID-49D892BF-429E-454D-B0C6-D4AE07E9D4A0.html), [aktivitet](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-US/GUID-90B3EF66-C7DC-4BB5-A1A3-C07E1E9E7A57.html), [touch](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-US/GUID-76DE4728-5749-4F73-A611-B77A796EFE5E.html). Dokumentert avvik: ingen Garmin-nativ automatisk repteljing i GG; målt sett har eksplisitt start. FIT-rundene er rådata ved retting.
Før fysisk godkjenning: test på Venu 3S og Fenix 7 Pro med reelle økter, både knapp og touch, våte fingrar, AMOLED-lesbarheit, overgangar, avbrot, pause/fortset, lagring/forkasting og resultat i GG/Garmin Connect. Ingen påstand om fysisk godkjenning. Testsignert ZIP er berre testinstallasjon; permanent signert oppdatering krev verifisert nøkkel og eigen utgjevingsport. Ingen produksjonsdeploy her.

## RC1 — permanent signeringskontroll utan distribusjon
CI 47654638495: 107 navigasjons-/timer-/integrasjonstestar og 1 signeringskontrakttest bestått, tre kompileringar og kontrollsummar godkjende. Kjelde a7a95e2c7ac7221431290c49042a5ab34439c106. Testsigned artefakt 15989324845.
Repositoriet er offentleg. Ny signeringskontroll brukar berre eksisterande GitHub-secret og fastsett offentleg fingeravtrykk. Kontroll av identitet før SDK-installasjon; bygg med stabil nøkkel berre dersom kontrollen passerer. Ingen generering av erstatningsnøkkel, ingen distribusjon, ingen opplasting av permanent signerte filer, ingen endring i produksjon eller app-ID. Mellombels nøkkel og bygg vert fjerna. Fysisk akseptanse og privat distribusjon står att. 

## RC2 — repetisjonar og øvingsflyt
Brukartest i chat avdekte unødvendig pausemeny etter siste styrkesett og manglande aktiv øving i For Time. Venu får eksplisitt «Fullfør» etter siste planlagde styrkesett, og repetisjonsinstrument i styrke og For Time med eksplisitte rep-baserte rundar (inkludert rundespesifikke reps). Neste øving går fram med LAP/trykk; berre siste øving i runda registrerer LAP og rundeskår. Ingen automatisk repteljing. Tidsstyrte og blanda doseringar held eksisterande timerflyt; andre klokkeprofilar er uendra. Testar for korrekt rundeskår, typografi og direkte avslutning er lagt til. Fysisk Garmin-skjerm, native skrifttype og full format-/synkmatrise må framleis verifiserast.

## RC2 — touchlås og respons
App-lokal Venu-touchlås (ikkje Garmin-systemlås). Under aktiv timer: langtrykk på overskrifta, vel «Lås touch». Låst skjerm viser LÅST og fysiske kontrollar; alle touch-, sveipe- og hold-hendingar blir avviste før navigasjon. LAP fungerer framleis; START pausar og låser opp. MENU-hending kan låsa opp utan pause dersom Garmin leverer henne. Låsen slepper på redigerings-, overgangs- og resultatskjerm slik at lagring ikkje blir blokkert. Valet «Automatisk lås» under Touch-innstillingar blir lagra lokalt og aktiverer låsen ved start av kvar øktdel. Standard er Touch aktiv. Venu-gestsperre 220 ms (tidlegare 300 ms); andre profilar uendra. Fysisk sensorfølsamheit og Garmin-systemlås ikkje endra. Ny kjeldekodetest for låst delegate og synleg status. Tidlegare RC2-testfeil var MC-dictionary-syntaks i JS-testharnessen, no omsett i test. Fysisk touch og sveitt-finger-test står att.

## RC2 — Garmin-native skjermlås erstattar app-lokal lås
Brukarkrav 2026-12-06: Brako kjenner Garmin og skal ikkje læra ei ny knappelogikk. Referansar: [Venu 3S knappane](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-US/GUID-10835D5E-CDD4-42B7-9592-632C063C41F8.html), [touch og lås](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-US/GUID-76DE4728-5749-4F73-A611-B77A796EFE5E.html), [kontrollmeny](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-US/GUID-6CA02868-A131-4F6E-BEED-D89FC04DE048.html), [systeminnstillingar](https://www8.garmin.com/manuals/webhelp/GUID-9CC4A873-E034-4A06-B2E0-636DCFE760EE/EN-GB/GUID-CE4F91AB-1F4F-4AE3-8937-CBB98C4C6442.html).
Den førre app-lokale låsen er teken ut, inkludert duplisert automatisk lås, menyval og visuell status. Garmin eig systemlåsen; ingen etterlikning av lang START, opplåsing ved pause eller endring av systeminnstillingar. Vanlege CIQ ENTER/START, ESC/LAP, MENU blir handterte som før. Venu har framleis 220 ms gestsperre og uendra rep-first-logikk. Førre CI 47663725285 feila på regex for tap/hold-geometri etter den lokale låsen; denne endringa gjeninnfører den opphavlege delegaten og beheld retting av MC-dictionary i navigasjonstesten.
Fysisk akseptanse: (1) start reell testøkt, (2) hald START i 2 s, vel Garmin sin lås, (3) kontroller at berøring ikkje loggar sett, (4) hald ein knapp for opplåsing utan utilsikta LAP/pause, (5) kontroller tid og sett før/etter kontrollmeny, (6) gjenta med Garmin auto-lock, (7) verifiser sveip og berøring i vanleg trening. Firmware eig åtferda; faktisk støtte inne i tredjepartsapp, skjermlås, tidsavbrot og opplåsing er ikkje stadfesta utan fysisk test.

## Venu baseline preserved
CI 47664111205 passed for Venu RC2 commit a742cc29275a5f0a6a2472df766e2e32a49ec540. Fenix development tracked separately in FENIXWERK.md. Venu behaviour retained; new shared capabilities explicitly target selected profiles.

## WOD-oversikt 1.0 (Fenix + Venu)
Skjerm 13 startar på oversikt over valde WOD, med verkeleg øktnamn og opp til tre øktdelar per side, utan å dikte dose eller tidsbruk. UP/DOWN på Fenix, sveip opp/ned på Venu; vidare bla viser kvar øving og doseringsside. Alle delar er tilgjengelege, også >3. START og same synlege touchknapp startar frå alle sidene, alltid frå første del. BACK/fysisk retur eller høgresveip går ut av førebuinga. Vivoactive 4 beheld tidlegare presentasjon. Delillustrasjonar/øvingsteikningar er ikkje implementerte i dette steget; tekst og dose har prioritet. UU-testfeil frå manglande profil og fontmetode i JS-harness er retta. Kjeldebasert test for oversiktsrender, alle dose-sider og touchstart. Ny CI og fysisk fontkontroll står att.
