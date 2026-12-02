// EISENBRUECKE H11: isolated adapter; GG remains source of truth.
// Garmin FIT Profile 21.223.0Release, verified against official fit-javascript-sdk/src/profile.js.
// Static pairs are candidates, not proof of native SET support or semantic equivalence.
// No live catalogue rows, UUIDs, credentials, API calls, or mutations are stored here.
const normalize = value => String(value ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g,'');
const aliases = {
  "benchpress": {
    "category": "benchPress",
    "exerciseCode": 1,
    "exerciseName": "barbellBenchPress",
    "categoryCode": 0
  },
  "benchpressmanualarflat": {
    "category": "benchPress",
    "exerciseCode": 6,
    "exerciseName": "dumbbellBenchPress",
    "categoryCode": 0
  },
  "inclinebenchpressmanualar": {
    "category": "benchPress",
    "exerciseCode": 9,
    "exerciseName": "inclineDumbbellBenchPress",
    "categoryCode": 0
  },
  "inclinebenchpressstong": {
    "category": "benchPress",
    "exerciseCode": 8,
    "exerciseName": "inclineBarbellBenchPress",
    "categoryCode": 0
  },
  "inclinedumbbellpress": {
    "category": "benchPress",
    "exerciseCode": 9,
    "exerciseName": "inclineDumbbellBenchPress",
    "categoryCode": 0
  },
  "backsquat": {
    "category": "squat",
    "exerciseCode": 6,
    "exerciseName": "barbellBackSquat",
    "categoryCode": 28
  },
  "frontsquat": {
    "category": "squat",
    "exerciseCode": 8,
    "exerciseName": "barbellFrontSquat",
    "categoryCode": 28
  },
  "deadlift": {
    "category": "deadlift",
    "exerciseCode": 0,
    "exerciseName": "barbellDeadlift",
    "categoryCode": 8
  },
  "barbellrow": {
    "category": "row",
    "exerciseCode": 45,
    "exerciseName": "barbellRow",
    "categoryCode": 23
  },
  "bentoverrow": {
    "category": "row",
    "exerciseCode": 45,
    "exerciseName": "barbellRow",
    "categoryCode": 23
  },
  "snatch": {
    "category": "olympicLift",
    "exerciseCode": 9,
    "exerciseName": "barbellSnatch",
    "categoryCode": 18
  },
  "powersnatch": {
    "category": "olympicLift",
    "exerciseCode": 3,
    "exerciseName": "barbellPowerSnatch",
    "categoryCode": 18
  },
  "powerclean": {
    "category": "olympicLift",
    "exerciseCode": 2,
    "exerciseName": "barbellPowerClean",
    "categoryCode": 18
  },
  "hangpowerclean": {
    "category": "olympicLift",
    "exerciseCode": 0,
    "exerciseName": "barbellHangPowerClean",
    "categoryCode": 18
  },
  "hangpowersnatch": {
    "category": "olympicLift",
    "exerciseCode": 6,
    "exerciseName": "barbellHangPowerSnatch",
    "categoryCode": 18
  },
  "hangsquatclean": {
    "category": "olympicLift",
    "exerciseCode": 1,
    "exerciseName": "barbellHangSquatClean",
    "categoryCode": 18
  },
  "squatclean": {
    "category": "olympicLift",
    "exerciseCode": 4,
    "exerciseName": "barbellSquatClean",
    "categoryCode": 18
  },
  "hangsquatsnatch": {
    "category": "squat",
    "exerciseCode": 10,
    "exerciseName": "barbellHangSquatSnatch",
    "categoryCode": 28
  },
  "overheadsquat": {
    "category": "squat",
    "exerciseCode": 44,
    "exerciseName": "overheadSquat",
    "categoryCode": 28
  },
  "farmercarry": {
    "category": "carry",
    "exerciseCode": 7,
    "exerciseName": "farmersCarry",
    "categoryCode": 3
  },
  "row": {
    "category": "indoorRow",
    "exerciseCode": 0,
    "exerciseName": "rowingMachine",
    "categoryCode": 42
  },
  "bikeerg": {
    "category": "indoorBike",
    "exerciseCode": 3,
    "exerciseName": "stationaryBike",
    "categoryCode": 41
  },
  "deadbug": {
    "category": "hipStability",
    "exerciseCode": 1,
    "exerciseName": "deadBug",
    "categoryCode": 11
  },
  "pullup": {
    "category": "pullUp",
    "exerciseCode": 38,
    "exerciseName": "pullUp",
    "categoryCode": 21
  },
  "pushup": {
    "category": "pushUp",
    "exerciseCode": 77,
    "exerciseName": "pushUp",
    "categoryCode": 22
  },
  "plank": {
    "category": "plank",
    "exerciseCode": 43,
    "exerciseName": "plank",
    "categoryCode": 19
  },
  "sideplank": {
    "category": "plank",
    "exerciseCode": 66,
    "exerciseName": "sidePlank",
    "categoryCode": 19
  },
  "situp": {
    "category": "sitUp",
    "exerciseCode": 37,
    "exerciseName": "sitUp",
    "categoryCode": 27
  },
  "mountainclimber": {
    "category": "plank",
    "exerciseCode": 34,
    "exerciseName": "mountainClimber",
    "categoryCode": 19
  },
  "russiantwist": {
    "category": "core",
    "exerciseCode": 46,
    "exerciseName": "russianTwist",
    "categoryCode": 5
  },
  "hammercurl": {
    "category": "curl",
    "exerciseCode": 16,
    "exerciseName": "dumbbellHammerCurl",
    "categoryCode": 7
  },
  "boxstepup": {
    "category": "squat",
    "exerciseCode": 66,
    "exerciseName": "stepUp",
    "categoryCode": 28
  },
  "singleunder": {
    "category": "cardio",
    "exerciseCode": 6,
    "exerciseName": "jumpRope",
    "categoryCode": 2
  },
  "bandpullapart": {
    "category": "bandedExercises",
    "exerciseCode": 32,
    "exerciseName": "pullApart",
    "categoryCode": 37
  },
  "lateralburpeeoverbarbell": {
    "category": "totalBody",
    "exerciseCode": 17,
    "exerciseName": "lateralBarbellBurpee",
    "categoryCode": 29
  }
};
const names = {
  "airsquat": [
    {
      "category": "squat",
      "exerciseCode": 100,
      "exerciseName": "airSquat",
      "categoryCode": 28
    }
  ],
  "backsquat": [
    {
      "category": "sandbag",
      "exerciseCode": 1,
      "exerciseName": "backSquat",
      "categoryCode": 44
    }
  ],
  "bandexternalrotation": [
    {
      "category": "shoulderStability",
      "exerciseCode": 1,
      "exerciseName": "bandExternalRotation",
      "categoryCode": 25
    }
  ],
  "barbellrow": [
    {
      "category": "row",
      "exerciseCode": 45,
      "exerciseName": "barbellRow",
      "categoryCode": 23
    }
  ],
  "boxjump": [
    {
      "category": "plyo",
      "exerciseCode": 33,
      "exerciseName": "boxJump",
      "categoryCode": 20
    }
  ],
  "burpee": [
    {
      "category": "totalBody",
      "exerciseCode": 0,
      "exerciseName": "burpee",
      "categoryCode": 29
    }
  ],
  "burpeeboxjumpover": [
    {
      "category": "totalBody",
      "exerciseCode": 19,
      "exerciseName": "burpeeBoxJumpOver",
      "categoryCode": 29
    }
  ],
  "catcow": [
    {
      "category": "core",
      "exerciseCode": 51,
      "exerciseName": "catCow",
      "categoryCode": 5
    }
  ],
  "chestsupporteddumbbellrow": [
    {
      "category": "row",
      "exerciseCode": 40,
      "exerciseName": "chestSupportedDumbbellRow",
      "categoryCode": 23
    }
  ],
  "cleanandjerk": [
    {
      "category": "olympicLift",
      "exerciseCode": 5,
      "exerciseName": "cleanAndJerk",
      "categoryCode": 18
    }
  ],
  "deadbug": [
    {
      "category": "hipStability",
      "exerciseCode": 1,
      "exerciseName": "deadBug",
      "categoryCode": 11
    },
    {
      "category": "bandedExercises",
      "exerciseCode": 8,
      "exerciseName": "deadbug",
      "categoryCode": 37
    }
  ],
  "deadlift": [
    {
      "category": "bandedExercises",
      "exerciseCode": 9,
      "exerciseName": "deadlift",
      "categoryCode": 37
    }
  ],
  "doubleunder": [
    {
      "category": "cardio",
      "exerciseCode": 4,
      "exerciseName": "doubleUnder",
      "categoryCode": 2
    }
  ],
  "dumbbellfloorpress": [
    {
      "category": "benchPress",
      "exerciseCode": 7,
      "exerciseName": "dumbbellFloorPress",
      "categoryCode": 0
    }
  ],
  "dumbbellfrontsquat": [
    {
      "category": "squat",
      "exerciseCode": 27,
      "exerciseName": "dumbbellFrontSquat",
      "categoryCode": 28
    }
  ],
  "dumbbelllateralraise": [
    {
      "category": "lateralRaise",
      "exerciseCode": 34,
      "exerciseName": "dumbbellLateralRaise",
      "categoryCode": 14
    }
  ],
  "dumbbellpushpress": [
    {
      "category": "shoulderPress",
      "exerciseCode": 8,
      "exerciseName": "dumbbellPushPress",
      "categoryCode": 24
    }
  ],
  "dumbbellreverselunge": [
    {
      "category": "lunge",
      "exerciseCode": 82,
      "exerciseName": "dumbbellReverseLunge",
      "categoryCode": 17
    }
  ],
  "dumbbellrow": [
    {
      "category": "row",
      "exerciseCode": 2,
      "exerciseName": "dumbbellRow",
      "categoryCode": 23
    }
  ],
  "dumbbellshoulderpress": [
    {
      "category": "shoulderPress",
      "exerciseCode": 24,
      "exerciseName": "dumbbellShoulderPress",
      "categoryCode": 24
    }
  ],
  "dumbbellsnatch": [
    {
      "category": "olympicLift",
      "exerciseCode": 25,
      "exerciseName": "dumbbellSnatch",
      "categoryCode": 18
    }
  ],
  "dumbbellstepup": [
    {
      "category": "squat",
      "exerciseCode": 32,
      "exerciseName": "dumbbellStepUp",
      "categoryCode": 28
    }
  ],
  "frontsquat": [
    {
      "category": "sandbag",
      "exerciseCode": 8,
      "exerciseName": "frontSquat",
      "categoryCode": 44
    }
  ],
  "glutebridge": [
    {
      "category": "bandedExercises",
      "exerciseCode": 17,
      "exerciseName": "gluteBridge",
      "categoryCode": 37
    },
    {
      "category": "suspension",
      "exerciseCode": 6,
      "exerciseName": "gluteBridge",
      "categoryCode": 49
    }
  ],
  "gobletsquat": [
    {
      "category": "squat",
      "exerciseCode": 37,
      "exerciseName": "gobletSquat",
      "categoryCode": 28
    }
  ],
  "handstandpushup": [
    {
      "category": "pushUp",
      "exerciseCode": 25,
      "exerciseName": "handstandPushUp",
      "categoryCode": 22
    }
  ],
  "jumprope": [
    {
      "category": "cardio",
      "exerciseCode": 6,
      "exerciseName": "jumpRope",
      "categoryCode": 2
    }
  ],
  "kettlebellswing": [
    {
      "category": "hipRaise",
      "exerciseCode": 23,
      "exerciseName": "kettlebellSwing",
      "categoryCode": 10
    }
  ],
  "kettlebellwindmill": [
    {
      "category": "core",
      "exerciseCode": 17,
      "exerciseName": "kettlebellWindmill",
      "categoryCode": 5
    }
  ],
  "latpulldown": [
    {
      "category": "pullUp",
      "exerciseCode": 13,
      "exerciseName": "latPulldown",
      "categoryCode": 21
    }
  ],
  "legpress": [
    {
      "category": "squat",
      "exerciseCode": 0,
      "exerciseName": "legPress",
      "categoryCode": 28
    }
  ],
  "medicineballclean": [
    {
      "category": "olympicLift",
      "exerciseCode": 26,
      "exerciseName": "medicineBallClean",
      "categoryCode": 18
    }
  ],
  "medicineballslam": [
    {
      "category": "plyo",
      "exerciseCode": 25,
      "exerciseName": "medicineBallSlam",
      "categoryCode": 20
    }
  ],
  "medicineballsquat": [
    {
      "category": "squat",
      "exerciseCode": 95,
      "exerciseName": "medicineBallSquat",
      "categoryCode": 28
    }
  ],
  "mountainclimber": [
    {
      "category": "plank",
      "exerciseCode": 34,
      "exerciseName": "mountainClimber",
      "categoryCode": 19
    },
    {
      "category": "suspension",
      "exerciseCode": 14,
      "exerciseName": "mountainClimber",
      "categoryCode": 49
    }
  ],
  "overheadsquat": [
    {
      "category": "squat",
      "exerciseCode": 44,
      "exerciseName": "overheadSquat",
      "categoryCode": 28
    }
  ],
  "plank": [
    {
      "category": "plank",
      "exerciseCode": 43,
      "exerciseName": "plank",
      "categoryCode": 19
    },
    {
      "category": "pose",
      "exerciseCode": 47,
      "exerciseName": "plank",
      "categoryCode": 36
    },
    {
      "category": "bandedExercises",
      "exerciseCode": 31,
      "exerciseName": "plank",
      "categoryCode": 37
    },
    {
      "category": "suspension",
      "exerciseCode": 17,
      "exerciseName": "plank",
      "categoryCode": 49
    }
  ],
  "pullup": [
    {
      "category": "pullUp",
      "exerciseCode": 38,
      "exerciseName": "pullUp",
      "categoryCode": 21
    },
    {
      "category": "suspension",
      "exerciseCode": 19,
      "exerciseName": "pullUp",
      "categoryCode": 49
    }
  ],
  "pushjerk": [
    {
      "category": "olympicLift",
      "exerciseCode": 15,
      "exerciseName": "pushJerk",
      "categoryCode": 18
    }
  ],
  "pushup": [
    {
      "category": "pushUp",
      "exerciseCode": 77,
      "exerciseName": "pushUp",
      "categoryCode": 22
    },
    {
      "category": "suspension",
      "exerciseCode": 20,
      "exerciseName": "pushUp",
      "categoryCode": 49
    }
  ],
  "ringrow": [
    {
      "category": "row",
      "exerciseCode": 44,
      "exerciseName": "ringRow",
      "categoryCode": 23
    }
  ],
  "romaniandeadlift": [
    {
      "category": "deadlift",
      "exerciseCode": 23,
      "exerciseName": "romanianDeadlift",
      "categoryCode": 8
    }
  ],
  "row": [
    {
      "category": "row",
      "exerciseCode": 36,
      "exerciseName": "row",
      "categoryCode": 23
    },
    {
      "category": "bandedExercises",
      "exerciseCode": 35,
      "exerciseName": "row",
      "categoryCode": 37
    },
    {
      "category": "sandbag",
      "exerciseCode": 13,
      "exerciseName": "row",
      "categoryCode": 44
    },
    {
      "category": "sled",
      "exerciseCode": 5,
      "exerciseName": "row",
      "categoryCode": 45
    },
    {
      "category": "suspension",
      "exerciseCode": 24,
      "exerciseName": "row",
      "categoryCode": 49
    }
  ],
  "russiantwist": [
    {
      "category": "core",
      "exerciseCode": 46,
      "exerciseName": "russianTwist",
      "categoryCode": 5
    },
    {
      "category": "sandbag",
      "exerciseCode": 14,
      "exerciseName": "russianTwist",
      "categoryCode": 44
    }
  ],
  "scapularretraction": [
    {
      "category": "shrug",
      "exerciseCode": 11,
      "exerciseName": "scapularRetraction",
      "categoryCode": 26
    }
  ],
  "sideplank": [
    {
      "category": "plank",
      "exerciseCode": 66,
      "exerciseName": "sidePlank",
      "categoryCode": 19
    },
    {
      "category": "pose",
      "exerciseCode": 60,
      "exerciseName": "sidePlank",
      "categoryCode": 36
    },
    {
      "category": "suspension",
      "exerciseCode": 26,
      "exerciseName": "sidePlank",
      "categoryCode": 49
    }
  ],
  "situp": [
    {
      "category": "sitUp",
      "exerciseCode": 37,
      "exerciseName": "sitUp",
      "categoryCode": 27
    },
    {
      "category": "suspension",
      "exerciseCode": 29,
      "exerciseName": "sitUp",
      "categoryCode": 49
    }
  ],
  "snatch": [
    {
      "category": "olympicLift",
      "exerciseCode": 28,
      "exerciseName": "snatch",
      "categoryCode": 18
    }
  ],
  "stepup": [
    {
      "category": "squat",
      "exerciseCode": 66,
      "exerciseName": "stepUp",
      "categoryCode": 28
    }
  ],
  "strictpress": [
    {
      "category": "shoulderPress",
      "exerciseCode": 27,
      "exerciseName": "strictPress",
      "categoryCode": 24
    }
  ],
  "thoracicrotation": [
    {
      "category": "warmUp",
      "exerciseCode": 24,
      "exerciseName": "thoracicRotation",
      "categoryCode": 31
    }
  ],
  "toestobar": [
    {
      "category": "crunch",
      "exerciseCode": 81,
      "exerciseName": "toesToBar",
      "categoryCode": 6
    }
  ],
  "turkishgetup": [
    {
      "category": "core",
      "exerciseCode": 89,
      "exerciseName": "turkishGetUp",
      "categoryCode": 5
    }
  ],
  "walkinglunge": [
    {
      "category": "lunge",
      "exerciseCode": 78,
      "exerciseName": "walkingLunge",
      "categoryCode": 17
    }
  ]
};
export function resolveGarminExercise(ggExercise) {
  const key = normalize(ggExercise?.name);
  const explicit = Object.hasOwn(aliases,key) ? aliases[key] : null;
  const candidates = Object.hasOwn(names,key) ? names[key] : [];
  // The same name may have differing equipment, technique or movement intent.
  // Preserve GG identity; require review before using a candidate for native export.
  return {ggExerciseId:ggExercise?.id ?? null, ggName:ggExercise?.name ?? '',
    ggEquipment:ggExercise?.equipment ?? null, status:explicit?'alias_candidate':candidates.length===1?'name_candidate':candidates.length?'ambiguous':'unmapped',
    candidates:explicit?[{...explicit}]:candidates.map(x=>({...x})), approved:false};
}
export function mapCatalogue(exercises) { return exercises.map(resolveGarminExercise); }
// Never guess missing exercise codes. No native strength SET writer is available here.
