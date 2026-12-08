# SkiRetro ’91 verification results — current classic tilt revision

8 December 2026: 45 targeted checks passed using the repository's actual JavaScript and harness inside an isolated JS adapter (12 portrait, 29 tilt, 4 new tilt-layout tests). The prior 176-check Node run and rendered browser review belong to the superseded candidate. Full Node suite, rendered browser review for this exact revision, native compilation and physical iPhone verification remain open.

- Web commit: `a1dc9c239804a2375cf8569f1d6afa9dc80275f0`
- Pages run: `47955497259` succeeded.
- Game SHA-256: `01fdae19c926f35b5f3591af13905c8e6c57f060e272912affbe71d74fad4279`
- Build-input SHA-256: `e24d2fdf8b50e0eebabaaa47d254ec6d04ad90d454a58be6e25fbcc26fb1c043`
- Layout: The classic pre-portrait-update menu, minimap and full HUD are restored, with safe-area sizing, corrected canvas aspect ratio and no forced landscape prompt. While tilt is enabled, calibrated and skiing, Jump sits at bottom left; Brake, Plow and Tuck stack top-to-bottom at bottom right. Manual left/right buttons and canvas steering are disabled in this layout. Turning Tilt off, failed/unavailable motion or non-ski modes restore the original directional controls. Stopped side steps require Tilt off or a keyboard.

## Historical results — superseded portrait-grid candidate


**8 December 2026 — 176 automated regression checks passed, plus the full mission-content scan: 11/11 test files passed.** The scan found no issues across 40 missions and 76 steps. This is the portrait and tilt source candidate, version `1.0.0-rc.2`. Native compilation and physical iPhone release checks remain open.

## Tested build

- Game source: `www/index.html`
- Game SHA-256: `79bdc16690f3285e5feedb2868931344a1227bd9c30e064cc9a65339493f662a`
- Native/web build-input SHA-256: `b3398915db0902f72df916d91e451cc72e13794fc121d9610677e2e41a182ac9`
- Original source SHA-256: `e6f990591602d56bc6a97657ef18bc04a97f3f8b7af59bf807bd86438579772f`
- Reproduce: `npm test` with Node.js 18 or later, from the project root.
- Full output: `docs/verification-output.txt`. Machine-readable receipt: `docs/verification-report.json`.
- Complete native/web input inventory: `docs/BUILD_FINGERPRINT.json`.
- The 23 runtime/native input fingerprints were identical immediately before and after the full test run. All test processes exited successfully. The captured output includes the environment's non-fatal npm proxy-configuration warning.

## Results

| File | Passed checks | Scope |
| --- | ---: | --- |
| content.test.cjs | 17 | Unchanged original source; maps, missions, sprites, music, equipment and tuning definitions |
| integration.test.cjs | 4 | Native/browser haptics, disabled settings, quick-start controls, paused mission save/restore |
| interface.test.cjs | 58 | Overlay return, single actions, activity pause, day closing, touch cleanup, focus, display-coordinate calculations and render work |
| native-bridge.test.cjs | 8 | Actual JavaScript extracted from the Swift host: one suspend capture, explicit resume, valid-primary recovery and future-save protection |
| native-motion.test.cjs | 7 | Actual native motion-event JavaScript, four screen-angle fixtures, stale delivery rejection, status contract and native source/configuration guards |
| physics.test.cjs | 17 | Every generated lift arrival, collision sweeps, gates, repeat solid obstacles, jump/invulnerability, hazard timers and relocation boundaries |
| portrait.test.cjs | 12 | Square-pixel canvas calculations, original large-screen sizing, reflow preservation, zero-size guard, expandable HUD and retained controls |
| progression.test.cjs | 22 | Mission identity, full reset, atomic saves, storage failure, all-world restoration, native imports and recovery |
| release.test.cjs | 2 | Release gate rejects missing evidence, removed requirements, changed native inputs and changed archive bytes |
| tilt.test.cjs | 29 | Direction math, permission/cancellation, calibration, sensitivity, touch priority, original physics interactions, lifecycle, rotation and failure fallback |
| mission-content.test.cjs | Full content scan | 40 missions, 76 steps, 13 areas, four travel groups; no reference/content issues |

