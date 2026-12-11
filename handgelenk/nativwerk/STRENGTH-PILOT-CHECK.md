# Kort fysisk Garmin-styrkeprøve

Føremålet er å skilja tre ting: **HANDGELENK opnar Garmin sin styrkespelar**, **Garmin lagrar faktiske sett i originalfila**, og **Connect teiknar muskelkartet**. Ingen av dei tre er stadfesta av ei kompilering. Bruk først Fēnix 7 Pro; repeter på Venu 3S etter bestått førstetest. Køyr berre når eigaren vel det, på eigen Garmin-konto. Ikkje overskriv ei klokkeapp med ulagrat økt.

1. Opna den innebygde syntetiske styrkeprøva frå HANDGELENK si tilkoplingsmeny: **Native: hent test**, deretter **Native: start test**. Ho skal opna Garmin sin eigen spelar på **NW BENCH PILOT**. Noter klokkemodell og firmware. Om dette ikkje skjer, stopp og noter kva steg som feila; ikkje rekn ei manuelt opna økt som bestått HANDGELENK-overgang.
2. Når det er trygt og høveleg, dokumenter tre faktiske sett og lat eit sett avvika medvite frå planen. Planfila har same øving i alle: benkpress 5 × 20 kg, 5 × 22,5 kg, 5 × 25 kg, med 60 sekund pause. Til dømes: andre sett **4 × 22,5 kg**. Før inn faktisk tal, ikkje kopier frå planen. Dersom testøvinga eller lasta ikkje passar, ikkje køyr dette oppsettet.
3. Lagre éin gong i Garmin sin eigen spelar og synkroniser normalt. I Garmin Connect: stadfest at det er éi styrkeaktivitet, at øvinga og alle tre faktiske sett/reps/vekter står der (inkludert avviket), og sjekk om muskelkartet faktisk er synleg. Originalfilkontroll åleine beviser ikkje kartet.
4. Eksporter **original aktivitetsfil** frå Garmin Connect på web. Pakk ut lokalt dersom ho kom som ZIP. Ikkje last opp originalen på nytt og ikkje legg han i GitHub. Køyr frå repo-rota:

   ```sh
   node handgelenk/nativwerk/check-strength-pilot.mjs /path/to/original.fit 4 22.5
   ```

   Bruk faktisk reps/kg i andre sett. `native-sets-verified` sjekkar tre native sett, øvingskode, repetisjonar, vekt og tidsgrenser; `connectMuscleMap` er alltid `not-checked`. `invalid-or-unsupported-original-fit` kan òg tyda ei gyldig FIT-koding som den noverande lesaren ikkje støttar. Feilmeldinga er ikkje prov på at klokka manglar sett. Om Connect-visinga og fila er usamde, bevar originalen lokalt for vidare feilsøking.

Noter berre: **modell/firmware**, **styrkespelar opna ja/nei**, **tre sett riktig ja/nei**, **filkontrollstatus**, **muskelkart synleg ja/nei**, **dobbeltregistrering ja/nei**. Ingen personlege data trengst i testnotatet.

Garmin: [FIT Workout](https://developer.garmin.com/fit/file-types/workout/) · [Native handoff via nedlasta innhald](https://developer.garmin.com/connect-iq/core-topics/downloading-content/) · [Korleis eksportera original aktivitetsfil](https://support.garmin.com/en-GB/?faq=2gAni4SRVe9gYo1UDT9d37).
