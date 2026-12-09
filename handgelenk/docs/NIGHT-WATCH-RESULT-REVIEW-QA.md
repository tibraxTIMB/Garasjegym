# Gjennomgang av resultat på klokka

Når START lukkar Detaljar, blir fokus verande på Detaljar. På utgangspunktet flytta fokus til Lagre, så neste START kunne lagra ei økt utan at brukaren hadde valt Lagre. Første inngang til resultatskjermen og uttrykkeleg Lagre/Forkast er uendra.

## Testar

- Køyrekode kompilert frå `84a9a01aa3b9daf5de9729d62cdcd1a1d1760622`, basert på `0427e794e4c1bfaaedbf4cd22906c8377e2d12b9`.
- To feila på utgangspunktet: fokus etter retur og gjenteken START. Begge bestod etter rettinga. Testen køyrer handterarane frå kjelda med syntetiske einingsobjekt, og verifiserer også at uttrykkeleg Lagre framleis går vidare.
- Dei to eldre testane for etterregistrering og sidebyte køyrer no dei faktiske produksjonshjelparane som tidlegare mangla i testoppsettet. Testane er ikkje hoppa over.
- Node v24.22.3: 80/80 fokuserte testar; 284/308 i heile integrasjonspakken. 24 attståande feil var på utgangspunktet, ingen nye.
- Garmin Connect IQ SDK 9.2.0: alle tre modellkompileringane bestod med mellombels testsignatur:
  - fēnix 7 Pro: `e5f0e1c64622006fe5864cd3e2354b9fb700d90d714a9eb7204d6c2ccaba83b4`.
  - Venu 3S: `99bb7389702e8ecd28b8b8fb32ba641475481a6ea8c6b9a5c9f0a38456d1f7b0`.
  - vívoactive 4: `29964aabc3e391af19f6fd54515a42d5c2fe09d9b71d6299a99dffd87fc77fa7`.
- Sjå [Garmin Input Handling](https://developer.garmin.com/connect-iq/articles/core-topics/Input_Handling.html) for korleis logiske Select- og Back-handlingar er skilde frå maskinvareinngangen. Den eksisterande input-delegaten er uendra.

Simulator, Run No Evil og fysisk test er ikkje køyrde. På fēnix 7 Pro: fullfør ei testøkt, opne Detaljar, gå tilbake med START og trykk START igjen. Kontroller at økta ikkje er lagra før Lagre er valt, og at økta blir lagra nøyaktig éin gong deretter. Gjenta på Venu 3S med berøring og knappar. Ingen publisering eller produksjonsdata.