The ten counted regression files total 176 checks: the existing 128 plus 12 portrait, 29 tilt and 7 native motion checks. The eleventh file performs the mission-content scan. All eleven files completed successfully in the final captured run.

## Preservation and behavioural evidence

- All 157 protected original content/tuning declarations match the supplied game. The three modes, 13 areas, 40 missions, original music and pixel art remain present.
- All 83 generated lift arrivals across 13 resorts and eight lift styles unload without a self-collision and retain the original one-time completion reward. Other lifts and ordinary pylons remain solid.
- Collision and movement checks pass at simulated 20, 30, 60 and 120 Hz display rates, with normal and boosted movement. The simulation retains the original 60 Hz tuning.
- Close-call rewards occur once, solid trees remain collidable on later contact, ramps keep their one-shot activation, and jump/invulnerability protection remains intact.
- New-process saves restore every resort's generated geometry. Free Roam and Slalom also restore their generated worlds. Lift queues/rides, vehicle and battle references, mission deadlines, heat, wallet and telemetry are retained.
- Interrupted activities remain paused. Returning through Map, Pause, Menu, title Passport and Continue preserves the real mission timer and step.
- Failed durable purchases roll back. Valid previous saves recover damaged current saves as whole bundles. Unsupported newer formats remain protected. Native suspend captures once instead of repeatedly serialising the same world.
- Targeted final readbacks checked the start label after switching modes, Free Roam/Slalom launch handlers and the explicit full-reset wording.
- Portrait canvas calculations preserve square pixels and the original narrow-screen virtual world width. Reflow retains the same run, coordinates, heading, speed and held controls. The rotate-to-landscape gate is removed and Pack + stats exposes the collapsed HUD details.
- Tilt reproduces left/right signs for all four screen angles, handles upright Euler representations, calibrates a comfortable centre, rejects invalid/stale readings and uses smoothing plus dead-zone hysteresis. Sensitivity persists; enabled/permission state is not assumed after a reload.
- Held turn buttons and keyboard keys override Tilt. Existing steering delay, intoxication/gear effects, Brake, Plow, Tuck, Jump and stopped stepping remain covered. Tilt does not supply input to non-ski activities, menus or pause.
- Permission denial/rejection/cancellation, no sensor data, unstable calibration and native error paths retain visible touch fallback. Interrupted or rotated runs remain paused until Resume, with a fresh neutral calibration.

These checks found no regression in the tested behaviours. They do not establish that every possible play session is free of regressions.

## Native source and packaging review

Independent review covered the Swift bridge/API usage, save recovery ordering, navigation generations, background-task callbacks and reset cleanup. The earlier candidate's static packaging checks covered three plists, the shared Xcode scheme, the bundled game path, shell syntax and all nine AppIcon entries; unchanged assets remain identified by their hashes in the input inventory.

The portrait/tilt update adds portrait to the supported native orientations and a motion-use description. Its native motion checks validate those configuration entries, the UIKit-to-WebKit angle mapping, explicit start/stop messages, lifecycle guards, a single in-flight JavaScript sample and stale-delivery rejection. Core Motion is designed to poll fresh gravity at 30 Hz and stop when inactive or disabled; actual hardware operation has not been observed here.

The bridge tests execute the JavaScript embedded in the actual Swift file. They do not execute Swift, UIKit, WebKit or the iOS filesystem.

The earlier simulator build attempt exited with the explicit prerequisite message: this environment needs a Mac with Xcode and its iOS platform installed. That limitation remains. **No native binary was compiled, signed, installed or uploaded for this candidate.**

## Rendered browser review

