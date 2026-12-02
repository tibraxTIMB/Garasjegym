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
  },
  "9090hipswitches": {
    "category": "warmUp",
    "exerciseCode": 74,
    "exerciseName": "ninetyNinetyHipSwitch",
    "categoryCode": 31
  },
  "bandexternalrotation": {
    "category": "bandedExercises",
    "exerciseCode": 11,
    "exerciseName": "externalRotation",
    "categoryCode": 37
  },
  "bandedlateralwalk": {
    "category": "bandedExercises",
    "exerciseCode": 24,
    "exerciseName": "lateralBandWalks",
    "categoryCode": 37
  },
  "bearcrawl": {
    "category": "plank",
    "exerciseCode": 4,
    "exerciseName": "bearCrawl",
    "categoryCode": 19
  },
  "boxjumpover": {
    "category": "plyo",
    "exerciseCode": 34,
    "exerciseName": "boxJumpOvers",
    "categoryCode": 20
  },
  "burpeeboxjumpover": {
    "category": "totalBody",
    "exerciseCode": 19,
    "exerciseName": "burpeeBoxJumpOver",
    "categoryCode": 29
  },
  "catcow": {
    "category": "warmUp",
    "exerciseCode": 38,
    "exerciseName": "stretchCatCow",
    "categoryCode": 31
  },
  "childspose": {
    "category": "pose",
    "exerciseCode": 11,
    "exerciseName": "childs",
    "categoryCode": 36
  },
  "cleanandjerk": {
    "category": "olympicLift",
    "exerciseCode": 5,
    "exerciseName": "cleanAndJerk",
    "categoryCode": 18
  },
  "downwarddog": {
    "category": "pose",
    "exerciseCode": 21,
    "exerciseName": "downwardFacingDog",
    "categoryCode": 36
  },
  "dumbbellarnoldpress": {
    "category": "shoulderPress",
    "exerciseCode": 1,
    "exerciseName": "arnoldPress",
    "categoryCode": 24
  },
  "dumbbellboxstepover": {
    "category": "squat",
    "exerciseCode": 31,
    "exerciseName": "dumbbellStepover",
    "categoryCode": 28
  },
  "dumbbelloverheadtricepsextension": {
    "category": "tricepsExtension",
    "exerciseCode": 15,
    "exerciseName": "overheadDumbbellTricepsExtension",
    "categoryCode": 30
  },
  "dumbbellskullcrusher": {
    "category": "tricepsExtension",
    "exerciseCode": 7,
    "exerciseName": "dumbbellLyingTricepsExtension",
    "categoryCode": 30
  },
  "dumbbelltricepskickback": {
    "category": "tricepsExtension",
    "exerciseCode": 6,
    "exerciseName": "dumbbellKickback",
    "categoryCode": 30
  },
  "ezbarbicepscurl": {
    "category": "curl",
    "exerciseCode": 38,
    "exerciseName": "standingEzBarBicepsCurl",
    "categoryCode": 7
  },
  "ezbarskullcrusher": {
    "category": "tricepsExtension",
    "exerciseCode": 13,
    "exerciseName": "lyingEzBarTricepsExtension",
    "categoryCode": 30
  },
  "glutebridge": {
    "category": "hipRaise",
    "exerciseCode": 11,
    "exerciseName": "hipRaise",
    "categoryCode": 10
  },
  "hipthrust": {
    "category": "hipRaise",
    "exerciseCode": 1,
    "exerciseName": "barbellHipThrustWithBench",
    "categoryCode": 10
  },
  "jogging": {
    "category": "run",
    "exerciseCode": 2,
    "exerciseName": "jog",
    "categoryCode": 32
  },
  "kettlebellmarklft": {
    "category": "deadlift",
    "exerciseCode": 20,
    "exerciseName": "kettlebellDeadlift",
    "categoryCode": 8
  },
  "kettlebelldeadliftmarklft": {
    "category": "deadlift",
    "exerciseCode": 20,
    "exerciseName": "kettlebellDeadlift",
    "categoryCode": 8
  },
  "kettlebellsinglearmrow": {
    "category": "row",
    "exerciseCode": 9,
    "exerciseName": "kettlebellRow",
    "categoryCode": 23
  },
  "kettlebellsnatch": {
    "category": "olympicLift",
    "exerciseCode": 18,
    "exerciseName": "singleArmKettlebellSnatch",
    "categoryCode": 18
  },
  "latstretch": {
    "category": "warmUp",
    "exerciseCode": 46,
    "exerciseName": "stretchLat",
    "categoryCode": 31
  },
  "manmaker": {
    "category": "totalBody",
    "exerciseCode": 5,
    "exerciseName": "manMakers",
    "categoryCode": 29
  },
  "marklftmedmanualar": {
    "category": "deadlift",
    "exerciseCode": 2,
    "exerciseName": "dumbbellDeadlift",
    "categoryCode": 8
  },
  "overheadcabletricepsextension": {
    "category": "tricepsExtension",
    "exerciseCode": 5,
    "exerciseName": "cableOverheadTricepsExtension",
    "categoryCode": 30
  },
  "pigeonstretch": {
    "category": "warmUp",
    "exerciseCode": 59,
    "exerciseName": "stretchPigeonPose",
    "categoryCode": 31
  },
  "pilatescrisscross": {
    "category": "core",
    "exerciseCode": 53,
    "exerciseName": "crissCross",
    "categoryCode": 5
  },
  "pilatesdoublelegstretch": {
    "category": "core",
    "exerciseCode": 55,
    "exerciseName": "doubleLegStretch",
    "categoryCode": 5
  },
  "pilateshundred": {
    "category": "core",
    "exerciseCode": 72,
    "exerciseName": "theHundred",
    "categoryCode": 5
  },
  "pilatesrollup": {
    "category": "core",
    "exerciseCode": 61,
    "exerciseName": "rollUp",
    "categoryCode": 5
  },
  "pilatessaw": {
    "category": "move",
    "exerciseCode": 40,
    "exerciseName": "saw",
    "categoryCode": 35
  },
  "pilatessinglelegstretch": {
    "category": "core",
    "exerciseCode": 67,
    "exerciseName": "singleLegStretch",
    "categoryCode": 5
  },
  "pilatesspinestretchforward": {
    "category": "move",
    "exerciseCode": 48,
    "exerciseName": "spineStretchForward",
    "categoryCode": 35
  },
  "pilatesswimming": {
    "category": "core",
    "exerciseCode": 70,
    "exerciseName": "swimming",
    "categoryCode": 5
  },
  "pilatessideplank": {
    "category": "plank",
    "exerciseCode": 66,
    "exerciseName": "sidePlank",
    "categoryCode": 19
  },
  "singlelegglutebridge": {
    "category": "hipRaise",
    "exerciseCode": 30,
    "exerciseName": "singleLegHipRaise",
    "categoryCode": 10
  },
  "singlelegrdl": {
    "category": "deadlift",
    "exerciseCode": 14,
    "exerciseName": "singleLegRomanianDeadliftWithDumbbell",
    "categoryCode": 8
  },
  "strictpullup": {
    "category": "pullUp",
    "exerciseCode": 38,
    "exerciseName": "pullUp",
    "categoryCode": 21
  },
  "tricepspushdown": {
    "category": "tricepsExtension",
    "exerciseCode": 39,
    "exerciseName": "tricepsPressdown",
    "categoryCode": 30
  },
  "trxassistedpistolsquat": {
    "category": "suspension",
    "exerciseCode": 28,
    "exerciseName": "singleLegSquat",
    "categoryCode": 49
  },
  "trxassistedsquat": {
    "category": "suspension",
    "exerciseCode": 31,
    "exerciseName": "squat",
    "categoryCode": 49
  },
  "trxbicepscurl": {
    "category": "suspension",
    "exerciseCode": 3,
    "exerciseName": "curl",
    "categoryCode": 49
  },
  "trxchestpress": {
    "category": "suspension",
    "exerciseCode": 1,
    "exerciseName": "chestPress",
    "categoryCode": 49
  },
  "trxfacepull": {
    "category": "suspension",
    "exerciseCode": 5,
    "exerciseName": "facePull",
    "categoryCode": 49
  },
  "trxfallout": {
    "category": "suspension",
    "exerciseCode": 23,
    "exerciseName": "rollout",
    "categoryCode": 49
  },
  "trxhamstringcurl": {
    "category": "suspension",
    "exerciseCode": 7,
    "exerciseName": "hamstringCurl",
    "categoryCode": 49
  },
  "trxmountainclimber": {
    "category": "suspension",
    "exerciseCode": 14,
    "exerciseName": "mountainClimber",
    "categoryCode": 49
  },
  "trxpike": {
    "category": "suspension",
    "exerciseCode": 16,
    "exerciseName": "pike",
    "categoryCode": 49
  },
  "trxplank": {
    "category": "suspension",
    "exerciseCode": 17,
    "exerciseName": "plank",
    "categoryCode": 49
  },
  "trxpushup": {
    "category": "suspension",
    "exerciseCode": 20,
    "exerciseName": "pushUp",
    "categoryCode": 49
  },
  "trxrow": {
    "category": "suspension",
    "exerciseCode": 24,
    "exerciseName": "row",
    "categoryCode": 49
  },
  "trxtricepsextension": {
    "category": "suspension",
    "exerciseCode": 33,
    "exerciseName": "tricepPress",
    "categoryCode": 49
  },
  "trxyfly": {
    "category": "suspension",
    "exerciseCode": 34,
    "exerciseName": "yFly",
    "categoryCode": 49
  },
  "calfstretch": {
    "category": "warmUp",
    "exerciseCode": 37,
    "exerciseName": "stretchCalf",
    "categoryCode": 31
  },
  "wallballshot": {
    "category": "squat",
    "exerciseCode": 97,
    "exerciseName": "wallBallSquatAndPress",
    "categoryCode": 28
  },
  "wallsit": {
    "category": "squat",
    "exerciseCode": 20,
    "exerciseName": "bodyWeightWallSquat",
    "categoryCode": 28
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

export function buildGarminIndex(profile) {
  const types = profile?.types;
  if (!types?.exerciseCategory) throw new Error('Official Garmin FIT Profile.types required');
  const cats = Object.fromEntries(Object.entries(types.exerciseCategory).map(([code,name])=>[name,Number(code)]));
  const byName = new Map(), byPair = new Map();
  for(const [key,values] of Object.entries(types)) {
    if(!key.endsWith('ExerciseName')) continue;
    const category=key.slice(0,-12);
    if(!Object.hasOwn(cats,category)) continue;
    for(const [code,exerciseName] of Object.entries(values)) {
      const candidate={category,categoryCode:cats[category],exerciseName,exerciseCode:Number(code)};
      const name=normalize(exerciseName);
      byName.set(name,[...(byName.get(name)??[]),candidate]);
      byPair.set(category+'/'+exerciseName,candidate);
    }
  }
  return {byName,byPair};
}
export function resolveGarminExercise(ggExercise,index) {
  const key = normalize(ggExercise?.name);
  const stored = Object.hasOwn(aliases,key) ? aliases[key] : null;
  const explicit = stored && index ? index.byPair.get(stored.category+'/'+stored.exerciseName) : stored;
  const candidates = index ? (index.byName.get(key)??[]) : Object.hasOwn(names,key) ? names[key] : [];
  // All matches are review candidates, never approved automatically.
  // Similar names can represent different equipment, movement or technique.
  return {ggExerciseId:ggExercise?.id ?? null,ggName:ggExercise?.name ?? '',
    ggEquipment:ggExercise?.equipment ?? null,
    status:explicit?'alias_candidate':candidates.length===1?'name_candidate':candidates.length?'ambiguous':'unmapped',
    candidates:explicit?[{...explicit}]:candidates.map(x=>({...x})),approved:false};
}
export function mapCatalogue(exercises,profile) {
  const index=profile?buildGarminIndex(profile):undefined;
  return exercises.map(row=>resolveGarminExercise(row,index));
}
// Never guess missing exercise codes. No native strength SET writer is available here.
