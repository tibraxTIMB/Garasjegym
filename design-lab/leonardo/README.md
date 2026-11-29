# Leonardo Design Lab – tre verkelege UI-implementeringar
Isolert samanlikning frå produksjonsreferanse 2bc88be02f5e424f1304393d613a73b3cc92bd52. Ingen import frå v2, ingen Supabase, service worker, produksjonslogg eller deploy. PR #38 er separat og skal ikkje inn i denne greina.

A: React Aria Components + Motion (NumberField, Tabs, Dialog/Modal, Button, Reorder).
B: Base UI + Motion (NumberField, Tabs, Dialog, Reorder).
C: Ionic React (IonSegment, IonInput, IonModal, IonReorderGroup, IonButton).
Felles syntetisk datamodell og stil for å isolera interaksjonsforskjellar; éi økt med tre delar, øvingsval, uavhengig RX/Scaled/Foundation, formatvalidert tidsoppsett, omorganisering og klargjering. Knappar for flytting i alle alternativ, drag i A/B og Ionic Reorder i C. Tre uavhengige kladdar i minnet. Simulert start er ikkje den ekte timeren. Ingen funksjonar i timeren er freda: framtidig integrasjon skal sikra dei med regressjon og returveg, ikkje blokkera forbetring.

## Køyring
Node 22, npm install --ignore-scripts --no-audit --no-fund, npm run build, npm run preview.
Bygg frå dist via lokal HTTP (ikkje produksjons-Pages). Direkte avhengigheiter er festa til versjonar; CI lagrar generert lockfil som artefakt. Ingen endeleg motor er vald.

## Vurderingsoppdrag
1. Byt del A/B/C utan å mista dosering.
2. Endra Scaled-reps, endra tid, legg til øving og flytt rekkjefølgje.
3. Vel nivå ved klargjering; stadfest same verdiar i oversikta.
4. Vurder touch, input, dialog, fokus, gestar og skjermbreidd. Faktisk drag, fysisk Android, tastatur, lesbarheit, skjermlesar, bundlekostnad og verkeleg timerintegrasjon må vurderast før val. CI smoke sjekkar dei same kjernehandlingane i tre skjermstorleikar og lagrar bilete; pass er ikkje fysisk godkjenning.
