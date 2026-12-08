# SKI GAME — HOW TO USE

SkiRetro ’91 Resort mobile UX release candidate, 8 December 2026.

## Open the game

Play online at **https://tevidentkemp-code.github.io/skiretro91/**. On iPhone, open the link in Safari and hold the phone upright.

For local development, extract the project ZIP. From its folder, run:

```sh
python3 -m http.server 8767 --directory www --bind 127.0.0.1
```

Open http://127.0.0.1:8767/index.html in your browser. Keep using the same browser, host and port so the same saved progress is available.

The iPhone project is included for Xcode. A compiled, signed iPhone/TestFlight build has not yet been produced in this environment. The native build instructions are in ios/README.md.

## Start playing

Tap **START** on the animated title, then choose a mode. Resort opens its resort selector. Free Roam and Slalom show a short briefing before launch; Slalom then waits at the start gate for Ready to Race. Back returns one step. Settings and Passport return to the screen you opened them from.

Tap **SOUND ON/OFF** on the launch screens to change audio. START activates sound in your tap. A saved muted preference stays muted. If you hear nothing, open Settings, check the effects/music volumes, and tap **Test Sound**. After leaving another app, Resume allows the audio context to recover. Physical iPhone sound output remains a release check.

## Choose your game

- Free Roam: ski an open mountain, use parks and lifts, and see how far you can travel. The Yeti appears after 1,200 metres.
- Resort: choose a starting resort and play from 08:00 to 17:00. Explore, take jobs, collect discoveries and manage energy, warmth and happiness.
- Slalom: race through the gates and reach the finish. Missed gates add time penalties.
- Continue Day / Continue Run: when a saved run exists, use this to resume the latest successfully saved checkpoint. Resort uses Continue Day; Free Roam and Slalom use Continue Run. Starting a new run replaces the active-run slot while retaining your Passport and equipment.

## iPhone and touch controls

Resort fills the phone viewport. **Pause** is the single menu button: it contains Map, Jobs, Passport, your backpack, Settings, Sound, Tilt and Centre, New Run and Mode Menu. Open a detail screen, close it to return to Pause, then tap Resume to continue the same activity. Free Roam and Slalom keep their existing in-game controls.

While tilt is enabled, calibrated and skiing, Jump sits at bottom left; BREAK/UP, Plow and Tuck stack on the right. Manual turn buttons and canvas steering are disabled in this layout. Turning Tilt off, unavailable motion, walking or vehicle activities restore direction controls. In Resort, hold a tilt while stopped to repeat side steps; return to centre to stop stepping. Other modes retain their existing stopped controls.

### Enable tilt steering

1. Hold your phone comfortably in portrait and open **Pause → Tilt**, or **Pause → Settings → Enable tilt**. Before a run, use Settings on the launch screens.
2. Allow **Motion & Orientation** if Safari asks. Hold still briefly until the status says Tilt is ready.
3. Tip the phone left or right to carve. Return to the position you calibrated to ski straight; larger movements make sharper turns.
4. If you enabled Tilt during a run, tap **Resume** after calibration.

Tap **Pause → Centre** in Resort whenever you change your grip or resting position. Recentring during skiing pauses the run; hold still, then Resume. Settings → Tilt steering has a **Sensitivity** slider from 60% to 160%; higher values need less movement. The default is 100%.

Tilt changes skiing direction and, in Resort, sideways position while stopped. Use **Jump** on the left; **BREAK/UP**, **Plow** and **Tuck** on the right. Keyboard turns still take priority. Tap Tilt off for manual steering; the original direction pad returns for walking and Basher driving.

Tap **Tilt on** to switch it off. Selecting a touch mode in Settings also turns Tilt off. Sensitivity is saved, but a newly opened page starts with Tilt off so motion is never enabled without your choice.

If permission is refused or motion readings stop, the game shows a message and keeps turn buttons available. A running skier pauses when the motion stream fails. Resume with touch controls, or tap Tilt to try again. For browser motion controls, use the HTTPS live link in Safari; an ordinary HTTP address on another device may not provide sensor access.

When you return from another app, previously enabled Tilt recalibrates while the run stays paused. Hold still and tap Resume. Rotating between portrait and landscape also recalibrates and pauses active skiing.

### Touch controls

Settings offers Auto, Buttons, Canvas and Off touch modes. Buttons mode is the clearest starting point.

