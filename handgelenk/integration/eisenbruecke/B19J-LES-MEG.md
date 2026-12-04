# EISENBRÜCKE B19J — lokal kontrollpakke for Windows

Dette er ei utviklingsutgåve. Ingen Garmin-aktivitet blir oppretta, endra eller sletta. Ingen eksterne npm-pakkar er nødvendige for denne kontrollpakken.

1. Pakk ut ZIP i ei privat mappe på eigen PC. Installer Node.js 22 eller nyare frå https://nodejs.org/ om nødvendig.
2. Opprett ein ny Garmin Personal API-nøkkel ved behov: https://connect.garmin.com/app/settings/personalApiToken. Lagre nøkkelen som rein tekst i ei privat fil utanfor repo, ikkje i chat, GitHub, sky eller nettlesaren. Tilbakekall nøkkel som tidlegare har vore delt.
3. I GarasjeGym-utviklingsgrensesnittet: vel eiga individuell klokkeøkt med målte setttider og godkjende øvingskoplingar. Bruk «Lagre lokal pilotjobb». Denne knappen finst ikkje i den eksisterande produksjonsutgåva før eventuell godkjend publisering.
4. Dobbeltklikk START-KONTROLL.cmd. Oppgje stien til nøkkelfila, pilotjobben og ei privat mappe for resultat. Skriv JA.
5. Ved ready-for-local-review er ei kandidat-FIT og JSON-kontrollrapport lagra. **Ikkje importer kandidaten**: han har same tidspunkt som originalen. Ta vare på originalaktiviteten. Del berre den relevante statusen; rapporten kan innehalda aktivitets-ID og måleverdiar.

Kontrollpakken kan òg køyrast med node pilot-local.mjs. Han nyttar offisiell lesetilgang og verifiserer øktidentitet, målte tider, eksakte øvingskoplingar, original FIT og kandidatkontrollsum. Ukjend eller ufullstendig informasjon blokkerer vidare arbeid. Kandidaten skal ikkje skrivast til Garmin.

B19J2–J5: reell innlogging, kontroll av skrivetilgang, oppdatering av same aktivitet og etterkontroll krev eigen PC, tilgang og uttrykkeleg godkjend pilot. Uoffisiell skriving er ikkje med i denne pakken. B17B var ein separat importtest og beviser ikkje skrivetilgang. Ingen automatisk skriving eller produksjonspublisering.

## Enkel kontotest utan ny klokkeøkt
Dobbeltklikk START-KONTOTEST.cmd. Oppgje privat nøkkelfilsti, aktivitets-ID frå Garmin Connect, og eventuelt stien til tidlegare eksportert original ZIP. Testen hentar aktivitet og original FIT frå det offisielle Personal API-et og samanliknar SHA-256 mot lokal original. Han krev ikkje pilotjobb, målte setttider eller ny GarasjeGym-versjon. Resultatet official-read-verified beviser lesing og nedlasting, ikkje skrivetilgang. Ingen kontodata eller nøkkel blir lagra eller skrivne til Garmin.
