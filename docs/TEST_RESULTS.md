# SkiRetro ’91 verification — Resort mobile UX

**Historical exact-build receipt.** The subsequent stationary-tilt / BREAK/UP patch changes the game bytes; its targeted verification is recorded in [STATIONARY_TILT.md](STATIONARY_TILT.md). Do not attribute the 259-check Node run or rendered Chrome results below to the newer bytes.

**8 December 2026 · Release candidate 1.0.0-rc.3**

**259 automated checks passed across all 17 regression files, plus the full 40-mission / 76-step content scan.** The exact runtime/native inputs were identical before and after the complete `npm test` run. A separate rendered Chrome review exercised the new launch flow, Resort play, Pause, route guidance, touch fallback and Settings sound preview.

This is a verified web update with explicit remaining iPhone release gates. No Swift binary, physical iPhone session or TestFlight build was produced in this environment.

## Exact build and publication

Published at [Play SkiRetro ’91](https://tevidentkemp-code.github.io/skiretro91/index.html?v=resort-ux-3).

- Public commit: [`6661c4af8c3b2528fc7cec253fd0519ad0ffcc36`](https://github.com/tevidentkemp-code/skiretro91/commit/6661c4af8c3b2528fc7cec253fd0519ad0ffcc36).
- [GitHub Pages run 48129207212](https://github.com/tevidentkemp-code/skiretro91/actions/runs/48129207212): completed successfully.
- Both the root URL and versioned play URL returned HTTP 200 with the exact tested game bytes. The served worker and manifest also matched their source hashes.
- Native/web build-input SHA-256: `6fbc9881d451017c3c6584e75d4b8909fbf54d855ffb63d94e1dae82d90f9b0a`.
- Captured verification-output SHA-256: `0e7b35d5e14171907c5f58d9e0e33a4ee0e5d8d2262deb8f16d00a4b664f2060`.

- Game source: `www/index.html`.
- Game SHA-256: `401a957c3390b1c57675b039da6fbddc8968d340ac617a91a5e999c54a019666`.
- Game bytes: 1,098,734.
- Original supplied source SHA-256: `e6f990591602d56bc6a97657ef18bc04a97f3f8b7af59bf807bd86438579772f`.
- Complete 23-file native/web input inventory: `docs/BUILD_FINGERPRINT.json`.
- Full captured output: `docs/verification-output.txt`.
- Machine-readable test, browser, publication and release-gate receipt: `docs/verification-report.json`.
- Reproduce from the project root with Node.js 18 or later: `npm test`. No package installation is needed.

## Automated results

| File | Passed checks | Scope |
| --- | ---: | --- |
| content.test.cjs | 17 | Original content/tuning declarations, maps, missions, art, music, equipment and source baseline |
| integration.test.cjs | 4 | Native/browser haptics, settings, start controls and paused mission restoration |
| interface.test.cjs | 58 | Overlay return, activity pause, one action per gesture, day closing, focus, touch cleanup and display coordinates |
| mobile-audio.test.cjs | 22 | Gesture unlock, mute/zero volume, suspended/interrupted/closed context recovery, race guards and bounded Settings preview |
| native-bridge.test.cjs | 8 | JavaScript embedded in the actual Swift host, save recovery ordering and future-save protection |
| native-motion.test.cjs | 7 | Native motion dispatch contract, four screen angles, stale samples and configuration guards |
| offline.test.cjs | 5 | Deployment cache isolation, QA-navigation protection, offline entry and unsuccessful-server fallback |
| physics.test.cjs | 17 | Generated lift exits, swept collisions, gate crossing, solid objects, jumps, timers and relocation |
| portrait.test.cjs | 12 | Canvas aspect, narrow virtual width, reflow preservation, zero-size guard and retained controls |
| progression.test.cjs | 22 | Mission identity, complete saves, reset, storage failure, all-world restoration and recovery |
| release.test.cjs | 2 | Missing/removed evidence, changed native inputs and changed archive bytes cannot pass release |
| resort-camera-navigation.test.cjs | 18 | Smooth render-only zoom, labels/culling, exact inverse tap projection, radar priority and snow guidance |
| resort-interface.test.cjs | 20 | Consolidated Pause, preserved activity handlers/timers, backpack/actions and compact-height layout budgets |
| startup.test.cjs | 14 | Arcade/modes/briefings/resorts, Continue, back/focus, stale actions, sound preference and reduced motion |
| tilt-layout.test.cjs | 4 | Four-action tilt layout and manual/non-ski/missing-sensor fallback |
| tilt.test.cjs | 29 | Direction math, permission, calibration, sensitivity, input priority, lifecycle and failure handling |
| mission-content.test.cjs | Content scan | 40 missions, 76 steps, 13 areas and four travel groups; no issues |

The 16 counted files total 259 checks; the seventeenth performs the content scan. All 17 processes exited successfully. The harness executes the production inline JavaScript using DOM, canvas, storage, audio, timer and sensor test doubles. Its native bridge checks execute embedded JavaScript and inspect native source/configuration; they do not execute Swift, UIKit, WebKit or the iOS filesystem.

## Preservation and integration

- All 157 protected original content/tuning declarations match the supplied baseline. The original three modes, 13 areas, 40 missions, equipment prices, music and pixel art remain present.
- All 83 generated lift arrivals across 13 areas and eight lift styles retain their safe exit and one-time reward checks. Other infrastructure remains collidable.
- Fixed-step skiing/collision checks pass at simulated 20, 30, 60 and 120 Hz display rates. The existing 60 Hz tuning is retained.
- Save/recovery checks cover generated worlds in all modes, activity references, wallet, mission progress/deadlines, interruptions, malformed saves and failed durable writes. The save format remains unchanged by this UX update.
- Resort camera zoom affects presentation only. World art, culling, HD labels and input hit tests use the same camera; non-Resort projection stays at its existing scale.
- Pause submenus retain the actual activity DOM nodes and handlers. Returning from Map/Jobs/Settings/Passport goes to Pause, then Resume returns to the underlying activity without advancing its timers.
- Title animation uses deterministic decorative positions rather than gameplay randomness. Reduced motion stops decorative animation and keeps the camera fixed. No new game engine, external artwork or runtime dependency was added.
- Audio preview has its own short allowance while paused; gameplay sounds/music keep their normal pause guard. Closing Settings, muting, zero volume, backgrounding and timeout cancel that preview. A stale button or late promise cannot replay it.

These checks found no regression in the tested behavior. They are not a guarantee about every possible play session.

## Rendered browser review

The root agent inspected the served candidate through a real Chrome browser using an exact-size same-origin iframe. The preview explicitly does not emulate iOS, motion sensors, native safe areas or touch hardware.

| Viewport | Observed result |
| --- | --- |
| 320 × 430 | Arcade START and Continue visible; mode/briefing screens scroll; Free Roam starts; Slalom reaches its start gate and runs after Ready/countdown. Resort map/clock/speed, route/toast and controls fit. Pause has a reachable sticky Resume action. |
| 390 × 664 | Resort canvas fills the entire 390 × 664 viewport. Earlier classic layout was 382 × 573 at x4/y58: 91 more CSS pixels of game height. Single Pause, 116px radar and 48px manual controls fit; bottom panels clear the thumb controls. |
| 430 × 739 | Resort cards and primary launch fit legibly. Kaprun direct selection starts stationary at 08:00. Canvas is 430 × 739 and document scroll width is 430. |
| 844 × 320 | Landscape fallback fits without a forced rotation screen; Pause, map, clock and controls remain accessible. Resizing preserves the current paused day. |
| 1200 × 800 | Resort retains the centered desktop game window and consolidated Pause presentation. Art, map, live stats and controls remain visible. Buttons were explicitly enabled for this mouse-driven viewport review. |

Additional observed flows:

- At 390 × 664, Settings and Map returned to Pause while the clock remained 08:16.
- Selecting LA MARINE on Map and resuming visibly drew faint green dots on the snow. The nearby radar and compass matched that target.
- Holding Tuck moved the skier; the live speed reached 21.4 m/s.
- Tilt setup with no sensor readings timed out to an actionable message and restored manual controls.
- Continue restored the saved Kaprun day at 08:29 after a page reload.
- START activated the browser audio engine. Test Sound reported a sent tone from launch Settings and from paused Resort Settings. Muting kept the test off. Returning to Pause after the test retained the 08:33 clock.
- Bounded error queries filtered to the game origin returned no game-origin errors. Unfiltered logs contained unrelated browser-extension metadata errors.

The exact final game was then rechecked at **320 × 430 and 390 × 664** using a versioned preview to avoid an earlier cached document. Settings opened at scrollTop 0; the sound sliders, toggles, touch-mode choices and Back measured 44px high without horizontal overflow. The sound test and return worked from launch and paused Resort Settings. The final Resort canvas remained exactly 390 × 664; the day stayed at 08:00 through Pause → Settings → Test Sound → Back. No game-origin error appeared in the bounded console query.

A final smoke check on the public root deployment verified START → Mode Select → Continue, restored the pre-update Val Thorens day at 08:36 with its 120 C wallet, opened Pause → Settings → Test Sound, returned with the clock unchanged, and went back to the arcade title with Continue retained. No game-origin console error appeared in the bounded query.

The machine-readable receipt distinguishes the broad staged review from the final targeted recheck and public smoke test. Visual review is separate from the automated layout calculations. No claim is made that the physical speaker was heard or that Chrome behavior establishes Safari behavior.

## Self-review fixes before publication

The implementation was split across interface, camera/navigation and mobile-audio agents, then reviewed together. Integration review caught and fixed the portrait card-grid override, world tap projection under camera zoom, activity-handler preservation when leaving Pause, long contextual-label fitting, offline QA-cache contamination risk, missing Settings sound-test UI, undersized Settings touch targets and an inherited Settings scroll offset. Independent source reviews found no remaining material blocker in their reviewed camera/input/pause/audio paths.

## Open iPhone and App Store gates

`node tools/release-gate.mjs` correctly returns `readyForSubmission: false`. Its exact outstanding items are recorded in `docs/verification-report.json`; no device evidence was marked passed.

Still required:

1. macOS/Xcode compilation, asset validation, real developer team/bundle identifier, signing and archive export.
2. Actual iPhone Safari/WKWebView rendering, safe areas/browser bars, Home Screen presentation and real multitouch behavior.
3. Physical motion permission, left/right sign, calibration comfort, latency and combined touch/tilt play.
4. Speaker/headphone output, silent switch, haptics, calls, lock/background and interruption recovery.
5. Native save recovery, installed upgrades and interrupted writes.
6. Frame times, memory, thermal/battery behavior and a sustained device session.
7. Final publisher/privacy/rights/age/pricing/territory decisions, support/privacy URLs, final-build screenshots and processed TestFlight installation before submission.

Follow `docs/RELEASE_CHECKLIST.md`, `docs/PORTRAIT_TILT.md` and `docs/RESORT_UX.md`. The project records now describe 52 tasks: 40 completed implementation/publication/preparation tasks and 12 open external decisions or native/device release tasks. The required HOW TO USE document and TASK / BUILD LOG / HANDOVER workbook are maintained alongside the source documentation.
