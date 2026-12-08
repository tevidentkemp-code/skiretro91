# SkiRetro ’91

[Play SkiRetro ’91](https://tevidentkemp-code.github.io/skiretro91/)

Retro downhill skiing with Free Roam, Resort and Slalom modes, 13 alpine areas and 40 missions.

## iPhone portrait and tilt controls

1. Open the game in Safari and hold your iPhone upright.
2. Tap **Tilt**, allow Motion & Orientation access if asked, and hold still briefly while the button says **Hold still**.
3. Tip the phone left or right to carve. Return to your calibrated centre to ski straight.
4. Tap **Centre** to recalibrate your comfortable holding position. **Settings → Tilt steering** adjusts sensitivity from 60% to 160%.
5. Keep using **Brake, Tuck, Jump and Plow**. The turn buttons override tilt; direction buttons control walking and the Piste Basher.

Tilt is optional and starts only after a tap. If permission is denied or sensors stop, the game retains touch controls. Rotation and interruptions pause an active run; resume when ready. Motion readings stay on the device and are not stored or transmitted.

## Other controls

- Left/Right arrows: turn. Up: brake. Down or F: drop in and tuck.
- Space: jump. X: snowplough.
- P: pause. G: map. J: Jobs. M: mode menu.
- Continue Day / Continue Run restores the latest saved checkpoint.
- In portrait, **Pack + stats** opens your backpack and secondary information.

Progress is local to the same browser, device and site origin. Hosting and this control update preserve the existing save format.

## Verification

The portrait/tilt candidate passed **176 automated checks in 11 test files**, plus the complete **40-mission / 76-step scan**. These execute the game logic with browser test doubles and include synthetic motion events. They do not establish physical iPhone sensor feel, Safari permission behavior, or a compiled native build.

The published game was also exercised in a real Chrome browser using responsive viewports at 320, 375, 390 and 430px portrait widths, plus landscape and desktop sizes. Starting a run, keyboard steering, Resort launch, pause/resume and sensor-unavailable touch fallback were checked. These are browser layout and interaction checks, not physical iPhone tests.

Game SHA-256: `79bdc16690f3285e5feedb2868931344a1227bd9c30e064cc9a65339493f662a`.

[Responsive viewport preview](https://tevidentkemp-code.github.io/skiretro91/qa/portrait.html) checks the layout at phone sizes. It is not an iOS or sensor emulator.

## Hosting and updates

GitHub Pages publishes **main / (root)**. Keep index.html, manifest.webmanifest, sw.js and icons together; .nojekyll disables Jekyll processing. The web manifest defaults to portrait. Landscape and desktop remain available in the browser.

The service-worker cache is versioned. A running game is not forcibly reloaded for an update. Open or refresh the online game to load the latest version; close and reopen old tabs for the updated offline cache.

Native iPhone App Store/TestFlight release is a separate, unverified stage.
