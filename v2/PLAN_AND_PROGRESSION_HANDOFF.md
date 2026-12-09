# Treningsplan og ferdigheiter

- Kunden ser den tilrådde personlege økta først. Andre tildelingar, heile treningsplanen, kalender og dagens felles WOD har eigne, tydelege plassar.
- PT har Progresjon som eige arbeidsområde for vald kunde. Neste steg viser kva kunden skal øva på og kravet PT vurderer etter. Fullførte stigar er samla for seg.
- «Legg i PT-økt» legg eit valfritt ferdigheitssteg i den eksisterande planlagde økta. Det opprettar ikkje ein ny WOD, eit resultat eller ei nivågodkjenning. Vurdering er ei eiga handling.
- Planen og neste planhandling kjem før malbiblioteket når kunden allereie har ein plan. Planstatus omtalar førte økter, ikkje målte resultat.
- Ingen endring i databaseskjema, opplåsingsreglar eller eksisterande data. Tidlegare påvist mogleg opplåsing etter delvis økt står att før publisering.

Test med det isolerte oppsettet: `bash v2/scripts/run-mobile-acceptance.sh`. Sjå særleg `formwerk-home-browser-test.py` og `pt-studio-calendar-window-browser-test.py`: kundeflyten, arkivet, moglegheit for å vurdera, planlegging i rett økt og avvising når feil økt blir returnert.
