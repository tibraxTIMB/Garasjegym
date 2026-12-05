# HEILWERK RC1 – lanseringskandidat, ikkje produksjonsgodkjend

Dette er ei samla, automatisk byggjepakke for GarasjeGym. Ho blir laga berre etter at mobil-, relé-/native- og klokkejobben i same GitHub Actions-køyring er godkjende. `candidate-manifest.json` bind kjeldeversjonane til køyringa. `SHA256SUMS.txt` kontrollerer alle filer. Det blir ikkje publisert til Pages, Garmin eller Supabase.

## Pakka
- mobile-FIXTURE-ONLY: bygd mobilapp med syntetisk konfigurasjon; isolert Tablet Lab. Ikkje ei produksjonsfil eller APK.
- watch-TEST-SIGNED: Fenix 7 Pro, Venu 3S, Vivoactive 4, PRG og sjekksummar. Mellombels testnøkkel, ingen privat nøkkel i pakken.
- native-DISABLED: nøyaktig v13 overlay, defaultEnabled false, ikkje deploy.
- screenshots: reelle Chromium-bilete frå syntetiske økter.
- Dokumentasjon, manifest og kontrollsummar.

## Godkjenningsportar (ikkje utførte berre fordi pakken eksisterer)
1. Kontroller at reell produksjonsgrein framleis er stamfar til mobilkandidaten, og at gjeldande edge-versjon/hash samsvarer. Ingen direkte merge av divergerande klokketre.
2. Fysisk test på tiltenkte klokker og mobil etter H07-06/07. Stadfest knappar, touch, lesbarheit, trygg lagring, fråkopling, attkopling og mål faktisk tidsavvik. Mål batteribruk i realistisk økt. 200 ms er eit mål, ikkje dokumentert resultat.
3. H07-08: verifiser faktisk Garmin Connect-aktivitet, øvingar, sett, reps, vekt og muskelkart. Original FIT må vise gjennomførte sett, ikkje plan. Ingen påstand om automatisk Garmin-resultatretur utan verifisert kjelde og eigar.
4. Avklar permanent klokkesignering med godkjend eksisterande distribusjonsmekanisme. Testsignerte PRG-filer er ikkje endeleg oppdatering.
5. Godkjenn produksjonskonfigurasjon, release-ordre, rollback og eksisterande driftsregister før separat publisering. Eksperimentell tovegsstyring og native resultatinnskriving er ikkje aktiverte.
6. Gjennomfør live verifikasjon etter eventuell separat publisering. Ingen godkjend gate kan utleiast av ein syntetisk test åleine.

Sjå HEILWERK-H07-acceptance.md for fysisk protokoll. Ingen nye skykostnader, produksjonsdataskriving eller endringar i andre prosjekt.
