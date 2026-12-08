# Release checklist

Updated 8 December 2026 for portrait and tilt steering. Apply this checklist to the final archived build and record device model, iOS version, app version/build, game SHA-256, result and evidence for each run. Source implementation and automated checks do not complete device or submission gates.

## 1. iPhone foundation

- Compile the shared SkiRetro scheme in Debug and Release with the current accepted Xcode/iOS SDK.
- Verify `www/index.html`, manifest, icon assets and privacy manifest are present in the built app bundle.
- Use the publisher’s registered bundle ID, developer team, version and build number.
- Install on the oldest supported test iPhone and one current iPhone. Launch in portrait and both landscape orientations; verify notch/Dynamic Island/home-indicator clearance.
- Cold launch in Airplane Mode. No missing game assets, network requirement or blank screen.
- Run on a clean install, then update over a progressed install without uninstalling.
- Confirm the native motion usage description matches the feature, unavailable sensors leave touch controls usable, and Core Motion sampling stops when the app is inactive or Tilt is disabled.

## 2. Skiing and fairness

- Play Free Roam, Slalom and every resort area. Include ordinary skiing, tuck/boost, hard turns, braking, jumps and stopped side steps.
- Board and unload each lift style; confirm no automatic summit collision and one completion reward.
- Hit a solid tree, recover, return and hit it again. Jump over low and tall obstacles at their intended clearances.
- Validate genuine near misses, parks, rails, moguls, NPC crossings, dogs, Ski-Doos, rescue sleds and snowcats.
- Complete a Slalom run with cleared, missed and whacked gates. Check finish time, penalties and result screen.
- Compare the original touch/keyboard feel at 60 Hz. The intended collision difference is that previously skipped collisions now register consistently; prices, rewards and speed/steering tuning remain unchanged. Separately assess the requested tilt input: small banks should give gentle turns, larger banks hard turns, and returning to calibrated centre should restore straight skiing.

## 3. Activities, menus and time

- Open/close Settings, Jobs, Passport and Map from title, playing, pause, Slalom results, eaten and day end. Return to the same screen/activity.
- Tap the contextual action once while at a lift, lookout, restaurant, bar, tunnel and Basher. One gesture performs one action.
- Pause and resume skiing, lifts/queues/unloading, eating, dancing, tunnels, lookout walking, Basher driving, battles and timed mission activity where available. Timers and stats must remain frozen while paused.
- Lock/unlock, switch app, open Control Centre, take/end an audio interruption and disconnect/reconnect headphones. Inputs must clear; Resume must be explicit.
- Cross 17:00 from every timed resort activity. Display the day-end summary once. Travel cannot move the clock backwards.

## 4. Missions and saves

- Start, advance and track a mission. Track Target must not restart it or reset its timer/heat/progress.
- Collect part of a multi-objective job, visit a linked area and return. Collected entities remain collected; counter and visuals agree.
- Save/resume skiing, a lift, queue, restaurant/bar, tunnel, lookout, Basher and battle. Validate referenced world entities after restore.
- Force quit and relaunch. Continue Day restores the latest successfully saved checkpoint, wallet, equipment, pack, mission and world state.
- Buy gear and consumables, use a pack item, collect a reward and relaunch. No duplicate or missing wallet transaction.
- Simulate denied/quota-limited storage and corrupted/older/future-format saves. The game must stay usable and report persistence failure honestly.
- Reset from an active upgraded day; relaunch and verify Passport, coins, items, records, day and native recovery copy cannot revive.
- Install the next build over this one. Verify both legacy Passport migration and current complete save persistence.

## 5. iPhone interface and touch

