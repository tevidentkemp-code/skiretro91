# Portrait and tilt steering

Implementation handover for SkiRetro ’91 `1.0.0-rc.2`, 8 December 2026.

## Scope and current evidence

The owner selected the classic interface with optional tilt steering, retaining all original content and existing ski physics. The classic pre-portrait-update menu, minimap and full HUD are restored, with safe-area sizing, corrected canvas aspect ratio and no forced landscape prompt. While tilt is enabled, calibrated and skiing, Jump sits at bottom left; Brake, Plow and Tuck stack top-to-bottom at bottom right. Manual left/right buttons and canvas steering are disabled in this layout. Turning Tilt off, failed/unavailable motion or non-ski modes restore the original directional controls. Stopped side steps require Tilt off or a keyboard.

8 December 2026: 45 targeted checks passed using the repository's actual JavaScript and harness inside an isolated JS adapter (12 portrait, 29 tilt, 4 new tilt-layout tests). The prior 176-check Node run and rendered browser review belong to the superseded candidate. Full Node suite, rendered browser review for this exact revision, native compilation and physical iPhone verification remain open. See TEST_RESULTS.md.

Live web address: https://tevidentkemp-code.github.io/skiretro91/. Public repository: https://github.com/tevidentkemp-code/skiretro91. Deployment of a new candidate must be verified against its exact commit; the earlier successful deployment is not evidence for changed bytes.

## Portrait layout

The classic pre-portrait-update menu, minimap and full HUD are restored, with safe-area sizing, corrected canvas aspect ratio and no forced landscape prompt. While tilt is enabled, calibrated and skiing, Jump sits at bottom left; Brake, Plow and Tuck stack top-to-bottom at bottom right. Manual left/right buttons and canvas steering are disabled in this layout. Turning Tilt off, failed/unavailable motion or non-ski modes restore the original directional controls. Stopped side steps require Tilt off or a keyboard.

At narrow sizes, `resizeCanvas()` keeps the pre-existing minimum virtual world width of 240 units and derives height from the visible aspect ratio. This avoids stretching sprites or changing the world-width dependency used by generation. Larger-screen sizing remains unchanged. A transient zero-size layout is ignored. Resizing never rebuilds the current run or changes position, speed, heading or held keys.

The manifest prefers `portrait-primary`; this is not a claim that every browser will force orientation. The native app supports portrait plus both landscape orientations. The UI and tilt transform remain valid if the player rotates. Safe-area/notch/home-indicator behavior must still be checked on hardware.

`www/qa/portrait.html` provides a responsive viewport review surface. It can help inspect menus and controls, but iframe/desktop previews are not suitable evidence for sensor permission or motion behavior.

## Player flow and browser permission

