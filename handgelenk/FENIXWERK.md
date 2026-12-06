# FENIXWERK – Garmin Native First

## Referanse og avgrensing
Venu RC2: a742cc29275a5f0a6a2472df766e2e32a49ec540; CI 47664111205 godkjend. Venu-dokumentasjon vert bevart i GARMIN_NATIVE_FIRST.md. Fenix 7 Pro er eiga 260 x 260 MIP-profil, fem knappar, touch valfritt. Vivoactive 4 sin profil skal ikkje endrast funksjonelt. Garmin-native systemlås eigast av firmware, ikkje appen. Ingen fysisk godkjenning.

## Utviklingstrinn
1. Målt styrke og direkte fullføring: implementert; klar/arbeid/kvile/alle sett; LAP fullfører etter siste planlagde sett. Same øktdata og FIT-logikk. Eiga MIP-geometritest, ny CI må passera.
2. Reps og aktiv øving: eigen MIP-tilpassa typografi, For Time/ladder, neste øving, kapasitetsgrense.
3. Fem knappar: START/STOP, BACK/LAP, UP/MENU, DOWN, LIGHT/system. Bruk native Garmin-adferd; test knappemapping og ingen skjulte handlingar.
4. Touch valfritt, skjermlås i Garmin-systemet, trygg betening utan touch.
5. Redigering av sett og last-set correction, kontroll av FIT-rådata og GG-samandrag.
6. Fenix-datasider, kontrast, lesbarheit og energi.
7. Samansett WOD, overgangar, avbrot, registrering, synk.
8. Kompilering, regresjon, fysisk akseptanse, permanent signering.

Garmin-referanse: offisiell fēnix 7-serie handbok, kapitla knappar, registrering av styrketrening, touch under aktivitet og kontrollmeny. Kontroll på fysisk eining står att. Ikkje endra appidentitet eller produksjonsdeploy.

## F02–F08 – implementert endringssett
F01 CI 47666429421: godkjend. F02: Fenix får rep-first og eksplisitt neste øving for repetisjonsbaserte For Time-rundar, også 21–15–9; MIP-fontval via eksisterande målefunksjon. F03: fysisk START, BACK/LAP, UP/DOWN og MENU beholdne; testkontrakt. LIGHT/system og Garmin-lås blir ikkje overstyrte. F04: Fenix sitt val BERRE KNAPP sperrar alle live touch-, sveipe- og hold-hendingar medan aktivitet eller førebuing går; pause/resultat har framleis touch. F05: rett siste sett i målt styrke tilgjengeleg også på Fenix; fokus og minus på ukjend last bevarer ukjend last. FIT-rålappar vert ikkje omskrivne. F06: rep-instrument med MIP-tilpassa avstand, lesbare data og knappetekstar; eksisterande energiinnstillingar beholdne. F07: manuell avslutning klassifiserer uferdige planlagde rundar/sett som ufullførte; angre LAP resettar aktiv rundeposisjon og skår. Ingen endring i synk-protokoll. F08: kjeldebaserte testar for rep-hierarki, touchsperre, knappemapping, retting og ufullført økt. Venu og Fenix deler dei generelle korrektheitsrettingane; Vivoactive får ikkje rep-instrument, men deler rettinga av avslutningsstatus. Ny CI og fysisk akseptanse må stadfestast; ikkje full synk- eller firmwaretest.

## UU01
Sjå FENIXWERK_UU.md for bindande produktkrav og skjermmatrise. Første kontrast- og menyforbetringar er implementerte, ikkje full UU-godkjenning.
