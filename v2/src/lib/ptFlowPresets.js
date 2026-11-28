export const PT_FLOW_PRESETS = [
  {
    "id": "strength",
    "label": "Grunnstyrke · 4 veker",
    "type": "training_plan",
    "weeks": 4,
    "frequency": 2,
    "focus": [
      "Styrke",
      "Teknikk"
    ],
    "description": "To heilskroppsøkter per veke. Tilpass belastning og øvingar til kunden. Start kontrollert, med om lag 2–3 repetisjonar i reserve.",
    "titles": [
      "A – Grunnstyrke: knebøy, press og trekk",
      "B – Hoftehengsel, utfall og kjerne",
      "A – Gjenta teknikk og dosering",
      "B – Kontroller belastning og rørsle",
      "A – Gradvis progresjon",
      "B – Gradvis progresjon",
      "A – Konsolider styrke og teknikk",
      "TEST: Evaluering og neste plan"
    ]
  },
  {
    "id": "functional",
    "label": "Funksjonell fitness · 4 veker",
    "type": "training_plan",
    "weeks": 4,
    "frequency": 2,
    "focus": [
      "Styrke",
      "Kondisjon",
      "Teknikk"
    ],
    "description": "To økter per veke med styrke, teknikk og skalerbar kondisjonsdel. PT vel WOD frå eksisterande bibliotek og tilpassar RX/Intermediate/Scaled.",
    "titles": [
      "Grunnrørsler og kort AMRAP",
      "Teknikk og roleg EMOM",
      "Heilskropp og moderat intervall",
      "Teknikk og kontrollert For Time",
      "Styrke og AMRAP",
      "Teknikk og EMOM",
      "Kombinert styrke og kondisjon",
      "TEST: Gjenta referanseøkt og evaluer"
    ]
  },
  {
    "id": "endurance",
    "label": "Kondisjon · 4 veker",
    "type": "training_plan",
    "weeks": 4,
    "frequency": 2,
    "focus": [
      "Kondisjon",
      "Uthald"
    ],
    "description": "Tilpass roing, sykkel eller gange/løp til kunden. Rolige økter i snakketempo; intervall utan maksimal innsats. Evaluer toleranse før progresjon.",
    "titles": [
      "Rolig uthald – finn eigna intensitet",
      "Korte moderate intervall",
      "Rolig uthald – litt lengre ved god toleranse",
      "Moderate intervall med god pause",
      "Rolig uthald",
      "Intervall – jamn fart",
      "Rolig uthald og teknikk",
      "TEST: Samanlikn ei submaksimal referanseøkt"
    ]
  },
  {
    "id": "mobility",
    "label": "Mobilitet og stabilitet · 3 veker",
    "type": "training_plan",
    "weeks": 3,
    "frequency": 2,
    "focus": [
      "Mobilitet",
      "Kjernestabilitet",
      "Teknikk"
    ],
    "description": "Kontrollerte, individuelt tilpassa rørsler i tolerert rørsleutslag. Ikkje ein medisinsk behandlingsplan.",
    "titles": [
      "Kartlegg rørsle og kontroll",
      "Hofte og ankel",
      "Skulder og brystrygg",
      "Kjernestabilitet og balanse",
      "Integrer rørsler i heilskroppsøkt",
      "TEST: Evaluer rørslekvalitet og vidare behov"
    ]
  },
  {
    "id": "return",
    "label": "Tilbake i trening · 4 veker",
    "type": "training_plan",
    "weeks": 4,
    "frequency": 2,
    "focus": [
      "Aktivitetsoppbygging",
      "Generell helse",
      "Styrke"
    ],
    "description": "For tilbakekomst etter treningspause, ikkje behandling av skade. Tilpass mengd, intensitet og pausar. Auk berre ved god toleranse.",
    "titles": [
      "Kartlegg treningsnivå og lett heilskropp",
      "Lett uthald og mobilitet",
      "Heilskropp – gjenta gode rørsler",
      "Rolig kondisjon og stabilitet",
      "Heilskropp – forsiktig progresjon",
      "Kondisjon – jamn innsats",
      "Kombinert økt med god reserve",
      "TEST: Evaluer toleranse og vidare treningsplan"
    ]
  },
  {
    "id": "clean",
    "label": "Power clean · 6 steg",
    "type": "progression",
    "weeks": 6,
    "frequency": 1,
    "focus": [
      "Teknikk",
      "Eksplosivitet",
      "Styrke"
    ],
    "description": "Teknikkprogresjon med lett belastning og PT-vurdering før auke. Kriterium er faglege sjekkpunkt, ikkje automatisk godkjenning.",
    "steps": [
      [
        "Startposisjon og hoftehengsel",
        "Kontroller startposisjon og spenn.",
        "Dowel hip hinge\nClean deadlift",
        "Stabil startposisjon og kontrollert trekk."
      ],
      [
        "Trekk frå heng",
        "Øv koordinasjon og full strekk.",
        "Hang clean pull",
        "Jamn balanse og tett stangbane."
      ],
      [
        "Mottak og front rack",
        "Øv mottak med lett belastning.",
        "Front squat\nTall clean drill",
        "Stabil mottaksposisjon utan ubehag."
      ],
      [
        "Hang power clean",
        "Set saman trekk og mottak.",
        "Hang power clean",
        "Kontrollerte repetisjonar med stabilt mottak."
      ],
      [
        "Power clean frå golvet",
        "Tilpass start og trekk.",
        "Power clean",
        "Repeterbar teknikk med god reserve."
      ],
      [
        "Teknikkvurdering",
        "PT vurderer vidare treningsbelastning.",
        "Power clean",
        "Godkjend rørslekvalitet; ingen krav om maksløft."
      ]
    ]
  },
  {
    "id": "wall-handstand",
    "label": "Første handstand mot vegg · 6 steg",
    "type": "progression",
    "weeks": 6,
    "frequency": 1,
    "focus": [
      "Teknikk",
      "Styrke",
      "Kjernestabilitet",
      "Mobilitet"
    ],
    "description": "Mål: ein kontrollert handstand mot vegg i 10–20 sekund, med trygg veg ned. Seks nivå, ikkje seks obligatoriske veker. PT tilpassar belastning og godkjenner teknikk før neste steg. Øv med rydda golv, stabil vegg, kontrollert nedgang og PT til stades ved nye inverterte steg. Stopp ved smerte, svimmelheit eller tap av kontroll. Ingen spark opp eller makshald er nødvendig.",
    "steps": [
      [
        "Handledd, skuldrer og grunnspenn",
        "Rolig oppvarming. Gradvis vekt på hendene og øv aktiv skulderposisjon.",
        "Wrist rocks – 2 × 8 rolege repetisjonar\nPlanke – 3 × 15–20 sekund\nSkulderbladspush-up – 2 × 8",
        "Tolererer øvingane utan smerte eller svimmelheit, med kontrollert skulder- og kjernestabilitet."
      ],
      [
        "Pike-hald på golv",
        "Flytt meir vekt over hendene frå pike-posisjon. Korte hald og god pause.",
        "Pike hold – 3 × 10–15 sekund\nPike shoulder shrugs – 2 × 6",
        "Tre kontrollerte hald med aktiv skulderposisjon og trygg retur til ståande."
      ],
      [
        "Pike med føtene på låg boks",
        "Bruk stabil, sklisikker boks. PT tilpassar høgd og hjelper med inn- og utgang.",
        "Box pike hold – 3 × 10–15 sekund\nBox pike weight shifts – 2 × 5 rolege forskyvingar",
        "Stabil støtte over hendene, kontrollert pust og sikker nedgang med PT."
      ],
      [
        "Delvis wall walk",
        "Start lågt. Gå berre så langt opp veggen at kunden sjølv kan reversera rørsla. PT sikrar området.",
        "Partial wall walk – 3 × 1\nDelvis vegghald – 3 × 5–10 sekund",
        "Kontrollert opp- og nedgang utan kollaps i skuldrer eller ubehag. PT godkjenner før høgare nivå."
      ],
      [
        "Handstand mot vegg med støtte",
        "Gradvis nærare loddrett med brystet mot veggen, berre innanfor trygg kontroll. PT står klar til å hjelpa ned.",
        "Wall walk til tilpassa høgd – 3 × 1\nWall-supported handstand hold – 3 × 5–10 sekund",
        "Kontrollert hald, jamn pust, aktiv skulderstøtte og trygg sjølvstendig reversering under tilsyn."
      ],
      [
        "Første kontrollerte handstand",
        "PT vurderer teknikk, hald og nedgang. Avslutt før utmatting. Ingen krav om frittståande handstand.",
        "Wall-supported handstand – opptil 3 × 10–20 sekund\nKontrollert wall walk ned",
        "Minst eitt kontrollert 10-sekundars hald mot vegg med trygg nedgang og PT-godkjenning. Gjenta nivået ved behov."
      ]
    ]
  },
{
  "id": "toes-to-bar",
  "label": "Strict toes-to-bar · 5 steg",
  "source": "https://www.crossfit.com/pro-coach/ask-a-coach-how-to-teach-coach-toes-to-bar",
  "steps": [
    [
      "Grunnspenn",
      "Kontrollert bukspenn og roleg pust.",
      "Hollow hold\nDead bug",
      "3 korte, kontrollerte hald med stabil rygg."
    ],
    [
      "Aktivt heng",
      "Skulderkontroll og grep før beinløft.",
      "Active Hang\nScapular pull-ups",
      "Kontrollert aktivt heng og 5 rolege skuldertrekk."
    ],
    [
      "Kneløft",
      "Løft knea utan å svinga ukontrollert.",
      "Hanging Knees to Chest",
      "5 kontrollerte repetisjonar med trygg retur."
    ],
    [
      "Høgare beinløft",
      "Auk rørsleutslag gradvis, med god pause.",
      "Hanging Knees to Chest – større rørsleutslag\nHengande strakt beinløft som teknikkdrill",
      "5 jamne repetisjonar i tilpassa høgd utan tap av kontroll."
    ],
    [
      "Toes-to-bar",
      "Øv kontrollerte enkeltrepetisjonar utan kip; auk rørsleutslaget etter kapasitet.",
      "Toes-to-Bar",
      "3 kontrollerte enkeltrepetisjonar utan kip med fullført rørsle og trygg retur."
    ]
  ],
  "type": "progression",
  "weeks": 5,
  "frequency": 1,
  "focus": [
    "Teknikk",
    "Styrke"
  ],
  "description": "Ferdigheitsnivå, ikkje obligatoriske veker. Øv 5–15 min med god pause og tilpassa belastning. PT godkjenner rørslekvalitet før neste steg. Kriteria er lokale, rettleiande sjekkpunkt, ikkje eksterne sertifiseringskrav. Faggrunnlag: CrossFit Education."
},
{
  "id": "pistol",
  "label": "Pistol squat · 5 steg",
  "source": "https://www.crossfit.com/essentials/gymnailing-it-pistols-and-overhead-squats",
  "steps": [
    [
      "Balanse og mobilitet",
      "Finn kontrollert rørsleutslag.",
      "Single-leg balance\nAnkle rocks\nAir squat",
      "Stabil støttefot og kontrollert balanse på begge sider."
    ],
    [
      "Eittbeins nedgang til høg boks",
      "Tilpass høgd; bruk støtte ved behov.",
      "Sit-to-stand – eitt bein, høg boks",
      "5 kontrollerte repetisjonar per side."
    ],
    [
      "Assistert pistol",
      "Bruk TRX til kontroll og balanse.",
      "TRX Assisted Pistol Squat",
      "5 jamne repetisjonar per side i tolerert djupn."
    ],
    [
      "Pistol til låg boks",
      "Reduser støtte gradvis, aldri på kostnad av kontroll.",
      "Eittbeins knebøy til boks – teknikkdrill",
      "3 kontrollerte repetisjonar per side utan handstøtte."
    ],
    [
      "Fri pistol",
      "Auk djupn etter individuell føresetnad.",
      "Pistol squat – teknikkdrill",
      "3 kontrollerte repetisjonar per side til avtalt djupn."
    ]
  ],
  "type": "progression",
  "weeks": 5,
  "frequency": 1,
  "focus": [
    "Teknikk",
    "Styrke"
  ],
  "description": "Ferdigheitsnivå, ikkje obligatoriske veker. Øv 5–15 min med god pause og tilpassa belastning. PT godkjenner rørslekvalitet før neste steg. Kriteria er lokale, rettleiande sjekkpunkt, ikkje eksterne sertifiseringskrav. Faggrunnlag: CrossFit Education."
},
{
  "id": "push-jerk",
  "label": "Push jerk · 4 steg",
  "source": "https://www.crossfit.com/essentials/the-power-of-progression-part-1-push-jerk",
  "steps": [
    [
      "Hopp og mottak",
      "Øv kort dip, full strekk og mjuk landing utan stong. Hendene langs sida.",
      "Hopp og land – utan belastning",
      "5 stabile landingar med jamn balanse."
    ],
    [
      "Driv frå rackposisjon",
      "Hendene i front rack utan belastning; bruk same fotarbeid.",
      "Hopp og land – hendene i front rack",
      "5 jamne driv og mottak utan å mista balansen."
    ],
    [
      "Driv, press under og land",
      "Øv rekkjefølgja mellom hoftestrekk, armstrekk og mottak utan stong.",
      "Push jerk – mottaksdrill utan belastning",
      "5 stabile mottak med armane strekte og kontrollert fotplassering."
    ],
    [
      "Push jerk med pinne",
      "Set saman rørsla med pinne; svært lett stong først når PT vurderer det trygt.",
      "Push Jerk – pinne / lett teknikkstong",
      "5 teknisk jamne enkeltrepetisjonar med stabil avslutning og god reserve."
    ]
  ],
  "type": "progression",
  "weeks": 4,
  "frequency": 1,
  "focus": [
    "Teknikk",
    "Styrke"
  ],
  "description": "Ferdigheitsnivå, ikkje obligatoriske veker. Øv 5–15 min med god pause og tilpassa belastning. PT godkjenner rørslekvalitet før neste steg. Kriteria er lokale, rettleiande sjekkpunkt, ikkje eksterne sertifiseringskrav. Faggrunnlag: CrossFit Education."
},
{
  "id": "snatch",
  "label": "Snatch · 5 steg",
  "source": "https://www.crossfit.com/essentials/the-power-of-progression-part-4-squat-snatch",
  "steps": [
    [
      "Overhead-posisjon",
      "Bruk pinne eller svært lett stong; tilpass djupn.",
      "Shoulder pass-through\nOverhead Squat",
      "Stabil, tolerert overhead-posisjon og kontrollert knebøy."
    ],
    [
      "Trekk og vending",
      "Øv stangbane og aktiv vending.",
      "Muscle Snatch",
      "5 kontrollerte repetisjonar med lett belastning."
    ],
    [
      "Mottak",
      "Øv trygg mottaksposisjon med lett belastning.",
      "Snatch Balance – teknikkdrill",
      "5 stabile mottak i avtalt djupn."
    ],
    [
      "Frå heng",
      "Set saman trekk og mottak.",
      "Hang Power Snatch",
      "5 jamne enkeltrepetisjonar utan jakt på vekt."
    ],
    [
      "Frå golvet",
      "Arbeid i den mottaksdjupna kunden meistrar; full snatch først ved eigna mobilitet og kontroll.",
      "Power Snatch\nSnatch – ved godkjend mottaksposisjon",
      "PT stadfestar 5 kontrollerte enkeltrepetisjonar i vald variant."
    ]
  ],
  "type": "progression",
  "weeks": 5,
  "frequency": 1,
  "focus": [
    "Teknikk",
    "Styrke"
  ],
  "description": "Ferdigheitsnivå, ikkje obligatoriske veker. Øv 5–15 min med god pause og tilpassa belastning. PT godkjenner rørslekvalitet før neste steg. Kriteria er lokale, rettleiande sjekkpunkt, ikkje eksterne sertifiseringskrav. Faggrunnlag: CrossFit Education."
},
{
  "id": "double-under",
  "label": "Double-under · 5 steg",
  "source": "https://www.crossfit.com/essentials/from-single-unders-to-double-unders",
  "steps": [
    [
      "Rytme utan tau",
      "Små, mjuke hopp; jamn rytme.",
      "Hopp på staden – utan tau",
      "20 sekund jamn, komfortabel rytme."
    ],
    [
      "Single-under",
      "Avslappa skuldrer, jamne handledd.",
      "Single Under",
      "20 samanhengande, kontrollerte hopp."
    ],
    [
      "Høgare hopp",
      "Øv rytme og høgd utan å jaga fart.",
      "Single Under – høgare hopp som drill",
      "10 jamne hopp med kontrollert landing."
    ],
    [
      "Første double-under",
      "Bland single-under og enkeltforsøk.",
      "Single Under\nDouble Under – enkeltforsøk",
      "3 vellukka enkeltforsøk med god pause."
    ],
    [
      "Samanhengande double-under",
      "Bygg små sett utan utmatting.",
      "Double Under",
      "5 samanhengande repetisjonar med kontrollert rytme."
    ]
  ],
  "type": "progression",
  "weeks": 5,
  "frequency": 1,
  "focus": [
    "Teknikk",
    "Styrke"
  ],
  "description": "Ferdigheitsnivå, ikkje obligatoriske veker. Øv 5–15 min med god pause og tilpassa belastning. PT godkjenner rørslekvalitet før neste steg. Kriteria er lokale, rettleiande sjekkpunkt, ikkje eksterne sertifiseringskrav. Faggrunnlag: CrossFit Education."
}
]

export function getPtFlowPreset(id) {
 const p = PT_FLOW_PRESETS.find(row => row.id === id)
 if (!p) return null
 return { draft: { title:p.label.split(' · ')[0], description:p.description, template_type:p.type, weeks:String(p.weeks), sessions_per_week:String(p.frequency), focus_areas:[...p.focus], session_titles:(p.titles||[]).join('\n') }, steps:p.steps?.map(([title,description,exercises,criteria])=>({title,description,exercises,criteria,wod_id:''}))||null }
}
