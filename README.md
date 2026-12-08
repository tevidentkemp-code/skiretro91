# SkiRetro ’91

SkiRetro ’91 with an animated arcade launch, full-height Resort phone UX and optional tilt steering, updated 8 December 2026. The offline iPhone project is included as a release candidate.

[Play SkiRetro ’91 online](https://tevidentkemp-code.github.io/skiretro91/) · [Public web repository](https://github.com/tevidentkemp-code/skiretro91)

The `iphone-source` branch contains this complete development project, including the native host, tests and build tools. The `main` branch serves the playable web bundle through GitHub Pages. To publish a future web update, copy the contents of `www` to the Pages branch root and verify its deployment before reporting it live.

## Start here

- `www/index.html` is the repaired game. It retains the original three modes, 13 resort areas, 40 missions, artwork, music and equipment prices.
- `baseline/RetroSki91.original.html` is the unchanged uploaded source.
- `ios/SkiRetro.xcodeproj` is the iPhone app project. It bundles `www` directly; there is no separate native copy of the game to keep in sync.
- `docs/HOW_TO_USE.md` explains play, saves and controls.
- `docs/RESORT_UX.md` describes the camera, pause, navigation, audio and startup contracts.
- `docs/HANDOVER.md` explains the implementation, tests and remaining release work.
- `docs/RELEASE_CHECKLIST.md` defines the device and App Store checks.
- `docs/PORTRAIT_TILT.md` documents portrait layout, motion permission, calibration, sensitivity, native/browser contracts and the device test matrix.

## Play on iPhone

Open the live link in Safari and hold the phone upright. Tap **START**, choose **Resort**, choose a mountain and tap **Ski**. In **Pause → Tilt**, allow Motion & Orientation if asked, then hold still briefly in your comfortable playing position. Tip left or right to carve; return to the calibrated centre to ski straight. **Centre** recalibrates; Settings adjusts sensitivity. If you enable or recentre Tilt while skiing, tap **Resume** after setup.

Resort uses the full phone viewport with one Pause menu. Map, Jobs, Passport, backpack, sound, tilt and Settings are all there. The camera is closer at low speed and eases out at speed. The small radar is simplified; faint green dots on the snow point toward your tracked target or next lift/tunnel entrance. They are directional guidance, not obstacle-avoiding pathfinding.

Calibrated tilt skiing puts Jump at bottom left and BREAK/UP, Plow and Tuck down the right edge. Turning Tilt off, unavailable motion or non-ski activities restores direction controls. In Resort, holding left or right tilt while stopped repeats existing lateral steps; centring stops stepping. Other modes retain their existing stopped controls. The startup screens include Continue Day/Run and sound controls; START activates audio from your tap. Saved mute and volume choices remain respected. Free Roam and Slalom retain their gameplay HUD and mechanics.

The [stationary tilt follow-up](docs/STATIONARY_TILT.md) records the current incremental controls patch and its targeted verification.

## Run the web version

From this folder, use Python 3:

```sh
python3 -m http.server 8767 --directory www --bind 127.0.0.1
```

Open `http://127.0.0.1:8767/index.html` in your browser. Keep the same host and port when testing save continuity. A different browser origin has a separate save area.

## Run the regression checks

Node.js 18 or later is sufficient. No npm installation is needed for the game or tests.

```sh
npm test
```

The test harness executes the real game logic with lightweight substitutes for DOM, canvas, audio and storage. These checks establish logic results, not actual browser rendering, sound quality, native compilation or iPhone performance.

The current Resort update has a complete Node regression run and a separate rendered Chrome review. See `docs/TEST_RESULTS.md` for exact checks, build fingerprints, viewport observations and publication receipts. Native compilation, physical iPhone motion/audio/touch and device performance remain separate open checks.

## Build for iPhone

On a Mac, open the Xcode project, select the SkiRetro target, choose your Apple Developer team and replace `com.example.skiretro91` with your registered bundle identifier. Use an installed Xcode version and iOS SDK accepted by Apple on your submission date.

To build for Simulator from a Mac terminal:

```sh
bash tools/ios-build.sh --simulator
```

See `ios/README.md` for device builds and archives. The iPhone project has not been compiled or run in this Linux workspace. The original game’s browser presentation also needs the device checks in the release checklist.

## Release readiness

```sh
npm run check:release
```

This intentionally fails until `release/release-config.json` and `release/device-verification.json` contain the required decisions and real build/device/TestFlight evidence. Passing source tests alone cannot pass the release gate.

## Content preservation

The original SHA-256 is `e6f990591602d56bc6a97657ef18bc04a97f3f8b7af59bf807bd86438579772f`. The regression suite checks 157 original content and tuning declarations. Intended changes repair collision fairness, menus, time, controls, saves and avoidable repeated work. Cosmetic trails and particles are regenerated when continuing a saved day.