- Use the left/right controls to turn. Holding a turn makes a sharper carve.
- Use BREAK/UP to stop or step uphill while stationary and Tuck/Down to start skiing again or crouch for speed.
- Use Jump to hop and Snowplow to slow down.
- Use the contextual action button when it offers a lift, restaurant, bar, viewpoint, tunnel or Piste Basher. One tap performs one action.
- In Canvas mode, touch the left or right half of the snow to steer. Two fingers tuck and trigger the available hop. An upward drag brakes. Buttons mode is easier while learning.
- Driving a Piste Basher always reveals its four-direction controls, including when Canvas mode is selected. Use the action button to leave it.
- Pause stops the current activity and its timers. Resume returns to that activity. An interrupted iPhone session remains paused when you return.

## Keyboard controls

- Left/Right arrows: carve; step sideways while stopped.
- Up arrow: slide stop; tap to step uphill when stopped.
- Down arrow or F: drop in/tuck.
- Space: jump. X: snowplow.
- P: pause/resume. G: map. J: Jobs. M: mode menu. R: new run.
- Number keys 1–4: use backpack supplies when available.
- Battles display their own numbered controls. Guard uses 5; P consistently pauses.
- Tab moves focus between menu controls. Enter/Space activates a focused button. Arrow keys operate a focused volume slider.

## A resort day

Earn XP from skiing, jumps and other activities. Spend coins on supplies and equipment. Jobs, battles and day rewards can earn coins; XP is not the shop currency.

The 13 areas form four travel groups:

- Val Thorens, Orelle and Les Menuires.
- St. Anton, St. Christoph and Lech.
- Steamboat Springs, Morningside and Howelsen.
- Zell am See, Schüttdorf, Viehhofen and Kaprun.

Open **Pause → Map** to choose a destination. The small radar prioritizes your skier, nearby useful places and the next target. **Pause → Radar** switches Nearby and Mountain views. Faint green dots on the snow guide you toward the current destination or the next lift/tunnel entrance. They show direction, not a guaranteed obstacle-free route.

The camera is closer when moving slowly and eases out as speed rises. Reduced-motion preference keeps the camera fixed. Mood and action notices sit clear of your thumb controls; full stats and supplies stay in Pause.

Use the map to choose a destination. Follow the offered pass or bus connection, then confirm travel. Travel advances the day clock. Every timed resort activity ends the day at 17:00.

Jobs shows available work and your current objective. Track Target changes the route guidance for an active job without restarting it. Partially completed objectives remain completed when you travel away and return.

Your Ski Passport records discoveries, completed missions and career progress. The map, Jobs, Passport and Settings return you to the screen or activity you opened them from.

## Saving and continuing

The game keeps Passport, money, equipment, pack contents and the active checkpoint in one versioned save. It checkpoints regularly, after progress changes, and when leaving the app or returning to the mode menu. A force quit can restore only the last checkpoint that completed successfully.

Continue Day or Continue Run restores the saved world and gameplay state. Tracks, particles and floating score text are cosmetic and are regenerated. If a save was made inside a dialogue, venue menu or unconfirmed travel prompt, the game returns you to an adjacent safe position and explains that recovery; completed purchases and mission progress are retained.

Save status is shown in the game. If storage is unavailable, the game continues running but reports that the previous saved checkpoint is unchanged. A purchase that cannot be saved is rolled back instead of reporting success. The native app also keeps a private recovery copy on the same device.

Progress is local to the browser or installed app. This build does not transfer saves between devices, browser origins or browser and native app automatically.

## Settings and resetting

Settings controls effects, music, volumes, haptics, touch mode and tilt sensitivity. Motion readings are used locally for steering and are not saved or transmitted. The native app is designed to respect the iPhone’s silent switch; actual device/audio verification is part of release testing.

Reset All Progress requires a second confirmation. It clears the saved Passport, records, coins, equipment, items and current run, and updates the native recovery copy. If the reset cannot be written, the game reports the failure rather than claiming it succeeded.

## Report a problem

Record the device/browser and version, game mode, resort, activity, approximate in-game time, what you pressed, what happened and what you expected. For Tilt, include portrait/landscape orientation, sensitivity, whether calibration completed and whether the phone was recently rotated or interrupted. A short screen recording and the exact reproduction steps are more useful than a general description.

For development, run npm test from the project folder. Read docs/TEST_RESULTS.md for the tested scope, and docs/RELEASE_CHECKLIST.md for the physical iPhone and TestFlight checks still required.
