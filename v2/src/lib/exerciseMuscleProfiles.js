import {expansionExercise} from './strengthExpansion.js'
// Qualitative exercise-specific roles. Not measured muscle activation or training dose.
// References: ACSM 2026 resistance-training position stand; NSCA Clean Variations;
// ACE Clean and Jerk 2025; Vigotsky et al. 2022.
export const DETAILED_MUSCLE_LABELS={
  "chest": "Bryst",
  "frontDelts": "Framside skulder",
  "sideDelts": "Side skulder",
  "rearDelts": "Bakside skulder",
  "lats": "Breie ryggmuskel",
  "upperBack": "Øvre rygg",
  "lowerBack": "Ryggstrekkjarar",
  "biceps": "Biceps / albuebøy",
  "triceps": "Triceps",
  "forearms": "Underarm / grep",
  "abs": "Rette magemusklar",
  "obliques": "Skrå magemusklar",
  "glutes": "Sete",
  "abductors": "Hofteabduktorar",
  "adductors": "Innside lår",
  "quads": "Framside lår",
  "hamstrings": "Bakside lår",
  "calves": "Leggar",
  "hipFlexors": "Hoftebøyarar",
  "rotatorCuff": "Rotatormansjett"
}
export const EXERCISE_MUSCLE_PROFILES={
 "fr reverse lunges": {"mode":"strength","primary":["quads","glutes"],"secondary":["adductors","hamstrings"],"stabilizers":["abs","obliques","lowerBack","upperBack","abductors","frontDelts"]},
 // Exact functional-fitness movements, including names present in historical logs.
 "barbell reverse lunge": {"mode":"strength","primary":["quads","glutes"],"secondary":["adductors","hamstrings"],"stabilizers":["abductors","abs","obliques","lowerBack","upperBack"]},
 "cluster": {"mode":"mixed","primary":["quads","glutes","frontDelts","triceps"],"secondary":["hamstrings","calves","upperBack","adductors"],"stabilizers":["abs","obliques","lowerBack","forearms","rotatorCuff"]},
 "banded snatch deadlift": {"mode":"strength","primary":["glutes","quads","hamstrings"],"secondary":["upperBack","lowerBack"],"stabilizers":["abs","forearms","lats"]},
 "beinhev på benk bench leg raise": {"mode":"strength","primary":["hipFlexors","abs"],"secondary":[],"stabilizers":["obliques"]},
 "burpees over bar dbl hop": {"mode":"mixed","primary":["chest","triceps","quads","glutes"],"secondary":["calves","frontDelts"],"stabilizers":["abs","obliques"]},
 "kettlebell around the world": {"mode":"stability","primary":["obliques","abs","forearms"],"secondary":["frontDelts","upperBack"],"stabilizers":["rotatorCuff","lowerBack"]},
 "pendlay row": {"mode":"strength","primary":["lats","upperBack"],"secondary":["biceps","rearDelts"],"stabilizers":["abs","lowerBack","forearms","hamstrings"]},
 "reverse lunge": {"mode":"strength","primary":["quads","glutes"],"secondary":["adductors","hamstrings"],"stabilizers":["abductors","abs","obliques"]},
 "shuttle run": {"mode":"endurance","primary":["quads","glutes","calves"],"secondary":["hamstrings","hipFlexors"],"stabilizers":["abs","abductors","adductors"]},
 "shuttle run box jump": {"mode":"mixed","primary":["quads","glutes","calves"],"secondary":["hamstrings","hipFlexors"],"stabilizers":["abs","abductors"]},

 "air squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "back squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "goblet squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "front squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack",
   "upperBack"
  ]
 },
 "dumbbell front squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "kettlebell front rack squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "medicine ball bear hug squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "medicine ball squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "trx assisted squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "sit to stand": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "leg press": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 },
 "bulgarian split squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "walking lunge": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "dumbbell reverse lunge": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "kettlebell reverse lunge": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "medicine ball reverse lunge": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "trx reverse lunge": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "box step up": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "step up": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "dumbbell step up": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "dumbbell box step over": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "trx assisted pistol squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors",
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "overhead squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "frontDelts",
   "sideDelts",
   "upperBack",
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "deadlift": {
  "mode": "strength",
  "primary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "upperBack",
   "lats",
   "forearms",
   "abs",
   "obliques"
  ]
 },
 "kettlebell deadlift markløft": {
  "mode": "strength",
  "primary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "upperBack",
   "lats",
   "forearms",
   "abs",
   "obliques"
  ]
 },
 "kettlebell markløft": {
  "mode": "strength",
  "primary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "upperBack",
   "lats",
   "forearms",
   "abs",
   "obliques"
  ]
 },
 "markløft med manualar": {
  "mode": "strength",
  "primary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "upperBack",
   "lats",
   "forearms",
   "abs",
   "obliques"
  ]
 },
 "markløft med medisinball": {
  "mode": "strength",
  "primary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "upperBack",
   "lats",
   "forearms",
   "abs",
   "obliques"
  ]
 },
 "kettlebell deadlift": {
  "mode": "strength",
  "primary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "upperBack",
   "lats",
   "forearms",
   "abs",
   "obliques"
  ]
 },
 "romanian deadlift": {
  "mode": "strength",
  "primary": [
   "glutes",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "lats",
   "forearms",
   "abs"
  ]
 },
 "dumbbell romanian deadlift": {
  "mode": "strength",
  "primary": [
   "glutes",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "lats",
   "forearms",
   "abs"
  ]
 },
 "good morning": {
  "mode": "strength",
  "primary": [
   "glutes",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "lats",
   "forearms",
   "abs"
  ]
 },
 "kettlebell suitcase deadlift": {
  "mode": "strength",
  "primary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "lowerBack",
   "obliques",
   "abs",
   "forearms"
  ]
 },
 "glute bridge": {
  "mode": "strength",
  "primary": [
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "adductors"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "hip thrust": {
  "mode": "strength",
  "primary": [
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "adductors"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "trx hamstring curl": {
  "mode": "strength",
  "primary": [
   "hamstrings"
  ],
  "secondary": [
   "glutes"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "calf raise": {
  "mode": "strength",
  "primary": [
   "calves"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "bench press": {
  "mode": "strength",
  "primary": [
   "chest",
   "triceps"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "bench press manualar flat": {
  "mode": "strength",
  "primary": [
   "chest",
   "triceps"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "dumbbell floor press": {
  "mode": "strength",
  "primary": [
   "chest",
   "triceps"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "incline bench press manualar": {
  "mode": "strength",
  "primary": [
   "chest",
   "frontDelts",
   "triceps"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "incline bench press stong": {
  "mode": "strength",
  "primary": [
   "chest",
   "frontDelts",
   "triceps"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "incline dumbbell press": {
  "mode": "strength",
  "primary": [
   "chest",
   "frontDelts",
   "triceps"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "push up": {
  "mode": "strength",
  "primary": [
   "chest",
   "triceps"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "trx push up": {
  "mode": "strength",
  "primary": [
   "chest",
   "triceps"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "trx chest press": {
  "mode": "strength",
  "primary": [
   "chest",
   "triceps"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "dips": {
  "mode": "strength",
  "primary": [
   "chest",
   "triceps"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "strict press": {
  "mode": "strength",
  "primary": [
   "frontDelts",
   "sideDelts",
   "triceps"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques"
  ]
 },
 "dumbbell shoulder press": {
  "mode": "strength",
  "primary": [
   "frontDelts",
   "sideDelts",
   "triceps"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques"
  ]
 },
 "dumbbell arnold press": {
  "mode": "strength",
  "primary": [
   "frontDelts",
   "sideDelts",
   "triceps"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques"
  ]
 },
 "handstand push up": {
  "mode": "strength",
  "primary": [
   "frontDelts",
   "sideDelts",
   "triceps"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques"
  ]
 },
 "pike push up": {
  "mode": "strength",
  "primary": [
   "frontDelts",
   "sideDelts",
   "triceps"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques"
  ]
 },
 "dumbbell lateral raise": {
  "mode": "strength",
  "primary": [
   "sideDelts"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "cable lateral raise": {
  "mode": "strength",
  "primary": [
   "sideDelts"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "dumbbell front raise": {
  "mode": "strength",
  "primary": [
   "frontDelts"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "dumbbell upright row": {
  "mode": "strength",
  "primary": [
   "sideDelts",
   "upperBack"
  ],
  "secondary": [
   "biceps"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "dumbbell rear delt fly": {
  "mode": "strength",
  "primary": [
   "rearDelts",
   "upperBack"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "trx reverse fly": {
  "mode": "strength",
  "primary": [
   "rearDelts",
   "upperBack"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "band pull apart": {
  "mode": "strength",
  "primary": [
   "rearDelts",
   "upperBack"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "trx face pull": {
  "mode": "strength",
  "primary": [
   "upperBack",
   "rearDelts"
  ],
  "secondary": [
   "rotatorCuff"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "trx high row": {
  "mode": "strength",
  "primary": [
   "upperBack",
   "rearDelts"
  ],
  "secondary": [
   "rotatorCuff"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "trx y fly": {
  "mode": "strength",
  "primary": [
   "upperBack",
   "rearDelts"
  ],
  "secondary": [
   "sideDelts"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "barbell row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack",
   "biceps"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques"
  ]
 },
 "bent over row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack",
   "biceps"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques"
  ]
 },
 "chest supported dumbbell row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack",
   "biceps"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "forearms"
  ]
 },
 "dumbbell row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack",
   "biceps"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "obliques",
   "abs"
  ]
 },
 "one arm dumbbell row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack",
   "biceps"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "obliques",
   "abs"
  ]
 },
 "kettlebell single arm row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack",
   "biceps"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "obliques",
   "abs"
  ]
 },
 "ring row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack",
   "biceps"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "abs"
  ]
 },
 "trx row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack",
   "biceps"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "abs"
  ]
 },
 "pull up": {
  "mode": "strength",
  "primary": [
   "lats",
   "biceps"
  ],
  "secondary": [
   "upperBack",
   "rearDelts",
   "chest"
  ],
  "stabilizers": [
   "forearms",
   "abs",
   "rotatorCuff"
  ]
 },
 "strict pull up": {
  "mode": "strength",
  "primary": [
   "lats",
   "biceps"
  ],
  "secondary": [
   "upperBack",
   "rearDelts",
   "chest"
  ],
  "stabilizers": [
   "forearms",
   "abs",
   "rotatorCuff"
  ]
 },
 "chest to bar pull up": {
  "mode": "strength",
  "primary": [
   "lats",
   "biceps"
  ],
  "secondary": [
   "upperBack",
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "abs",
   "rotatorCuff"
  ]
 },
 "lat pulldown": {
  "mode": "strength",
  "primary": [
   "lats",
   "biceps"
  ],
  "secondary": [
   "upperBack",
   "rearDelts"
  ],
  "stabilizers": [
   "forearms",
   "abs",
   "rotatorCuff"
  ]
 },
 "chin up": {
  "mode": "strength",
  "primary": [
   "lats",
   "biceps"
  ],
  "secondary": [
   "upperBack",
   "rearDelts",
   "chest"
  ],
  "stabilizers": [
   "forearms",
   "abs",
   "rotatorCuff"
  ]
 },
 "dumbbell pullover": {
  "mode": "strength",
  "primary": [
   "lats"
  ],
  "secondary": [
   "chest",
   "triceps"
  ],
  "stabilizers": [
   "abs",
   "rotatorCuff"
  ]
 },
 "biceps curl": {
  "mode": "strength",
  "primary": [
   "biceps"
  ],
  "secondary": [
   "forearms"
  ],
  "stabilizers": []
 },
 "dumbbell biceps curl": {
  "mode": "strength",
  "primary": [
   "biceps"
  ],
  "secondary": [
   "forearms"
  ],
  "stabilizers": []
 },
 "ez bar biceps curl": {
  "mode": "strength",
  "primary": [
   "biceps"
  ],
  "secondary": [
   "forearms"
  ],
  "stabilizers": []
 },
 "barbell biceps curl": {
  "mode": "strength",
  "primary": [
   "biceps"
  ],
  "secondary": [
   "forearms"
  ],
  "stabilizers": []
 },
 "incline dumbbell biceps curl": {
  "mode": "strength",
  "primary": [
   "biceps"
  ],
  "secondary": [
   "forearms"
  ],
  "stabilizers": []
 },
 "alternating dumbbell biceps curl": {
  "mode": "strength",
  "primary": [
   "biceps"
  ],
  "secondary": [
   "forearms"
  ],
  "stabilizers": []
 },
 "preacher ez bar curl": {
  "mode": "strength",
  "primary": [
   "biceps"
  ],
  "secondary": [
   "forearms"
  ],
  "stabilizers": []
 },
 "trx biceps curl": {
  "mode": "strength",
  "primary": [
   "biceps"
  ],
  "secondary": [
   "forearms"
  ],
  "stabilizers": []
 },
 "hammer curl": {
  "mode": "strength",
  "primary": [
   "biceps",
   "forearms"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "dumbbell overhead triceps extension": {
  "mode": "strength",
  "primary": [
   "triceps"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "triceps pushdown": {
  "mode": "strength",
  "primary": [
   "triceps"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "ez bar skull crusher": {
  "mode": "strength",
  "primary": [
   "triceps"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "dumbbell skull crusher": {
  "mode": "strength",
  "primary": [
   "triceps"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "dumbbell triceps kickback": {
  "mode": "strength",
  "primary": [
   "triceps"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "overhead cable triceps extension": {
  "mode": "strength",
  "primary": [
   "triceps"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "trx triceps extension": {
  "mode": "strength",
  "primary": [
   "triceps"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "power clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques",
   "lats"
  ]
 },
 "hang power clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques",
   "lats"
  ]
 },
 "high hang clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques",
   "lats"
  ]
 },
 "kettlebell clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques",
   "lats"
  ]
 },
 "dumbbell hang clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques",
   "lats"
  ]
 },
 "medicine ball clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques",
   "lats"
  ]
 },
 "squat clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack",
   "adductors"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques"
  ]
 },
 "hang squat clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack",
   "adductors"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques"
  ]
 },
 "double dumbbell hang squat clean": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "upperBack",
   "adductors"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques"
  ]
 },
 "clean pull": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "hamstrings",
   "calves"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "lats"
  ]
 },
 "snatch pull": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "hamstrings",
   "calves"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "lats"
  ]
 },
 "kettlebell high pull": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "hamstrings",
   "calves"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "lats"
  ]
 },
 "clean high pull": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "hamstrings",
   "calves"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "lats"
  ]
 },
 "banded clean deadlift": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "hamstrings"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "obliques",
   "lats"
  ]
 },
 "power snatch": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "frontDelts",
   "sideDelts",
   "upperBack",
   "triceps"
  ],
  "stabilizers": [
   "rotatorCuff",
   "lowerBack",
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "snatch": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "frontDelts",
   "sideDelts",
   "upperBack",
   "triceps"
  ],
  "stabilizers": [
   "rotatorCuff",
   "lowerBack",
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "hang power snatch": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "frontDelts",
   "sideDelts",
   "upperBack",
   "triceps"
  ],
  "stabilizers": [
   "rotatorCuff",
   "lowerBack",
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "hang squat snatch": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "frontDelts",
   "sideDelts",
   "upperBack",
   "triceps"
  ],
  "stabilizers": [
   "rotatorCuff",
   "lowerBack",
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "high hang snatch": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "frontDelts",
   "sideDelts",
   "upperBack",
   "triceps"
  ],
  "stabilizers": [
   "rotatorCuff",
   "lowerBack",
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "kettlebell snatch": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "frontDelts",
   "sideDelts",
   "upperBack",
   "triceps"
  ],
  "stabilizers": [
   "rotatorCuff",
   "lowerBack",
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "dumbbell snatch": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings",
   "frontDelts",
   "sideDelts",
   "upperBack",
   "triceps"
  ],
  "stabilizers": [
   "rotatorCuff",
   "lowerBack",
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "push jerk": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves",
   "triceps",
   "frontDelts",
   "sideDelts"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "split jerk": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves",
   "triceps",
   "frontDelts",
   "sideDelts"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "power jerk": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves",
   "triceps",
   "frontDelts",
   "sideDelts"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "squat jerk": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves",
   "triceps",
   "frontDelts",
   "sideDelts"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "push press": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "frontDelts",
   "triceps"
  ],
  "secondary": [
   "calves",
   "sideDelts",
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "dumbbell push press": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "frontDelts",
   "triceps"
  ],
  "secondary": [
   "calves",
   "sideDelts",
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "kettlebell push press": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "frontDelts",
   "triceps"
  ],
  "secondary": [
   "calves",
   "sideDelts",
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "alternating dumbbell push jerk": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves",
   "triceps",
   "frontDelts",
   "sideDelts"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "clean and jerk": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves",
   "triceps"
  ],
  "secondary": [
   "hamstrings",
   "upperBack",
   "frontDelts",
   "sideDelts"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "rotatorCuff"
  ]
 },
 "kettlebell clean and press": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves",
   "triceps"
  ],
  "secondary": [
   "hamstrings",
   "upperBack",
   "frontDelts",
   "sideDelts"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs",
   "rotatorCuff"
  ]
 },
 "muscle clean": {
  "mode": "power",
  "primary": [
   "upperBack",
   "frontDelts"
  ],
  "secondary": [
   "biceps",
   "quads",
   "glutes"
  ],
  "stabilizers": [
   "forearms",
   "abs",
   "lowerBack"
  ]
 },
 "tall clean": {
  "mode": "technique",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "upperBack",
   "biceps"
  ],
  "stabilizers": [
   "forearms",
   "abs",
   "lowerBack"
  ]
 },
 "muscle snatch": {
  "mode": "power",
  "primary": [
   "upperBack",
   "frontDelts",
   "sideDelts",
   "triceps"
  ],
  "secondary": [
   "quads",
   "glutes"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "forearms"
  ]
 },
 "tall snatch": {
  "mode": "technique",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "upperBack",
   "frontDelts",
   "triceps"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "forearms"
  ]
 },
 "snatch balance": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "triceps",
   "frontDelts",
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "obliques",
   "lowerBack"
  ]
 },
 "kettlebell swing": {
  "mode": "power",
  "primary": [
   "glutes",
   "hamstrings"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs"
  ]
 },
 "kettlebell dead stop swing": {
  "mode": "power",
  "primary": [
   "glutes",
   "hamstrings"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs"
  ]
 },
 "kb swing": {
  "mode": "power",
  "primary": [
   "glutes",
   "hamstrings"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack",
   "abs"
  ]
 },
 "box jump": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "box jump over": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "broad jump": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "max broad jump": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "max broad jumps": {
  "mode": "power",
  "primary": [
   "quads",
   "glutes",
   "calves"
  ],
  "secondary": [
   "hamstrings"
  ],
  "stabilizers": [
   "abductors",
   "abs",
   "obliques"
  ]
 },
 "thruster": {
  "mode": "mixed",
  "primary": [
   "quads",
   "glutes",
   "frontDelts",
   "triceps"
  ],
  "secondary": [
   "calves",
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "dumbbell thruster": {
  "mode": "mixed",
  "primary": [
   "quads",
   "glutes",
   "frontDelts",
   "triceps"
  ],
  "secondary": [
   "calves",
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "kettlebell thruster": {
  "mode": "mixed",
  "primary": [
   "quads",
   "glutes",
   "frontDelts",
   "triceps"
  ],
  "secondary": [
   "calves",
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "wall ball shot": {
  "mode": "mixed",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "triceps",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "wall ball": {
  "mode": "mixed",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "triceps",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "burpee": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "burpee box jump over": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "burpee over dumbbell": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "bar facing burpee over barbell": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "lateral burpee over barbell": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "burpee over barbell": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "burpee broad jump": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "burpee to target": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes"
  ],
  "secondary": [
   "frontDelts",
   "calves"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "burpee pull up": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes",
   "lats",
   "biceps"
  ],
  "secondary": [
   "calves",
   "upperBack",
   "frontDelts"
  ],
  "stabilizers": [
   "forearms",
   "abs"
  ]
 },
 "devil press": {
  "mode": "mixed",
  "primary": [
   "quads",
   "glutes",
   "frontDelts",
   "triceps",
   "chest"
  ],
  "secondary": [
   "upperBack",
   "hamstrings"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "man maker": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "quads",
   "glutes",
   "lats",
   "upperBack",
   "frontDelts"
  ],
  "secondary": [
   "biceps"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "forearms"
  ]
 },
 "medicine ball slam": {
  "mode": "power",
  "primary": [
   "lats",
   "abs"
  ],
  "secondary": [
   "triceps",
   "frontDelts"
  ],
  "stabilizers": [
   "glutes",
   "quads",
   "obliques"
  ]
 },
 "bike erg": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "calves"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "bikeerg": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "calves"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "air bike": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "calves",
   "chest",
   "lats",
   "triceps",
   "biceps",
   "frontDelts"
  ],
  "stabilizers": [
   "abs",
   "forearms"
  ]
 },
 "assault bike": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "calves",
   "chest",
   "lats",
   "triceps",
   "biceps",
   "frontDelts"
  ],
  "stabilizers": [
   "abs",
   "forearms"
  ]
 },
 "cycling": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "calves"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "sykkel": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "calves"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "row": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes",
   "lats",
   "upperBack"
  ],
  "secondary": [
   "hamstrings",
   "biceps"
  ],
  "stabilizers": [
   "lowerBack",
   "forearms",
   "abs"
  ]
 },
 "row erg": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes",
   "lats",
   "upperBack"
  ],
  "secondary": [
   "hamstrings",
   "biceps"
  ],
  "stabilizers": [
   "lowerBack",
   "forearms",
   "abs"
  ]
 },
 "rowerg": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes",
   "lats",
   "upperBack"
  ],
  "secondary": [
   "hamstrings",
   "biceps"
  ],
  "stabilizers": [
   "lowerBack",
   "forearms",
   "abs"
  ]
 },
 "rowing": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes",
   "lats",
   "upperBack"
  ],
  "secondary": [
   "hamstrings",
   "biceps"
  ],
  "stabilizers": [
   "lowerBack",
   "forearms",
   "abs"
  ]
 },
 "roing": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes",
   "lats",
   "upperBack"
  ],
  "secondary": [
   "hamstrings",
   "biceps"
  ],
  "stabilizers": [
   "lowerBack",
   "forearms",
   "abs"
  ]
 },
 "romaskin": {
  "mode": "endurance",
  "primary": [
   "quads",
   "glutes",
   "lats",
   "upperBack"
  ],
  "secondary": [
   "hamstrings",
   "biceps"
  ],
  "stabilizers": [
   "lowerBack",
   "forearms",
   "abs"
  ]
 },
 "skierg": {
  "mode": "endurance",
  "primary": [
   "lats",
   "abs",
   "triceps"
  ],
  "secondary": [
   "glutes",
   "hamstrings",
   "hipFlexors",
   "quads",
   "upperBack",
   "calves"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack"
  ]
 },
 "ski erg": {
  "mode": "endurance",
  "primary": [
   "lats",
   "abs",
   "triceps"
  ],
  "secondary": [
   "glutes",
   "hamstrings",
   "hipFlexors",
   "quads",
   "upperBack",
   "calves"
  ],
  "stabilizers": [
   "forearms",
   "lowerBack"
  ]
 },
 "jogging": {
  "mode": "endurance",
  "primary": [
   "quads",
   "calves",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "hipFlexors"
  ],
  "stabilizers": [
   "abductors",
   "abs"
  ]
 },
 "run": {
  "mode": "endurance",
  "primary": [
   "quads",
   "calves",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "hipFlexors"
  ],
  "stabilizers": [
   "abductors",
   "abs"
  ]
 },
 "running": {
  "mode": "endurance",
  "primary": [
   "quads",
   "calves",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "hipFlexors"
  ],
  "stabilizers": [
   "abductors",
   "abs"
  ]
 },
 "løping": {
  "mode": "endurance",
  "primary": [
   "quads",
   "calves",
   "glutes"
  ],
  "secondary": [
   "hamstrings",
   "hipFlexors"
  ],
  "stabilizers": [
   "abductors",
   "abs"
  ]
 },
 "jump rope": {
  "mode": "endurance",
  "primary": [
   "calves"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "forearms",
   "abs"
  ]
 },
 "double under": {
  "mode": "endurance",
  "primary": [
   "calves"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "forearms",
   "abs"
  ]
 },
 "double unders": {
  "mode": "endurance",
  "primary": [
   "calves"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "forearms",
   "abs"
  ]
 },
 "single under": {
  "mode": "endurance",
  "primary": [
   "calves"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "forearms",
   "abs"
  ]
 },
 "single unders": {
  "mode": "endurance",
  "primary": [
   "calves"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "forearms",
   "abs"
  ]
 },
 "mountain climber": {
  "mode": "endurance",
  "primary": [
   "hipFlexors",
   "abs"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "frontDelts",
   "triceps",
   "obliques"
  ]
 },
 "trx mountain climber": {
  "mode": "endurance",
  "primary": [
   "hipFlexors",
   "abs"
  ],
  "secondary": [
   "quads"
  ],
  "stabilizers": [
   "frontDelts",
   "triceps",
   "obliques"
  ]
 },
 "plank": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "obliques"
  ],
  "stabilizers": [
   "frontDelts",
   "glutes",
   "quads"
  ]
 },
 "trx plank": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "obliques"
  ],
  "stabilizers": [
   "frontDelts",
   "glutes",
   "quads"
  ]
 },
 "trx body saw": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "obliques"
  ],
  "stabilizers": [
   "frontDelts",
   "glutes",
   "quads"
  ]
 },
 "hollow hold": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "obliques"
  ],
  "stabilizers": [
   "frontDelts",
   "glutes",
   "quads"
  ]
 },
 "pilates hundred": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "obliques"
  ],
  "stabilizers": [
   "frontDelts",
   "glutes",
   "quads"
  ]
 },
 "side plank": {
  "mode": "stability",
  "primary": [
   "obliques"
  ],
  "secondary": [
   "abductors",
   "abs"
  ],
  "stabilizers": [
   "frontDelts",
   "rotatorCuff"
  ]
 },
 "pilates side plank": {
  "mode": "stability",
  "primary": [
   "obliques"
  ],
  "secondary": [
   "abductors",
   "abs"
  ],
  "stabilizers": [
   "frontDelts",
   "rotatorCuff"
  ]
 },
 "ab wheel rollout": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "lats"
  ],
  "stabilizers": [
   "frontDelts",
   "obliques"
  ]
 },
 "standing ab wheel rollout": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "lats"
  ],
  "stabilizers": [
   "frontDelts",
   "obliques"
  ]
 },
 "barbell rollout": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "lats"
  ],
  "stabilizers": [
   "frontDelts",
   "obliques"
  ]
 },
 "trx fallout": {
  "mode": "stability",
  "primary": [
   "abs"
  ],
  "secondary": [
   "lats"
  ],
  "stabilizers": [
   "frontDelts",
   "obliques"
  ]
 },
 "trx pike": {
  "mode": "stability",
  "primary": [
   "abs",
   "hipFlexors"
  ],
  "secondary": [
   "obliques"
  ],
  "stabilizers": [
   "frontDelts"
  ]
 },
 "trx atomic push up": {
  "mode": "mixed",
  "primary": [
   "chest",
   "triceps",
   "abs",
   "hipFlexors"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "obliques"
  ]
 },
 "dead bug": {
  "mode": "stability",
  "primary": [
   "abs",
   "obliques"
  ],
  "secondary": [
   "hipFlexors"
  ],
  "stabilizers": []
 },
 "pilates double leg stretch": {
  "mode": "stability",
  "primary": [
   "abs",
   "obliques"
  ],
  "secondary": [
   "hipFlexors"
  ],
  "stabilizers": []
 },
 "pilates single leg stretch": {
  "mode": "stability",
  "primary": [
   "abs",
   "obliques"
  ],
  "secondary": [
   "hipFlexors"
  ],
  "stabilizers": []
 },
 "pilates criss cross": {
  "mode": "stability",
  "primary": [
   "abs",
   "obliques"
  ],
  "secondary": [
   "hipFlexors"
  ],
  "stabilizers": []
 },
 "sit up": {
  "mode": "strength",
  "primary": [
   "abs",
   "hipFlexors"
  ],
  "secondary": [
   "obliques"
  ],
  "stabilizers": []
 },
 "pilates roll up": {
  "mode": "strength",
  "primary": [
   "abs",
   "hipFlexors"
  ],
  "secondary": [
   "obliques"
  ],
  "stabilizers": []
 },
 "toes to bar": {
  "mode": "mixed",
  "primary": [
   "abs",
   "hipFlexors"
  ],
  "secondary": [
   "lats"
  ],
  "stabilizers": [
   "forearms",
   "upperBack",
   "rotatorCuff",
   "obliques"
  ]
 },
 "russian twist": {
  "mode": "strength",
  "primary": [
   "obliques"
  ],
  "secondary": [
   "abs"
  ],
  "stabilizers": [
   "hipFlexors"
  ]
 },
 "bird dog": {
  "mode": "stability",
  "primary": [
   "lowerBack",
   "glutes"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "pilates swimming": {
  "mode": "stability",
  "primary": [
   "lowerBack",
   "glutes"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "dead hang": {
  "mode": "stability",
  "primary": [
   "forearms"
  ],
  "secondary": [],
  "stabilizers": [
   "upperBack",
   "rotatorCuff"
  ]
 },
 "active hang": {
  "mode": "stability",
  "primary": [
   "forearms",
   "lats"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "flexed arm hang": {
  "mode": "stability",
  "primary": [
   "lats",
   "biceps",
   "forearms"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "farmer carry": {
  "mode": "stability",
  "primary": [
   "forearms"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "lowerBack",
   "abductors"
  ]
 },
 "farmers carry": {
  "mode": "stability",
  "primary": [
   "forearms"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "lowerBack",
   "abductors"
  ]
 },
 "farmer s carry": {
  "mode": "stability",
  "primary": [
   "forearms"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "lowerBack",
   "abductors"
  ]
 },
 "farmer s walk": {
  "mode": "stability",
  "primary": [
   "forearms"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "lowerBack",
   "abductors"
  ]
 },
 "wall sit": {
  "mode": "stability",
  "primary": [
   "quads"
  ],
  "secondary": [
   "glutes"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "quad set": {
  "mode": "stability",
  "primary": [
   "quads"
  ],
  "secondary": [
   "glutes"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "band external rotation": {
  "mode": "stability",
  "primary": [
   "rotatorCuff"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "scapular retraction": {
  "mode": "stability",
  "primary": [
   "upperBack"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "pilates clam": {
  "mode": "stability",
  "primary": [
   "abductors"
  ],
  "secondary": [
   "glutes"
  ],
  "stabilizers": [
   "obliques"
  ]
 },
 "pilates side kick": {
  "mode": "stability",
  "primary": [
   "abductors"
  ],
  "secondary": [
   "glutes"
  ],
  "stabilizers": [
   "obliques"
  ]
 },
 "pilates shoulder bridge": {
  "mode": "stability",
  "primary": [
   "glutes",
   "hamstrings"
  ],
  "secondary": [],
  "stabilizers": [
   "abs"
  ]
 },
 "kettlebell windmill": {
  "mode": "stability",
  "primary": [
   "obliques",
   "glutes"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "abductors"
  ]
 },
 "turkish get up": {
  "mode": "stability",
  "primary": [
   "obliques",
   "glutes"
  ],
  "secondary": [
   "frontDelts"
  ],
  "stabilizers": [
   "rotatorCuff",
   "abs",
   "abductors"
  ]
 },
 "pilates swan prep": {
  "mode": "stability",
  "primary": [
   "lowerBack"
  ],
  "secondary": [
   "glutes",
   "upperBack"
  ],
  "stabilizers": [
   "abs"
  ]
 },
 "ankle rocks": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "calf stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "cat cow": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "heel slide": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "hip flexor stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "pilates cat stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "pilates mermaid": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "pilates saw": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "pilates spine stretch forward": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "shoulder pass through": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "thoracic rotation": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "world greatest stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "i t y w": {
  "mode": "stability",
  "primary": [
   "upperBack",
   "rearDelts"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "wall slides": {
  "mode": "stability",
  "primary": [
   "upperBack"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "scapular push ups": {
  "mode": "stability",
  "primary": [
   "chest"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff",
   "abs"
  ]
 },
 "scapular pull ups": {
  "mode": "stability",
  "primary": [
   "lats",
   "upperBack"
  ],
  "secondary": [],
  "stabilizers": [
   "rotatorCuff",
   "forearms"
  ]
 },
 "open book": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "90 90 hip switches": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "hip cars": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "cossack squat": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "deep squat hold": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "jefferson curl": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "shoulder cars": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "wrist circles": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "wrist flexor stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "wrist extension stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "adductor rock back": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "half kneeling ankle dorsiflexion": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "child s pose": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "downward dog": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "low lunge": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "hamstring stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "pec doorway stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "lat stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "couch stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "pigeon stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "ityw rygghev": {
  "mode": "stability",
  "primary": [
   "upperBack",
   "lowerBack"
  ],
  "secondary": [
   "rearDelts"
  ],
  "stabilizers": [
   "rotatorCuff"
  ]
 },
 "thread the needle": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "world s greatest stretch": {
  "mode": "mobility",
  "primary": [],
  "secondary": [],
  "stabilizers": []
 },
 "banded lateral walk": {
  "mode": "stability",
  "primary": [
   "abductors",
   "glutes"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "single leg balance": {
  "mode": "stability",
  "primary": [
   "abductors"
  ],
  "secondary": [],
  "stabilizers": [
   "calves",
   "abs"
  ]
 },
 "single leg glute bridge": {
  "mode": "strength",
  "primary": [
   "glutes"
  ],
  "secondary": [
   "hamstrings"
  ],
  "stabilizers": [
   "abs",
   "obliques"
  ]
 },
 "pallof press": {
  "mode": "stability",
  "primary": [
   "obliques",
   "abs"
  ],
  "secondary": [],
  "stabilizers": []
 },
 "single leg rdl": {
  "mode": "strength",
  "primary": [
   "glutes",
   "hamstrings"
  ],
  "secondary": [],
  "stabilizers": [
   "abductors",
   "lowerBack",
   "abs"
  ]
 },
 "bear crawl": {
  "mode": "stability",
  "primary": [
   "frontDelts",
   "abs"
  ],
  "secondary": [
   "quads",
   "triceps"
  ],
  "stabilizers": [
   "obliques",
   "rotatorCuff"
  ]
 },
 "clean deadlift": {
  "mode": "strength",
  "primary": [
   "glutes",
   "quads",
   "hamstrings"
  ],
  "secondary": [
   "upperBack"
  ],
  "stabilizers": [
   "lowerBack",
   "abs",
   "forearms"
  ]
 },
 "hanging knees to chest": {
  "mode": "strength",
  "primary": [
   "abs",
   "hipFlexors"
  ],
  "secondary": [],
  "stabilizers": [
   "forearms",
   "lats"
  ]
 },
 "sumo deadlift high pull": {
  "mode": "mixed",
  "primary": [
   "glutes",
   "quads",
   "upperBack"
  ],
  "secondary": [
   "hamstrings",
   "sideDelts"
  ],
  "stabilizers": [
   "abs",
   "lowerBack",
   "forearms"
  ]
 },
 "landmine press": {
  "mode": "strength",
  "primary": [
   "frontDelts",
   "triceps"
  ],
  "secondary": [
   "chest"
  ],
  "stabilizers": [
   "abs",
   "obliques",
   "rotatorCuff"
  ]
 },
 "landmine row": {
  "mode": "strength",
  "primary": [
   "lats",
   "upperBack"
  ],
  "secondary": [
   "biceps",
   "rearDelts"
  ],
  "stabilizers": [
   "lowerBack",
   "abs"
  ]
 },
 "landmine squat": {
  "mode": "strength",
  "primary": [
   "quads",
   "glutes"
  ],
  "secondary": [
   "adductors"
  ],
  "stabilizers": [
   "abs",
   "lowerBack"
  ]
 }
}
export function normalizeExerciseMuscleName(value){return String(value||'').replace(/^\s*\d+\.\s*/,'').replace(/^\s*\d+\s*[×x]\s*/i,'').toLowerCase().replace(/[^a-z0-9æøå]+/g,' ').trim()}
// Exact reviewed synonyms only; do not infer anatomical profiles from loose substrings.
const PROFILE_ALIASES=Object.freeze({'fr reverse lunge':'fr reverse lunges','front rack reverse lunge':'fr reverse lunges','front rack reverse lunges':'fr reverse lunges','barbell front rack reverse lunge':'fr reverse lunges','barbell front rack reverse lunges':'fr reverse lunges','pull ups':'pull up','chin ups':'chin up','ring rows':'ring row','bikeerg':'bike erg','push ups':'push up','kb swing':'kettlebell swing','row erg':'row','rowerg':'row','rowing':'row','ski erg':'skierg','shuttle runs':'shuttle run','shuttle sprint':'shuttle run','db push press':'dumbbell push press','ddb push press':'dumbbell push press','db bent over row':'dumbbell row','ddb bent over row':'dumbbell row','burpees':'burpee','thrusters':'thruster','sit ups':'sit up','box jump overs':'box jump over','reverse lunges':'reverse lunge',benkpress:'bench press',rdl:'romanian deadlift',markløft:'deadlift',planke:'plank',roing:'row',romaskin:'row','br reverse lunge':'barbell reverse lunge','bb reverse lunge':'barbell reverse lunge','back rack reverse lunge':'barbell reverse lunge','barbell cluster':'cluster','squat clean thruster':'cluster'})
export function canonicalMuscleName(name){const key=normalizeExerciseMuscleName(name);return Object.hasOwn(PROFILE_ALIASES,key)?PROFILE_ALIASES[key]:key}
// Qualitative mobility target regions, never strength-activation classifications.
export const MOBILITY_TARGETS=Object.freeze({
 "ankle rocks": [
  "calves"
 ],
 "calf stretch": [
  "calves"
 ],
 "cat cow": [
  "lowerBack",
  "upperBack"
 ],
 "heel slide": [
  "quads",
  "hamstrings"
 ],
 "hip flexor stretch": [
  "hipFlexors"
 ],
 "pilates cat stretch": [
  "lowerBack",
  "upperBack"
 ],
 "pilates mermaid": [
  "obliques",
  "lats"
 ],
 "pilates saw": [
  "obliques",
  "hamstrings"
 ],
 "pilates spine stretch forward": [
  "lowerBack",
  "hamstrings"
 ],
 "shoulder pass through": [
  "chest",
  "frontDelts",
  "lats"
 ],
 "thoracic rotation": [
  "upperBack",
  "obliques"
 ],
 "world greatest stretch": [
  "hipFlexors",
  "adductors",
  "upperBack"
 ],
 "open book": [
  "upperBack",
  "chest"
 ],
 "90 90 hip switches": [
  "glutes",
  "abductors",
  "adductors"
 ],
 "hip cars": [
  "glutes",
  "hipFlexors",
  "adductors",
  "abductors"
 ],
 "cossack squat": [
  "adductors",
  "glutes",
  "calves"
 ],
 "deep squat hold": [
  "glutes",
  "adductors",
  "calves"
 ],
 "jefferson curl": [
  "hamstrings",
  "lowerBack"
 ],
 "shoulder cars": [
  "rotatorCuff",
  "frontDelts",
  "rearDelts"
 ],
 "wrist circles": [
  "forearms"
 ],
 "wrist flexor stretch": [
  "forearms"
 ],
 "wrist extension stretch": [
  "forearms"
 ],
 "adductor rock back": [
  "adductors"
 ],
 "half kneeling ankle dorsiflexion": [
  "calves"
 ],
 "child s pose": [
  "lats",
  "lowerBack"
 ],
 "downward dog": [
  "hamstrings",
  "calves",
  "lats"
 ],
 "low lunge": [
  "hipFlexors",
  "quads"
 ],
 "hamstring stretch": [
  "hamstrings"
 ],
 "pec doorway stretch": [
  "chest"
 ],
 "lat stretch": [
  "lats"
 ],
 "couch stretch": [
  "quads",
  "hipFlexors"
 ],
 "pigeon stretch": [
  "glutes",
  "abductors"
 ],
 "thread the needle": [
  "upperBack",
  "rearDelts"
 ],
 "world s greatest stretch": [
  "hipFlexors",
  "adductors",
  "upperBack"
 ]
})
const mobilityProfiles=new Map()
export function exerciseMuscleProfile(name){const key=canonicalMuscleName(name);const p=expansionExercise(name)?.profile||expansionExercise(key)?.profile||(Object.hasOwn(EXERCISE_MUSCLE_PROFILES,key)?EXERCISE_MUSCLE_PROFILES[key]:null)
 if(p?.mode!=='mobility')return p
 if(!mobilityProfiles.has(key))mobilityProfiles.set(key,Object.freeze({...p,mobilityTargets:MOBILITY_TARGETS[key]||[]}))
 return mobilityProfiles.get(key)
}


// Source-linked qualitative biomechanics, not measured activation percentages.
// Unlisted exercises retain provisional status; related names do not inherit citations by substring.
export const ANATOMY_SOURCES=Object.freeze({
 emg:{title:'Vigotsky et al. · Interpreting Signal Amplitudes in Surface EMG (2018)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC5758546/'},
 dose:{title:'ACSM · Resistance Training Prescription (2026)',url:'https://pubmed.ncbi.nlm.nih.gov/41843416/'},
 deadlift:{title:'Martín-Fuentes et al. · Deadlift variants, systematic review (2020)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC7046193/'},
 bench:{title:'Stastny et al. · Bench press EMG, systematic review (2017)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC5295722/'},
 squat:{title:'Gullett et al. · Front vs. back squat biomechanics (2009)',url:'https://pubmed.ncbi.nlm.nih.gov/19002072/'},
 overhead:{title:'Soriano et al. · Weightlifting overhead pressing derivatives (2019)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC6548056/'},
 row:{title:'Concept2 · RowErg technique and muscle roles',url:'https://www.concept2.com/training/articles/rowing-muscles-used'},
 lunge:{title:'Hoogenboom et al. · The Reverse Lunge (2024)',url:'https://scholarworks.gvsu.edu/oapsf_articles/189/'},
 ski:{title:'Concept2 · SkiErg technique and muscle roles',url:'https://www.concept2.nl/en/skierg/training/muscles-used'},
 pushup:{title:'Shoulder electromyography activity during push-up variations: a scoping review',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC9121296/'},
 swing:{title:'McGill & Marshall · Kettlebell swing, snatch and carry biomechanics (2012)',url:'https://pubmed.ncbi.nlm.nih.gov/21997449/'},
 swingKinetics:{title:'Effects of kettlebell mass on lower-body joint kinetics during a swing',url:'https://pubmed.ncbi.nlm.nih.gov/32131695/'},
 glute:{title:'Neto et al. · Gluteus maximus activation during strength exercises, systematic review (2020)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC7039033/'},
 core:{title:'Oliva-Lozano & Muyor · Core muscle activity, systematic review (2020)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC7345922/'},
 pullup:{title:'Youdas et al. · Pull-up and chin-up muscle activity (2010)',url:'https://pubmed.ncbi.nlm.nih.gov/21068680/'},
 invertedRow:{title:'Youdas et al. · Inverted row and spinal/shoulder stabilizers (2016)',url:'https://pubmed.ncbi.nlm.nih.gov/26422610/'},
 cycling:{title:'Lower-limb muscle function is influenced by changing mechanical demands in cycling (2021)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC7875501/'},
 cadence:{title:'Effect of Cycling Cadence on Neuromuscular Function: A Systematic Review (2021)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC8345521/'},
 rpe:{title:'Haddad et al. · Session-RPE method (2017)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC5673663/'}
})
const PROFILE_EVIDENCE=Object.freeze({
 'bench press':{source:'bench',actions:['Skulder: horisontal adduksjon','Olboge: ekstensjon'],work:'Dynamisk press og kontrollert senking',note:'Bryst og triceps er sentrale; skulderbidrag varierer med grep og teknikk.'},
 'deadlift':{source:'deadlift',actions:['Hofte: ekstensjon','Kne: ekstensjon','Rygg: stabilisering'],work:'Dynamisk hofte-/knearbeid; statisk ryggarbeid',note:'Ryggstrekkjarane kan vere sterkt aktive sjølv om dei er klassifiserte som stabiliserande.'},
 'romanian deadlift':{source:'deadlift',actions:['Hofte: ekstensjon','Kne: avgrensa rørsle','Rygg: stabilisering'],work:'Dynamisk hoftearbeid; kontrollert eksentrisk fase',note:'Ikkje same knearbeid som konvensjonelt markløft.'},
 'back squat':{source:'squat',actions:['Hofte og kne: ekstensjon','Ankel: rørsle og støtte','Rygg: stabilisering'],work:'Dynamisk fleirleddsarbeid',note:'Djupn, stongplassering og teknikk endrar mekaniske krav.'},
 'front squat':{source:'squat',actions:['Hofte og kne: ekstensjon','Ankel: rørsle og støtte','Overkropp: front rack'],work:'Dynamisk fleirleddsarbeid med statisk rack',note:'Front rack krev anna stabilisering enn back squat; ikkje faste belastningsprosentar.'},
 'strict press':{source:'overhead',actions:['Skulder: elevasjon','Olboge: ekstensjon'],work:'Dynamisk press utan tilsikta bein-drive',note:'Skil frå push press og jerk.'},
 'push press':{source:'overhead',actions:['Hofte, kne og ankel: drive','Skulder og olboge: press'],work:'Eksplosiv drive etter dip; dynamisk press',note:'Bein-drive overfører kraft til stonga; ikkje eit isolert skulderløft.'},
 'push jerk':{source:'overhead',actions:['Hofte, kne og ankel: drive','Skulder/olboge: mottak og støtte'],work:'Eksplosiv drive, mottak og stabilisering',note:'Mottak under stonga skil jerk frå push press.'},
 'split jerk':{source:'overhead',actions:['Hofte, kne og ankel: drive','Skulder/olboge: støtte','Bein: splitta mottak'],work:'Eksplosiv drive og stabilisering i splitta stilling',note:'Sidefordeling krev dokumentert frambein.'},
 'reverse lunge':{source:'lunge',actions:['Hofte og kne: dynamisk arbeid','Hofte: sideveis stabilisering'],work:'Eittbeinsdominert dynamisk arbeid med ulik rolle for fram- og bakbein',note:'Studien gjeld reverse lunge; ulike belastningar og sidefordeling er ikkje direkte målte i appen.'},
 'skierg':{source:'ski',actions:['Skulder: trekk','Olboge: ekstensjon','Hofte og kropp: fleksjon og retur'],work:'Syklisk kondisjonsarbeid med ulik rolle gjennom drag og retur',note:'Gjeld ståande dobbelttak. Sitjande og knelande variantar krev eiga klassifisering.'},
 'push up':{source:'pushup',actions:['Skulder: horisontal adduksjon','Olboge: ekstensjon','Skulderblad: dynamisk kontroll'],work:'Dynamisk press med statisk kroppsstabilisering',note:'Bryst og triceps er sentrale. Serratus anterior bidreg til skulderbladarbeid, men er ikkje ei separat gruppe i kartet. Handplassering endrar krava.'},
 'kettlebell swing':{source:'swing',additionalSources:['swingKinetics'],actions:['Hofte: eksplosiv ekstensjon','Kne: medverkande ekstensjon','Rygg: stabilisering'],work:'Ballistisk hoftearbeid og kontrollert retur',note:'Gjeld hoftehengsle-dominert swing. Overhead- og knebøydominante variantar kan ha andre krav.'},
 'box step up':{source:'glute',actions:['Hofte og kne: ekstensjon','Hofte: frontalplanstabilisering'],work:'Eittbeinsdominert dynamisk arbeid med kontrollert nedsteg',note:'Kjelda støttar særleg setemuskulaturen. Bokshøgd, fråspark og motstand påverkar arbeidsfordelinga.'},
 'step up':{source:'glute',actions:['Hofte og kne: ekstensjon','Hofte: frontalplanstabilisering'],work:'Eittbeinsdominert dynamisk arbeid',note:'Kjelda støttar setebidrag; ikkje alle muskelroller er direkte undersøkte.'},
 'hip thrust':{source:'glute',actions:['Hofte: ekstensjon','Kropp: stabilisering'],work:'Dynamisk hoftearbeid',note:'Kjelda støttar særleg gluteus maximus. Fotplassering og rørsleutslag påverkar sekundære roller.'},
 'plank':{source:'core',actions:['Rygg: motverke ekstensjon','Skulder og hofte: statisk støtte'],work:'Isometrisk kjernestabilisering',note:'Gjeld vanleg planke. Tid i posisjon er ikkje eit direkte mål på kraft eller utmatting.'},
 'side plank':{source:'core',actions:['Rygg: motverke sidebøy','Hofte og skulder: støtte'],work:'Isometrisk sideveis stabilisering',note:'Støtteside er ikkje dokumentert automatisk; ikkje fordel belastning mellom høgre og venstre.'},
 'pull up':{source:'pullup',actions:['Skulder: adduksjon og ekstensjon','Olboge: fleksjon','Skulderblad: kontroll'],work:'Dynamisk vertikalt trekk med statisk grep',note:'Studien samanliknar konvensjonell pull-up og chin-up. Gjeld kontrollert trekk, ikkje kipping eller butterfly.'},
 'strict pull up':{source:'pullup',actions:['Skulder: adduksjon og ekstensjon','Olboge: fleksjon'],work:'Kontrollert vertikalt trekk utan tilsikta bein-drive',note:'Kjelda støttar den konvensjonelle varianten. Ikkje overfør til kipping.'},
 'chin up':{source:'pullup',actions:['Skulder: ekstensjon og adduksjon','Olboge: fleksjon med supinert grep'],work:'Dynamisk vertikalt trekk',note:'Studien fann større biceps- og brystaktivitet i chin-up enn pull-up. Det seier ikkje kor stor muskelkraft den enkelte produserer.'},
 'ring row':{source:'invertedRow',actions:['Skulder: ekstensjon','Olboge: fleksjon','Skulderblad: retraksjon og kontroll'],work:'Horisontalt kroppsvektstrekk med statisk kroppsstabilisering',note:'Kjelda gjeld inverted row med kroppsvekt, ikkje direkte ringvarianten. Ringhøgd, kroppsvinkel og fri rotasjon endrar arbeidskrava.',scope:'related-variant'},
 'trx row':{source:'invertedRow',actions:['Skulder: ekstensjon','Olboge: fleksjon','Skulderblad: kontroll'],work:'Horisontalt kroppsvektstrekk med statisk kroppsstabilisering',note:'Kjelda gjeld inverted row, ikkje direkte TRX. Kroppsvinkel og grepsstilling påverkar belastninga.',scope:'related-variant'},
 'cycling':{source:'cycling',additionalSources:['cadence'],actions:['Hofte, kne og ankel: syklisk kraftproduksjon og retur'],work:'Syklisk uthaldsarbeid; muskelrolle varierer gjennom tråkket',note:'Motstand, kadens og kroppsstilling påverkar aktiveringsmønsteret. Ikkje faste prosentfordelingar.'},
 'bike erg':{source:'cycling',additionalSources:['cadence'],actions:['Hofte, kne og ankel: syklisk arbeid'],work:'Sykling på ergometer',note:'Kjeldene gjeld sykling på ergometer generelt; ikkje ei direkte samanlikning av merke/modellar. Skil frå air bike med aktiv armbruk.',scope:'related-variant'},
 'row':{source:'row',actions:['Kne og hofte: drive','Skulder og olboge: trekk','Rygg: kontroll'],work:'Syklisk kondisjonsarbeid, drive og retur',note:'Roergometer er ikkje styrkeøvinga barbell row. Belastninga varierer med fase og effekt.'}
})
export function exerciseAnatomyEvidence(name){
 const key=canonicalMuscleName(name),profile=exerciseMuscleProfile(name)
 if(!profile)return null
 const entry=Object.hasOwn(PROFILE_EVIDENCE,key)?PROFILE_EVIDENCE[key]:null
 return entry?{...entry,status:entry.scope==='related-variant'?'related-variant-evidence':'source-linked-qualitative',reference:ANATOMY_SOURCES[entry.source],references:[ANATOMY_SOURCES[entry.source],...(entry.additionalSources||[]).map(key=>ANATOMY_SOURCES[key])]}:{status:'provisional',source:null,actions:[],work:null,note:'Førebels kvalitativ klassifisering; individuell kjelderevisjon står att.',reference:null}
}
