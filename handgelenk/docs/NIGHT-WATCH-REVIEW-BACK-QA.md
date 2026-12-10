# Tilbake på resultatskjermen

BACK frå resultatsida flyttar fokus til Detaljar. Før valde BACK Lagre frå alle tre radene på resultatsida. Eit påfølgjande START kunne dermed lagra utan at Lagre var valt med vilje. Den ordinære inngangen til resultat, uttrykkeleg Lagre, og stadfesta Forkast er uendra.

Testen gjenskapar feilen med dei verkelege BACK- og START-handterarane i Node. Han sjekkar at alle tre tidlegare val gir Detaljar utan lagring ved neste START. På same kjelde bestod 33/33 målretta host-testar. Heile integrasjonspakken bestod 285/309, frå 284/308 på utgangspunktet; dei same 24 kjende feila står att.

[Garmin Input Handling](https://developer.garmin.com/connect-iq/articles/core-topics/Input_Handling.html) skil Back og Select som ulike handlingar. Apprettinga endrar ingen Garmin-API eller maskinvaretilordning.

Fysisk test att: trykk BACK på resultatoversikta, deretter START, og sjå at Detaljar opnar utan at ein logg er skriven. Gjenta med fysiske knappar og tilsvarande sveip/val der klokka støttar det. Vel så Lagre uttrykkeleg og kontroller at loggen blir skriven éin gong.
