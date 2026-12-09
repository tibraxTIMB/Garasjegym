# Klokkeloggen: nytt forsøk etter nettfeil

Utgangspunkt: `6eff9395497382cf96e4b67c3a2bc6af5f33ddf7`.
Testa kjelde: `b65e8816b699f9b49ac820898b16422256d936c7`. Dette notatet endrar ikkje køyrekoden.

- Ved nettfeil blir den siste innlasta sida verande, men klokkeloggen opplyser om feilen. Ei ny oppdatering startar på første rad, også etter eit feila trykk på Nyare. Nyare via fysisk knapp går framleis til førre rad når ny side faktisk blir henta.
- Ved avvist tilgang eller manglande paring blir gamle GG-rader og sideval fjerna. Lokal klokkelogg er framleis tilgjengeleg.
- Ingen endringar i kommunikasjon, treningsresultat, paringsprotokoll, nettapp, database eller distribusjon.

## Dokumenterte testar

Node 24.22.3:

- Ny regresjon: fire av dei fem testane feila på utgangspunktet; fem av fem bestod på kandidaten.
- Saman med eksisterande skjermteikningstest: 67/67 godkjende. Dette køyrer produksjonsstiar med syntetiske nett- og teikneobjekt, ikkje ein klokke eller ein Garmin-simulator.
- Alle historiske integrasjonstestar: 280 bestod, 27 feila. Dei same 27 feilnamna fanst i det uendra utgangspunktet, i tillegg til dei fire nye regresjonane som vart retta. Den breie pakka er ikkje grøn.

Offisiell Connect IQ-kompilator 9.2.0, modellprofilar frå same pakke som den festa GitHub-byggflyten og lokale, mellombelse testsignaturar:

| Modell | Kompilering | SHA-256 for test-PRG |
| --- | --- | --- |
| fēnix 7 Pro | 0 / BUILD SUCCESSFUL | `cca06ebded66f75f6965020783bb86e6e1c3f46d10be75be0d46e7d6e7e5a99e` |
| Venu 3S | 0 / BUILD SUCCESSFUL | `4ea6e5718586d6fade8eca08b44e23dfe5fd9b5ffe8cb275bf02fae0cb8e3014` |
| vívoactive 4 | 0 / BUILD SUCCESSFUL | `ba01f791688d21a5b811b80b1c6533f75aadcf186a59ebdc13fd22564ad9f42d` |

[Garmin dokumenterer](https://developer.garmin.com/connect-iq/api-docs/Toybox/WatchUi/CustomMenu.html) at det eksisterande CustomMenu arvar Menu2. [Menu2.setFooter](https://developer.garmin.com/connect-iq/api-docs/Toybox/WatchUi/Menu2.html#setFooter-instance_function) kan visa ei statustekst utan eit ekstra menyval.

Simulatoren vart ikkje køyrd: byggemaskina manglar displayserver og Garmin-simulatoren sine WebKit/GTK-bibliotek. Ingen Monkey C-einingstestar vart køyrde. Fysisk godkjenning står att: par klokke til mobil, opne fleire sider i treningsloggen, bryt samband på side to, verifiser feilmelding og lokal klokkelogg, kopla til igjen og kontroller korrekt første rad ved oppdatering. Test først fēnix 7 Pro med knappestyring og deretter Venu 3S med touch. Ikkje overskriv ein eldre app med usynkroniserte økter med ein testsignert pakke.
