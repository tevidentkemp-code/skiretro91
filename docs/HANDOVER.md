# SKI GAME handover

## Objective and preservation rule

Prepare the supplied SkiRetro ’91 game for an iPhone App Store release, fixing the audited defects across seven work groups. The 8 December 2026 update adds full-height Resort phone UX, a consolidated Pause menu, speed-responsive camera, clear navigation, reliable gesture-based audio activation and an original animated arcade launch flow. Optional left/right tilt steering is retained. Preserve the original skiing content and tuning except for deliberate correctness fixes and the explicitly requested input/layout changes. Do not rewrite the game or remove its missions, resorts, modes, music or pixel art as a shortcut to shipping.

The unchanged source is baseline/RetroSki91.original.html, SHA-256 e6f990591602d56bc6a97657ef18bc04a97f3f8b7af59bf807bd86438579772f. The runtime source is www/index.html. There are three modes, 13 areas, 40 missions and 76 mission steps. Tests protect 157 content/tuning declarations against the original source.

## Project structure

- www/index.html: complete HTML/CSS/JavaScript game, with one main JavaScript closure.
- www/manifest.webmanifest, sw.js and icons: web-preview offline resources. The native app uses bundled files and does not register a service worker.
- www/qa/portrait.html: responsive viewport review page. This assists layout inspection; it is not a hardware motion test or a replacement for Safari device testing.
- ios/SkiRetro.xcodeproj: shared SkiRetro scheme, iPhone target, iOS 16 minimum, portrait plus landscape left/right. Bundles the canonical www folder directly.
- ios/SkiRetro/GameHost.swift: WKWebView host, restricted file navigation, lifecycle bridge, native haptics, opt-in Core Motion sampling and atomic local save recovery.
- ios/SkiRetro/SkiRetroApp.swift: SwiftUI shell, loading/recovery screen, scene and audio-interruption events.
- ios/SkiRetro/Info.plist and PrivacyInfo.xcprivacy: app configuration and current no-tracking/no-collected-data declarations. Reassess if SDKs or services are added.
- tests/harness.cjs: executes the real inline game script in a Node VM with minimal DOM/canvas/audio/storage doubles. It is not a browser.
- tests/*.test.cjs: regression checks, discovered by tests/run-all.cjs.
- tools/content-invariants.cjs and docs/CONTENT_BASELINE.json: original-content fingerprints.
- tools/build-fingerprint.mjs: hashes native project/runtime/assets plus web runtime/assets for release evidence.
- tools/release-gate.mjs: checks publisher decisions, required verification categories, actual evidence paths, build-input identity and the tested archive hash.
- release/: store-copy/privacy drafts, configuration and external-device evidence records.
- docs/PORTRAIT_TILT.md: input mapping, calibration/dead-zone constants, sensor lifecycle, native contract, references and verification matrix.

## Web publication

The live web URL is https://tevidentkemp-code.github.io/skiretro91/ and the repository is https://github.com/tevidentkemp-code/skiretro91. Exact public commit, Pages deployment, served-byte fingerprint and browser observations are recorded in docs/TEST_RESULTS.md and docs/verification-report.json. Served bytes and rendered interaction checks are separate evidence.

The public `main` branch contains the web bundle. The `iphone-source` branch contains the complete development project with native source, tests, build tools and release checks. Its tree is curated separately; private Drive links and the internal workbook are excluded. Keep signing material and private project records out of both public branches. The native project bundles `www`, so the source branch retains that directory structure.

GitHub Pages uses the main branch, root folder. Relative asset URLs support `/skiretro91/`. The worker uses a deployment-scope cache prefix and `resort-ux-1` version, prefers portrait in the manifest, and lets an existing game finish before a new worker activates. Only entry-page navigation can replace the offline game; QA pages and other deployment scopes stay separate. Network failures and unsuccessful server responses use the cached entry. Verify content retrieval and deploy success for the exact public head. Confirm live interaction separately from an HTTP/content check.

## Repair design

### 1. iPhone foundation

The wrapper loads the game offline through WKWebView using a persistent data store. It does not add remote game code, accounts, ads, analytics or in-app purchases. Native source and packaging have been reviewed; compilation and real-device validation require a Mac/Xcode and actual iPhones.

### 2. Skiing fairness

The frame loop accumulates a fixed 1/60-second simulation step and renders at the display cadence. This preserves the original 60 Hz tuning. Collision checks sweep the player’s motion segment, including relative NPC motion, through existing hit boxes. Slalom uses the crossing position at the gate plane. The occupied-lift exemption applies to that lift during its queue/ride/unload; other infrastructure remains solid. Solid terrain no longer becomes permanently non-collidable after one hit. Ramps/moguls keep their original one-shot behaviour. The duplicate resort dog/Ski-Doo timer block has been removed.

### 3. Menus, time and interruptions

Overlay-return helpers restore the underlying screen, including title resort selection and results. A separate pause curtain retains the actual activity state. isGamePaused(), clearGamePause() and checkpointUnderlyingMode() are shared integration helpers. update() exits before any time/physics changes while paused/inactive, and central day closing runs around the remaining update branches. G is the map shortcut; Tab remains available for native focus navigation. P pauses consistently, including battle; Guard remains 5.

### 4. Missions and persistence

Track Target selects guidance for the existing mission. Stable objective identifiers retain collected/cleared state after linked-area travel. The save system uses a complete versioned bundle for Passport and active run, rather than separate independently written wallet/checkpoint records. Graph encoding retains shared references between lifts, queues, rides, scenery and activities. Sprite recipes recreate runtime canvases; cosmetic trails/particles/popups are omitted.

Persistence validates input, handles storage failure, rolls back failed durable purchases, migrates legacy Passport data and provides Continue Day. Invalid/unsupported save handling protects recovery data. Full reset must invalidate live state as well as saved data and native backups. Read the persistence source comments and regression tests before changing any wallet or mission write path.

### 5. iPhone interface

HD text positioning uses actual canvas-to-CSS scaling, with safe-area handling and responsive menu/touch layouts. Touch pointers are released on cancellation, activity changes and interruptions. Canvas mode reveals a four-direction pad for Basher driving. Choice cards are semantic buttons; sliders are named; focus handling preserves keyboard control operation.

Resort uses a full-height phone view with one Pause button, a compact radar and live status, and an action lane clear of thumb controls. The Pause menu exposes all former toolbar actions, full statistics and backpack use. It preserves actual activity-overlay DOM nodes while visiting details so event handlers survive return. Short phone heights prioritize contextual actions and urgent conditions over secondary telemetry. Other modes retain their existing gameplay HUD.

Tilt is an optional adapter to the original seven discrete headings. Calibration, sensitivity, smoothing, hysteresis and physics are retained. Calibrated tilt skiing uses Jump at bottom left and BREAK/UP/Plow/Tuck at bottom right, without manual turn buttons or canvas steering. Tilt off, failed/unavailable motion and non-ski activities restore directions; keyboard turns retain priority. In Resort, held tilt repeats stationary lateral steps; centring stops stepping. Other modes retain their existing stopped controls. Narrow virtual width remains 240 units; resizing preserves the run.

The launch shell has explicit arcade/modes/info/resorts states, connected-node guards, gesture-based sound activation, preserved Continue and proper back/detail return. The camera transforms only the world, including culling, HD labels and inverse click projection. Existing route data supplies the dotted snow guidance and compact map. Read docs/RESORT_UX.md before altering these integrations.

### 6. Performance and polish

Passport data is loaded into a guarded cache; HUD balance reads avoid disk access. Rendering shares its route result and skips a hidden minimap. Copy refers to the selected resort, correct coin currency and four travel groups. Reduced-motion preferences disable decorative motion. Source-level improvements do not establish actual iPhone frame rate, thermal behaviour or battery life; measure those on device.

### 7. Release preparation

The original icon has been exported as opaque RGB AppIcon assets. Store text, a privacy-policy draft, build/archive/export commands, verification records and a full device checklist are included. Publisher identity, rights confirmation, pricing, territories, working public URLs, age questionnaire, screenshots and Apple submission require real completion. Never mark these complete from source tests.

## Native bridge contract

window.webkit.messageHandlers.skiretroNative.postMessage accepts only the narrow message types used by the game: haptic, saveBackup, clearBackup, motionStart and motionStop. The host advertises bridgeVersion 2 and motion capability. It dispatches document events skiretro:motion, skiretro:motionstatus and skiretro:lifecycle. Native motion stops on inactivity/reload; the web controller explicitly requests a fresh stream for already-enabled Tilt on foregrounding, recalibrating while gameplay remains paused. The game exposes window.SkiRetroPersistence for flush, exportSave, importSave, status and assessNativeBackup. Suspend dispatches the lifecycle event once, then reads the prepared save using exportSave({flush:false}); it must not capture the world again.

The wrapper blocks interaction until save recovery has been checked. A failed or unsupported restore must not flush boot defaults over a recovery file. A corrupt native backup can recover from the browser primary only after a fresh full validation; the host quarantines the damaged bytes before enabling writes. Unsupported newer saves remain protected. Full reset clears the canonical native backup and its app-owned recovery files. Writes are ordered by revision then timestamp, and callbacks from replaced page generations are ignored. File writes use a serial queue and atomic replacement in Application Support. Changes to this contract need paired JS/native review. Detailed schema and recovery rules are in docs/PERSISTENCE_HANDOVER.md.

## How to continue

The Resort update has a complete Node regression run and a separate rendered Chrome review. Read docs/TEST_RESULTS.md for the exact build, counts, observed viewports and remaining hardware limits; older classic-layout receipts in Git history do not describe this revision. Native compilation and physical iPhone verification remain open.

1. Read docs/STATIONARY_TILT.md, docs/TEST_RESULTS.md and the BUILD LOG workbook before changing source. Confirm the exact source/build fingerprints.
2. Run npm test. If a regression appears, reproduce it in the real source, fix its cause, and add only the test needed to protect that behaviour.
3. Open the Xcode project on a Mac, supply the real developer team/bundle ID and build the shared scheme. Resolve compiler/validation findings before device testing.
4. Perform docs/RELEASE_CHECKLIST.md on representative iPhones. Save recordings, logs and results with device/iOS/build identity. Include install-over-update tests and interrupted save recovery.
5. Complete release/release-config.json and release/device-verification.json using real evidence. Use node tools/build-fingerprint.mjs for the exact runtime inputs and SHA-256 the tested exported IPA.
6. Capture store screenshots from that build, complete privacy/age/rights metadata, upload to TestFlight, install the processed build and repeat the release smoke checks.
7. Update HOW TO USE, the TASK/BUILD LOG/HANDOVER workbook tabs and test evidence after each material change. Keep credentials out of code, logs and documents.

## Remaining environment limits

This implementation environment is Linux and has no Xcode, Swift compiler, connected iPhone or App Store Connect/TestFlight tools. Node VM tests do not establish DOM layout, actual touch-event ordering, sensor permission prompts, physical steering feel, sound output, native compilation or device performance. A public deployment/content check and any desktop viewport inspection are narrower than physical iPhone validation. Keep each form of evidence separate and record actual browser/device work in docs/TEST_RESULTS.md. These are specific open verification gates, not passed checks.

## Required user records

The project includes a HOW TO USE document and a BUILD LOG spreadsheet in the user’s SKI GAME Google Drive folder. The workbook has exactly TASK, BUILD LOG and HANDOVER tabs. Private document links and the workbook export remain in the private project records. The public source branch includes the corresponding Markdown instructions and task data; access to the private documents is not needed to build or test the game.
