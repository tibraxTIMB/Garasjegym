# HANDGELENK — H01 Uhrwerk
Isolated Garmin Connect IQ prototype for Fenix 7 Pro (fenix7pro). No production web changes.
Status: source only until Garmin compiler succeeds; physical watch acceptance required.
## Build for device
Install Garmin's official Connect IQ SDK Manager, accept license, download current SDK and Fenix 7 Pro device profile. Install Java and Monkey C VS Code extension. Open this folder and use Monkey C: Generate Developer Key (retain it privately), then Monkey C: Build for Device > fenix7pro. Copy resulting PRG to GARMIN/APPS over USB, safely eject. Start from activities. See https://developer.garmin.com/connect-iq/connect-iq-basics/your-first-app/
Alternatively from this folder with SDK on PATH:
```sh
monkeyc -f monkey.jungle -d fenix7pro -y /secure/path/developer_key.der -o Handgelenk.prg
```
Do not commit developer keys.
## Controls
UP/DOWN select or adjust; START confirms and starts/pauses/resumes. BACK/LAP registers AMRAP, For Time and stopwatch laps (2-second debounce), or while paused opens end confirmation. START confirms end. UP/DOWN toggles live timer/lap screen. Timed intervals automatically end. Three-second start delay. Latest completed timer saved locally only. This prototype does NOT include live session recovery, WOD download, exercises, Garmin FIT or GG result sync. It has not been compiled or device tested.
## Acceptance before use
AMRAP 1 min: verify 3-second start, laps, pause/resume, finish. EMOM 3 minutes with 45-second interval: four intervals. Tabata 8 x 20/10: four minutes including final rest. Check back/lap button mappings, fonts, vibration and timer accuracy on physical watch. Do not use for production training until verified.