The player taps **Tilt** in the toolbar or **Enable tilt** in Settings. The game requests motion permission directly inside that click handler, before an `await` or timer can lose the user activation. On browsers exposing `DeviceOrientationEvent.requestPermission()`, only a `granted` result proceeds. Other supporting browsers attach the orientation listener without calling an absent method. Secure-context and API availability checks precede the request. The HTTPS live page is the intended Safari entry point. See the [W3C Device Orientation and Motion specification](https://www.w3.org/TR/orientation-event/) for the API, secure-context and permission model.

Tilt begins disabled on every full page load. A grant is not inferred from a stored preference. Only sensitivity is retained in `skiretro_tilt_sensitivity`. A generation counter invalidates delayed permission results after cancellation, a touch-mode change or a hidden page. Safari permission-sheet blur without page hiding does not cancel an otherwise valid pending request.

Enabling or recentering Tilt during skiing pauses the run. The player holds still for calibration and then chooses Resume. Denied access, unsupported APIs, missing sensor data or a failed native stream leave visible turn buttons and an accessible status message. Failure during an active ski run pauses it; it never leaves a sensor-generated held key.

## Shared browser/native steering math

The adapter uses a downward gravity vector rather than raw Euler gamma. This avoids sign discontinuities when a phone is held upright. Compass heading is not used: the intended gesture is banking the phone left/right, not turning the whole player toward another compass direction.

Browser `deviceorientation` beta/gamma values in radians become:

```js
gx = Math.cos(beta) * Math.sin(gamma);
gy = -Math.sin(beta);
gz = -Math.cos(beta) * Math.cos(gamma);
```

After normalizing gravity, the rightward component in the visible screen frame is:

```js
screenRight = gx * Math.cos(screenAngle) - gy * Math.sin(screenAngle);
bankDegrees = Math.asin(clamp(screenRight, -1, 1)) * 180 / Math.PI;
```

Screen angle comes from the native sample, `screen.orientation.angle`, or the older `window.orientation` fallback. It is normalized to 0/90/180/270 degrees. The sign agrees with the [W3C screen orientation convention](https://www.w3.org/TR/screen-orientation/) and [WebKit's UIKit mapping](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/ios/WKWebViewIOS.mm). Native gravity uses the same downward-vector convention; do not substitute unconverted `accelerationIncludingGravity` data.

Null, nonfinite, out-of-range Euler values and gravity lengths outside 0.25–2 g are rejected. Valid browser Euler samples produce a unit vector. The view's screen angle is independent of the device's beta/gamma rotation.

## Calibration, filtering and thresholds

The first stable hold establishes the comfortable neutral bank. Calibration requires at least eight valid samples spanning at least 350 ms. The sequence restarts if bank differs by more than 2.5 degrees from its first sample or the gap between samples exceeds 250 ms. Neutral is the sequence mean. The target remains zero during calibration and cannot steer until the status is ready.

The control subtracts neutral and applies exponential smoothing with a 70 ms time constant. Elapsed time is clamped to 100 ms per sample. Sensitivity multiplies the filtered difference, with a default of 100% and allowed range 60–160%; the Settings slider steps by 5%.

The scaled absolute bank selects the original three turn strengths. Negative means left, positive means right, and zero means straight.

| Turn strength | Enter at default 100% | Drop to lower strength below | Existing heading |
| --- | ---: | ---: | ---: |
| Gentle | 4° | 2° | ±1 |
| Medium | 11° | 9° | ±2 |
| Hard | 20° | 18° | ±3 |

The different entry/exit thresholds provide hysteresis so small hand tremors do not rapidly change the heading. At sensitivity `S`, divide each table threshold by `S / 100` to obtain the corresponding filtered bank in degrees. These values are implementation choices protected by tests; real iPhone comfort testing may justify a deliberate tuning revision.

**Centre** clears the previous neutral/filter/target and starts calibration again. A change in screen orientation does the same and pauses active skiing. Recentring does not modify the skier's saved position or recreate the world.

## Integration with original gameplay

`tiltSteeringTarget()` returns an integer target only while Tilt is enabled, running, calibrated, fresh and the current state is active skiing. It returns `null` during pause, inactivity, hidden documents, non-ski activities, stopped movement or held left/right touch/keyboard controls.

The existing normal-carving branch moves the heading toward the target one discrete step at a time, using the original steering cooldown. The cooldown retains gear and intoxication effects. The adapter never writes `keys.left` or `keys.right`, and does not alter speed caps, acceleration, collision geometry, equipment prices, rewards, jump or brake mechanics.

Keyboard turns still take priority. The classic pre-portrait-update menu, minimap and full HUD are restored, with safe-area sizing, corrected canvas aspect ratio and no forced landscape prompt. While tilt is enabled, calibrated and skiing, Jump sits at bottom left; Brake, Plow and Tuck stack top-to-bottom at bottom right. Manual left/right buttons and canvas steering are disabled in this layout. Turning Tilt off, failed/unavailable motion or non-ski modes restore the original directional controls. Stopped side steps require Tilt off or a keyboard. Brake, Plow, Tuck and Jump retain their existing input paths.

## Lifecycle and fallback timing

The browser listener and watchdog start only after Tilt is enabled. App inactivity/blur/hidden-page lifecycle handling removes the listener, stops native sampling where applicable and clears tilt calibration/target. On return, previously enabled Tilt starts a fresh stream and recalibrates; the run remains paused until the player explicitly resumes. Sensors may be active while an enabled player's Settings/calibration/pause screen is visible, but cannot steer those states.

| Condition | Implemented response |
| --- | --- |
| No first valid sample within 3.5 seconds | Disable Tilt, show retry/touch guidance |
| Latest accepted sample older than 750 ms | Stop supplying a tilt target immediately |
| Watchdog observes a sample gap over 750 ms | Disable Tilt and pause active skiing; watchdog checks every 250 ms |
| No stable calibration within 10 seconds | Disable Tilt and offer a steady-hold retry |
| Permission denied or rejected | Disable Tilt, retain touch controls, explain the result |
| Explicit off or touch-mode selection | Cancel pending grant, remove listener/timer and stop native motion |
| Rotation while skiing | Clear target, pause, recalibrate the new screen axis |
| Native unavailable/error status | Disable Tilt and show turn-button fallback |

## Native motion bridge

The native `file://` WKWebView uses Core Motion rather than depending on browser permission behavior for a local-file origin. The environment advertises `{platform:'iOS', bridgeVersion:2, motion:true}`. Only the existing bundled main-frame script endpoint receives the narrow messages below.

```js
window.webkit.messageHandlers.skiretroNative.postMessage({type: 'motionStart'});
window.webkit.messageHandlers.skiretroNative.postMessage({type: 'motionStop'});
```

Listen on `document`:

```js
// skiretro:motion
{source:'native', gravity:{x,y,z}, timestamp, sentAt, screenAngle}

// skiretro:motionstatus
{status:'started'|'stopped'|'unavailable'|'error'}
```

Gravity is in units of g. At upright portrait rest it is approximately `{x:0,y:-1,z:0}`. `timestamp` is the Core Motion monotonic time in seconds; `sentAt` is epoch milliseconds used to reject delayed WebKit deliveries. The shared web controller uses receive time for its own freshness checks.

UIKit interface orientations map to screen angles as follows: portrait 0, landscapeRight 90, portraitUpsideDown 180 and landscapeLeft 270. UIKit's interface landscape names are opposite to `UIDeviceOrientation`; do not swap them by intuition.

The host creates one `CMMotionManager`, uses `.xArbitraryZVertical`, and polls the newest sample at 30 Hz. It avoids a compass/north-heading dependency. Samples must be finite, from the current session and less than 0.5 seconds old. Only one JavaScript sample delivery is allowed in flight. The embedded dispatcher discards deliveries that waited more than 500 ms, and a stuck delivery or no fresh native sample for three seconds stops the stream with an error. Session guards reject obsolete timer/completion callbacks.

The host stops motion on inactivity, navigation, reload and failure. Foregrounding alone does not start motion in Swift; the already-enabled web controller explicitly sends a new start request while keeping gameplay paused. `NSMotionUsageDescription` explains steering. Raw readings and neutral calibration are not persisted or transmitted. See [Apple's Core Motion manager guidance](https://developer.apple.com/documentation/coremotion/cmmotionmanager), [processed motion lifecycle guidance](https://developer.apple.com/documentation/coremotion/getting-processed-device-motion-data) and [motion usage description](https://developer.apple.com/documentation/bundleresources/information-property-list/nsmotionusagedescription).

## Test matrix and remaining gates

| Area | Automated evidence | Required physical/browser evidence |
| --- | --- | --- |
| Portrait geometry | 320/375/390/391/430 px viewport calculations, square pixels, reflow state preservation, zero-size guard | Safari browser bars, actual safe areas, readable overlays, one-handed reach |
| Controls/HUD | Buttons retained, Pack + stats expansion, no rotation gate | Real multitouch, scrolling/drag-out/pointer cancellation, inventory/action overlap |
| Sensor math | Four screen angles, upright Euler equivalence, invalid inputs | Correct left/right bank in portrait and both landscapes on actual iPhones |
| Permission | Synchronous request, grant/deny/reject/cancel races, no-data fallback | Actual Safari permission sheet, denied setting recovery and installed Home Screen behavior |
| Calibration | Jitter rejection, comfortable neutral, dead zone, hysteresis, sensitivity persistence | Grip comfort, hand tremor, natural movement range and perceived latency |
| Gameplay | Original heading levels/cooldown, touch priority, brake/plow/jump, stopped/non-ski exclusions | Mixed run with tilt and touch across all three modes |
| Lifecycle | Listener cleanup, recalibration after background/rotation, explicit Resume | Lock/unlock, Control Centre, call/audio interruption and real sensor loss |
| Native | Actual embedded event JavaScript, freshness guards, config/source checks | Xcode Debug/Release build, installed Core Motion stream, permission/fallback behavior |
| Release | Original 128 checks preserved; 176 total plus mission scan | Exact archive/upgrade/TestFlight checks, performance/thermal/battery measurements |

Record device model, iOS/Safari version, build/game hash, orientation, sensitivity, steps, outcome and evidence. Do not convert an unrun hardware row into passed based on synthetic sensor events. Follow `RELEASE_CHECKLIST.md` and the existing release gate for native submission.
