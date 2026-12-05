# HEILWERK H07 – akseptanseprotokoll (ikkje utført)
 
Gjelder berre GarasjeGym. Bruk isolert Tablet Lab og syntetiske medlemmar for automatisering. Fysiske testar krev autorisert testkonto og eigna klokke; ikkje aktiver pilot i produksjon eller skriv til ekte treningsdata. Dokumenter kandidat-SHA, modell, firmware, appversjon, viewport, test-ID og observert resultat. Ingen test er bestått berre fordi koden er kompilert.

| ID | Handling | Krav |
| --- | --- | --- |
| H07-01 | Tildel eller vel ein syntetisk WOD med oppvarming, E3MOM og Fran. Opne som testmedlem på mobil og nettbrett. | Rett økt og eigar; mobil er hovudval; klokke er sekundært; ingen overflyt ved 320, 390 eller 768 px. |
| H07-02 | Vel Scaled, vel hoppetau i staden for roing der alternativ er definert, legg til ei oppvarmingsøving. Start. | Val og reell dosering følgjer økta, original WOD er uendra, ikkje unødvendige nye val. |
| H07-03 | Køyr oppvarming, pause/fortset, fullfør eller avslutt E3MOM tidleg, deretter Fran 21/21/15/15/9/9. | Seks Fran-steg for standarddosering; berre stadfesta reps; ingen dobbel faseovergang; automatisk tidsstyrte og manuelle steg er tydeleg skilde. |
| H07-04 | Registrer faktisk vekt, reps, sett og sluttid, mist nett før og etter innsending, last sida på nytt, prøv identisk lagring og deretter endra resultat. | Kladd kan gjenopprettast av same eigar; identisk innsending gir høgst éin logg; endra uavklart innsending blir stoppa; annan eigar kan ikkje lesa resultat. |
| H07-05 | Kontroller historikk og PT-kopling, avbryt ei anna økt før fullføring. | Berre lagra faktiske resultat blir synlege; avbroten økt får ikkje fabrikkert skår eller ferdigstatus. |
| H07-06 | På Fenix 7 Pro og Venu 3S: vel klokke, start, pause, fortset, fullfør og lagra med fysisk touch/knappar etter lett aktivitet. | Fokus, labels, fontgeometri og navigasjon forståeleg utan forklaring; ingen utilsikta dobbeltregistrering. Grøn kopling berre ved stadfesta kontakt. |
| H07-07 | Film mobil og klokke i same bilete med minst 120 fps; minst 10 overgangar kvar ved stabil kontakt og etter gjenkopling; fram- og tilbakedraging av samband. | Registrer absolutt tidsavvik i ms for kvar overgang, maks og median; mål maks 200 ms under stadfesta synk. Ved brot skal lokal motor halda fram og UI vise broten kontakt. Ingen påstand om 200 ms utan måling. |
| H07-08 | Native styrkepilot: plan 3 x 5 benkpress, men gjennomfør 5/4/3 reps med faktisk vekt 20/22.5/25 kg. Synk Garmin Connect og kontroller original aktivitet og historikk. | Skil launch-intent frå aktivitet. Garmin Connect må faktisk visa korrekte sett, reps, vekt og øving før muskelkart blir godkjent. Ingen dobbel aktivitet; ingen automatisk resultatretur utan verifisert eigarskap og reell aktivitetskjelde. |
| H07-09 | Prøv unsupported samansett WOD i native pilot, og trekk tilbake klokkeautorisasjon. | Trygg fallback til HANDGELENK; ingen native fil/resultat etter tilbakekalling. |

Automatisert del: eksisterande Tablet Lab-test går frå syntetisk WOD-kort til aktiv AMRAP-timer, kontrollerer lagringsisolasjon og planvising. Ho dekkjer ikkje heile tabellen. Resultatkvittering og FIT-enkoding har separate CI-testar. H07-06 til H07-08 krev fysisk tilgang og er blokkerte fram til slik tilgang finst. Alle manglande akseptansekrav er release-portar, ikkje godkjende resultat.
