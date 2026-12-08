# Resort mobile UX and arcade launch

8 December 2026. Release candidate `1.0.0-rc.3`.

## Scope

The Resort presentation uses the full phone viewport with one persistent Pause button. Free Roam and Slalom retain their game HUD, physics, scoring and controls. All modes share a new arcade launch flow and the repaired audio activation/lifecycle implementation. The original content remains protected by the content and progression suites.

## User flow

- Animated original SkiRetro title → START → Mode Select.
- Resort → Resort Select → Ski the selected resort. The skier starts stationary at 08:00.
- Free Roam → brief mode information → Start Free Roam.
- Slalom → brief mode information → Start Gate → Ready to Race → the original countdown.
- Continue Day/Run remains available from the title and Mode Select when a valid checkpoint exists.
- Back, Escape, Settings and Passport restore the appropriate launch step. Connected-node and screen guards prevent delayed taps from launching twice or reopening a menu over active play.
- The title uses the existing skier/tree sprites and a small animated Canvas scene. It uses deterministic decorative coordinates, never the gameplay random generator. It stops when hidden, inactive or outside the title; reduced motion draws one static frame.

## Resort interface

`syncResortInterface()` scopes the new presentation with `body.resort-session`. Phone-sized Resort play removes the title/status bars and places Pause inside the playfield. It retains compact live speed, energy, warmth, currency and XP, with full status and backpack controls in Pause. Pause exposes every former toolbar action: Map, Jobs, Passport, Settings, Sound, Tilt/Centre, radar mode, New Run and Mode Menu.

The pause submenu preserves actual DOM nodes and event handlers for the activity behind it. All detail menus retain the pause snapshot. Closing a detail returns to Pause, then Resume returns to the same activity. A pending mission preview can be declined without disturbing the active activity. Existing mission acceptance restrictions remain enforced. Timers and simulation stay frozen through pause navigation.

`resortHudLayout()` and CSS reserve space for thumb controls and the contextual action. Labels are width-clamped. Safe areas use CSS environment insets. At compact heights, secondary status yields to actions and urgent conditions; complete statistics remain in Pause.

## Camera and input projection

Resort uses a presentation-only camera from 1.14× at low speed to 0.90× at high speed. Time-based easing gives matching behavior across display rates; pause freezes it and reduced motion selects 1×. The simulation dimensions, steering profiles and collision calculations are unchanged.

World art, culling and HD labels share the same transform. Fixed HUD art is outside the world transform. Direct world clicks use the inverse of the exact last-drawn camera, preventing zoom from displacing vehicle hit targets. Paused, hidden and inactive world taps are ignored.

## Navigation

The Nearby phone radar uses equal horizontal/vertical scale and a small, spaced set of useful markers. The skier and active destination/next transport target have priority. Mountain fits a simplified overview to the radar square, so its axes are not equally scaled. Both views remain available from Pause; the full Map retains its detailed content and destination selection. Bar and food markers use distinct shapes as well as colors.

Faint green dots are drawn on the snow beneath world objects. They follow the existing waypoint route's current ski leg. For an uphill destination they point to the recommended lift or tunnel entrance, not through its entire ride. They update with the active objective and area. This is directional guidance, not obstacle-avoiding pathfinding; the player still chooses a safe skiing line.

## Phone audio

START calls `playStartAudio()` synchronously inside the user gesture. The audio controller creates/resumes Web Audio and confirms a running state instead of assuming that scheduling silence succeeded. `getAudioStatus()` and Settings expose the state; Test Sound is the direct recovery route. Saved mute, music preference and volume remain authoritative, including true zero-volume behavior.

Blocked or suspended effects are dropped rather than queued. Pause, app backgrounding and mute stop active effects and music. Resume, click/touchend or Test Sound can recover a suspended/interrupted context. A closed context is recreated only on a later gesture. Generation checks stop delayed resume/suspend completion from undoing a newer user choice. These are implemented and tested logic paths; actual speaker output and iOS interruption behavior require physical-device verification.

Settings Test Sound uses a separate, bounded preview allowance: one 160 ms tone within a one-second activation window. Gameplay audio remains behind the normal pause guard. Closing Settings, muting, choosing zero effects volume, backgrounding or expiry cancels the preview; stale Settings buttons cannot start it. Its status describes the engine/attempt and never claims that a physical speaker was heard.

## Offline behavior

The service-worker cache is scoped to its deployment path. Only game entry navigation can replace the cached game; QA documents cannot poison it. Network failures and unsuccessful server responses fall back to the saved game. A new worker waits for existing clients to finish. Candidate preview caches cannot delete the public game's cache.

## Tests and source guidance

Run `npm test` and read `docs/TEST_RESULTS.md` for the exact tested build and browser observations. New coverage includes startup, audio, Resort menus/layout budgets, camera/navigation and offline scope/recovery. Browser viewport inspection is distinct from Safari, actual touch events, motion sensors and native iPhone validation.

Design guidance was reviewed from the first-party projects below. No Phaser, PixiJS or Howler runtime dependency was added:

- Phaser camera skill: https://github.com/phaserjs/phaser/blob/master/skills/cameras/SKILL.md — viewport/world separation, camera interpolation, independent HUD and input projection.
- PixiJS performance skill: https://github.com/pixijs/pixijs/blob/dev/skills/pixijs-performance/SKILL.md — avoid unnecessary drawing and cull against the view.
- Howler mobile audio documentation: https://github.com/goldfire/howler.js#mobilechrome-playback — gesture-based activation and silent buffer unlock.
- Apple Web Audio guide: https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/Using_HTML5_Audio_Video/PlayingandSynthesizingSounds/PlayingandSynthesizingSounds.html — activation from an explicit user action.

## Remaining release work

The native Xcode project still needs compilation, signing, installed iPhone testing and TestFlight. Device checks include tilt permission/sign/feel, safe areas with actual Safari chrome, audible output and silent switch behavior, interruption recovery, touch combinations, save continuity, performance and thermal/battery testing. Publisher/store decisions remain separate. Do not mark these passed from source or desktop-browser tests.
