# SkiRetro ’91

[Play SkiRetro ’91](https://tevidentkemp-code.github.io/skiretro91/)

Retro downhill skiing with Resort, Free Roam and Slalom, 13 alpine areas and 40 missions. The December 2026 Resort update adds a full-height phone playfield, a single Pause menu, a speed-responsive camera, a clearer radar and faint green guidance on the snow.

## Start playing

1. Open the game in Safari and hold your iPhone upright.
2. Tap **START**, then choose a mode.
3. For **Resort**, choose your mountain and tap **Ski**. You begin stationary; hold **Tuck** when ready to move.
4. For **Free Roam** or **Slalom**, read the short briefing and launch. Slalom keeps its separate start gate and **Ready to Race** countdown.
5. **Continue Day / Continue Run** restores your latest saved checkpoint.

## Resort controls

**Pause** contains Map, Jobs, Passport, Settings, backpack, full stats, sound, tilt, radar view, New Day and Mode Menu. Visiting its detail screens keeps the current activity and timers paused.

Choose a Map destination or track a job to get faint green dots on the snow. They point toward the next ski leg, lift or tunnel entrance; they do not choose an obstacle-free line for you. The compact **Nearby** radar prioritizes your position and useful nearby markers. **Mountain** gives an overview; the detailed Map remains available.

The camera eases closer at low speed and farther out at speed. Physics and steering tuning are retained. Reduced-motion preferences keep the camera fixed and the title scene still.

## Optional tilt steering

Open **Pause → Enable tilt**, allow Motion & Orientation if asked, and hold still in your comfortable playing position. Tip left or right to carve, then return to centre to ski straight. **Centre tilt** recalibrates; Settings adjusts sensitivity.

With tilt enabled and calibrated, **Jump** sits on the left and **BREAK/UP / Plow / Tuck** on the right. In Resort, tilt left or right while stopped to step sideways. Hold to repeat, return to centre to stop. BREAK/UP brakes while moving and steps uphill while stopped. Turn tilt off to restore manual direction buttons. Walking and driving retain their direction controls. Missing or denied motion readings restore touch controls and give retry guidance. Motion data stays on your device.

## Sound and keyboard

START activates audio from your tap. Saved mute and volume settings remain respected. Use **Settings → Test Sound** for a brief preview; it can test audio while the game remains paused. Check your phone's own volume/output if the browser reports ready but you hear nothing.

- Arrow keys steer/brake; Down or F tucks.
- Space jumps; X snowploughs.
- P pauses, G opens Map, J opens Jobs and M returns to modes.

Progress stays in the same browser, device and site origin. This update preserves the existing save format.

## Verification and source

The stationary tilt patch has a [targeted verification record](https://github.com/tevidentkemp-code/skiretro91/blob/iphone-source/docs/STATIONARY_TILT.md). Previous full regression output, browser observations and open iPhone checks are in the [prior source verification record](https://github.com/tevidentkemp-code/skiretro91/blob/iphone-source/docs/TEST_RESULTS.md).

The [iphone-source branch](https://github.com/tevidentkemp-code/skiretro91/tree/iphone-source) contains the complete game, native project, tests and build tools. The [responsive viewport preview](https://tevidentkemp-code.github.io/skiretro91/qa/portrait.html) assists layout inspection; it does not emulate iOS or hardware motion.

## Hosting and updates

GitHub Pages serves **main / (root)**. Keep index.html, manifest.webmanifest, sw.js and icons together. Relative paths support the repository subdirectory; the manifest prefers portrait.

The scoped service worker caches the game for offline use after an online visit. A running game is not forcibly reloaded. Refresh online to load an update; close and reopen old game tabs for the updated offline cache.

The web release and native App Store release have separate evidence. Physical iPhone sound, motion, touch, performance, Xcode signing and TestFlight remain open release checks.