**Final public-browser recheck passed** for game SHA-256 `79bdc16690f3285e5feedb2868931344a1227bd9c30e064cc9a65339493f662a`, published as commit [`c4ca32115be07a7b46ae4c7118f64412d221e6d7`](https://github.com/tevidentkemp-code/skiretro91/commit/c4ca32115be07a7b46ae4c7118f64412d221e6d7). [Pages run 47951508550](https://github.com/tevidentkemp-code/skiretro91/actions/runs/47951508550) completed successfully. The live game is https://tevidentkemp-code.github.io/skiretro91/.

The root agent directly checked the final published candidate in Chrome:

| Viewport | Observed result |
| --- | --- |
| 320 × 430 portrait | Sticky New Run occupied y=345–389 inside the panel's y=129–399 bounds. Map/HUD ended at y=276; Brake/Hop began at y=284, leaving 8 px clearance. |
| 390 × 664 portrait | Settings Back remained reachable at y=568–612. The missing-sensor timeout produced actionable pause guidance. Resume hid the tilt notice and removed the pause curtain from the accessibility tree; 48 px touch controls remained available. |
| 1200 × 800 desktop | Tilt toolbar controls were hidden. The original eight buttons fit one 22/23 px toolbar row, with no keyboard-hint overlap. |

Scroll width matched the viewport. The most recent 100 browser error entries, filtered to the game's origin, contained no observed game-origin errors. This is a bounded console check, not evidence that every possible runtime path is error-free.

An earlier portrait candidate also passed rendered checks at widths **375 and 430 pixels**, plus **844 × 320 landscape**. Those observations predate the last cosmetic refinements; the exact final hash is asserted for the three final viewports above. The machine-readable report records both scopes separately and sets `browserReview.finalCandidateRecheck` to `passed`.

These are rendered desktop Chrome observations and a real no-sensor fallback flow, separate from the Node VM suite. They do not establish physical iPhone Safari, actual iOS motion permission, hardware steering, native rendering, multitouch behavior or an exhaustive gameplay playthrough.

## Open verification gates

This environment is Linux and provides no Xcode, Swift compiler, connected iPhone or App Store Connect/TestFlight execution. DOM, canvas, audio, timers, storage and sensor inputs in the automated game harness are test doubles. Public browser review is a separate surface with the limited scope described above.

The following remain unverified:

1. Swift compilation, Xcode asset validation, signing and export.
2. Actual iPhone WebKit rendering, safe areas, Safari browser bars, Home Screen presentation and real touch-event ordering.
3. Physical motion permission, left/right sign and calibration comfort, sensor loss, tilt latency and combined touch/tilt input.
4. Physical audio output, silent switch, haptics, calls, locking, backgrounding and force quit.
5. Native filesystem recovery, upgrade installation and real interrupted writes.
6. Device frame time, memory, heat, battery use and long-session save latency, including Tilt on/off comparisons.
7. Processed TestFlight installation and the final App Store metadata/submission.

`node tools/release-gate.mjs` correctly returns `readyForSubmission: false`. Its outstanding entries identify the actual publisher choices, public URLs, screenshots, exact-build evidence and native/device checks still required. The release evidence file intentionally records these as `not_run`.

Follow `docs/RELEASE_CHECKLIST.md`. Complete local build/device prerequisites, upload to TestFlight, test the processed build, then pass the complete release gate before App Store submission.

## Project records

The project's shared records include a HOW TO USE document and a BUILD LOG workbook with TASK, BUILD LOG and HANDOVER tabs. The local HOW TO USE and handover files accompany this source. The updated `docs/build-record.json` contains 43 tasks: 32 completed implementation/publication/preparation tasks and 11 open external tasks. Remote record updates and their verification are maintained separately by the publishing agent; this test run does not itself verify remote document contents.

The focused control contract, exact tuning values and device matrix are in `docs/PORTRAIT_TILT.md`. A GitHub Pages deployment and fetched game page are evidence of web publication; they are not a physical iPhone playthrough or App Store release.

Original baseline, repaired runtime, native source, tests, release drafts and these records are included in the downloadable project. No claim of App Store approval or zero real-device regressions is made.