- Verify the entire menu, HUD and overlays at the smallest supported portrait viewport and both landscapes, with device safe-area insets. Include iPhone Safari with its bars shown/hidden, Home Screen launch and the installed native app.
- Verify Pack + stats opens/closes, inventory items remain reachable, the Map/action controls work, and no overlay/heading/button requires horizontal page scrolling.
- Use Auto, Buttons and Canvas touch modes. Test two fingers, drag outside controls, pointer cancellation, interruptions and rapid taps.
- Enable Tilt through the real toolbar and Settings buttons. Accept/deny Safari's motion permission, cancel a pending request, and retry. A denied or unsupported sensor must show guidance and leave visible turn buttons.
- Calibrate at a comfortable grip; check left/right sign, level/neutral return, all three turn strengths and small hand tremors. Recalibrate with Centre. Test 60%, 100% and 160% sensitivity, then reload: sensitivity persists while Tilt starts off.
- Hold turn buttons against Tilt in the opposite direction; the buttons win. Combine Tilt with Brake, Tuck, Jump and Plow. Check stopped side steps, walking, lifts, menus, battle and Basher controls retain their original input paths.
- Rotate while skiing, switch apps, lock/unlock and resume after an interruption. The skier must not continue under stale steering; calibrate after returning/rotation and resume explicitly.
- Check sensor loss/no readings, unstable calibration and recovery messages. Repeat in Safari and the native build; synthetic events do not establish actual sensor/permission behavior.
- Drive the Basher in all four directions using both available touch modes. Walk lookout decks and use combat controls.
- Check labels align with sprites at each supported aspect ratio and device scale.
- Check readable text, contrast, button sizes, focus visibility, named sliders and screen-reader menu labels. Record actual accessibility support; do not claim fully accessible action gameplay without testing it.
- Verify keyboard controls as a secondary input method; Tab moves focus in menus, slider arrows work, and battle controls are not intercepted by global shortcuts.

## 6. Performance and polish

- Use Instruments and on-device observations on the oldest supported hardware and a current model. Run a 30-minute mixed session including dense Val Thorens, maps, travel, missions and a save checkpoint.
- Record frame-time distribution, long hitches, memory high-water mark, thermal state and battery drain. Set the final supported-device range from these measurements.
- Compare a representative session with Tilt off and on. Record input latency and confirm sampling is absent while inactive; the 30 Hz native sampling design is not a measured battery result.
- Check that periodic saves do not cause noticeable stutter; autosave work is different from per-frame Passport reads.
- Test sound/music/haptics on/off and volume changes before and after interruptions.
- Review every tutorial, status and travel message for the current area, coin currency and correct controls.
- Complete the first-run onboarding; dismiss and reopen it. Returning players must be able to reach their saved day.

## 7. TestFlight and App Store

- Decide the publisher, copyright owner, price (free or paid) and countries/regions. This candidate contains no ads or in-app-purchase implementation.
- Confirm rights to all game content, names, graphics and melodies. The source preserves the original real-resort names and music definitions; the build does not establish ownership or permissions.
- Publish working support and privacy policy URLs with the real publisher/contact details. Complete the privacy answers for the final binary and any later added SDKs.
- Complete Apple’s current age-rating questionnaire from the actual game, including alcohol references/consumption and cartoon combat. Do not assign a rating based only on the visual style.
- Capture screenshots from the final build in Apple’s currently required device sizes. Show gameplay accurately; no placeholder or synthetic device captures.
- Enter the description, subtitle, keywords, support link, privacy link, categories, release territories and review notes. Complete export-compliance answers for the actual binary.
- Archive, validate and upload. Wait for processing, resolve validation issues and install the TestFlight build.
- Repeat cold launch/offline, play, purchase-with-coins, travel, mission tracking, background, Continue Day, reset and audio checks from TestFlight.
- Record external beta feedback and resolve reproducible regressions. Re-run impacted checks after each fix.
- Run `npm run check:release` only after the evidence files and decisions are populated. Submit the reviewed build through App Store Connect; record Apple’s result separately from internal readiness.

## Evidence and release records

- `release/release-config.json`: publisher decisions, working URLs and screenshot paths.
- `release/device-verification.json`: external gates with status and relative evidence paths. Each passed gate must have an actual evidence file.
- `docs/TEST_RESULTS.md`: source regression results and their limits.
- `docs/HANDOVER.md`: continuity instructions for the next developer or agent.
- `docs/PORTRAIT_TILT.md`: exact calibration/mapping values and a focused browser/native/device matrix.

Apple references, to recheck on submission day:

- [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Submitting an app](https://developer.apple.com/app-store/submitting/)
- [App privacy details](https://developer.apple.com/app-store/app-privacy-details/)
- [Preparing for review](https://developer.apple.com/app-store/review/)
