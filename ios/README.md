# iPhone build

## Project

Open `SkiRetro.xcodeproj` in Xcode on a Mac. The project uses SwiftUI and WKWebView and has no third-party native packages. The deployment target is iOS 16.0, iPhone only, with portrait first and both landscape orientations available. Confirm this support range against actual test devices before release.

The app loads the bundled `www/index.html` using `loadFileURL(_:allowingReadAccessTo:)`, restricted to the game directory. Native navigation accepts bundled files only. Remote executable code, ads, analytics and account services are not included.

The existing mountain icon has been exported into an AppIcon asset catalog, including its opaque 1024px store asset. `LaunchBackground` uses the existing teal. Game artwork and music remain in the HTML file.

## Build and run

1. Install a currently accepted Xcode and iOS SDK on a Mac.
2. Open the project and select the SkiRetro scheme.
3. Set Signing & Capabilities to your Apple Developer team. Replace the sample bundle ID with your registered ID.
4. Select an iPhone Simulator and Run. Complete the UI checks, then repeat on a physical iPhone.
5. For a distribution archive, select a generic iOS device and Product → Archive.

The command-line build script also requires Node.js 18 or later, because it runs the game regression checks before building or exporting. Run these commands from the project root.

Equivalent command-line build:

```sh
bash tools/ios-build.sh --simulator
```

Archive with your actual identifiers:

```sh
SKIRETRO_TEAM_ID=YOUR_TEAM_ID SKIRETRO_BUNDLE_ID=YOUR_REGISTERED_ID bash tools/ios-build.sh --archive
```

Copy `ExportOptions.example.plist` to a private working file, enter your team ID and review its export settings against your installed Xcode. Then:

```sh
SKIRETRO_EXPORT_OPTIONS=/absolute/path/to/ExportOptions.plist bash tools/ios-build.sh --export
```

The script exports locally. Once the local build and physical-device prerequisites in docs/RELEASE_CHECKLIST.md pass, upload through Xcode Organizer or your established App Store Connect workflow. Install and test the processed TestFlight build, record that evidence, then run the complete release gate before App Store submission. Keep signing credentials outside this repository.

## Native behaviour

- An inactive scene or audio interruption sends a lifecycle event to pause the game, clear held inputs and flush the current save.
- Returning to the foreground leaves an interrupted activity paused until the player chooses Resume.
- The audio session uses `.ambient`, respecting the silent switch and allowing other audio to continue.
- The haptic bridge is narrow and rate limited. It uses the existing game haptics setting.
- Tilt steering uses Core Motion after the player enables Tilt. Gravity samples remain on the device and are not persisted or sent to a server. The native host stops sampling on app inactivity, reload, navigation and WebKit failure; JavaScript explicitly requests a new stream when needed.
- WebKit uses its persistent data store. A versioned local save backup is written atomically into Application Support, excluded from iCloud backup. Restoration compares versions/revisions before replacing web data.
- A WebKit content-process restart returns to the title and Continue Day rather than resuming a moving skier without the player’s input.
- The loading curtain blocks interaction until backup restoration has finished.

## Portrait and native tilt contract

The bundled `file://` page uses a native Core Motion bridge, with the same calibration and steering logic as the browser build. It does not depend on browser motion permission behavior for a local-file origin. The host includes `NSMotionUsageDescription` explaining why motion is used.

`window.SkiRetroNativeEnvironment` advertises `bridgeVersion:2` and `motion:true`. Only the bundled main frame can use the existing `window.webkit.messageHandlers.skiretroNative` endpoint.

- Send `{type:'motionStart'}` after the player enables Tilt. On foreground return, the web controller restarts sampling and calibration only if Tilt was already enabled; gameplay remains paused until Resume. Send `{type:'motionStop'}` when motion is disabled or the app becomes inactive.
- Listen on `document` for `skiretro:motion`; its detail is `{source:'native', gravity:{x,y,z}, timestamp, sentAt, screenAngle}`. Gravity is in units of g, using Core Motion's physical device axes: right is positive x, top is positive y, and toward the viewer is positive z. At upright portrait rest gravity is approximately `{x:0,y:-1,z:0}`.
- `screenAngle` follows WebKit: portrait 0, UIKit landscapeRight 90, upside-down 180, UIKit landscapeLeft 270. Do not substitute the oppositely named `UIDeviceOrientation` enum.
- Listen for `skiretro:motionstatus` with detail `{status:'started'|'stopped'|'unavailable'|'error'}`. A start status confirms the service was requested; wait for actual valid samples before enabling steering. Unavailable hardware or a stalled stream leaves touch controls available.

There is one `CMMotionManager`. The host polls the newest gravity sample at 30 Hz, with no compass calibration or north-heading dependency. Samples must be finite, newer than the current session, and under 0.5 seconds old. Only one motion-to-JavaScript call can be in flight; extra samples are dropped instead of accumulating delayed turns. The embedded dispatcher also drops samples that spent over 0.5 seconds waiting for WebKit, using the epoch-millisecond `sentAt` field. A stream with no fresh samples or a stuck JavaScript callback for three seconds stops with an error status. Session numbers reject old timer and JavaScript callbacks after stop/reload.

The sensor timestamp is monotonic system time in seconds, not a JavaScript `Date`. The web controller uses its own receive-time freshness checks and owns neutral calibration, sensitivity, dead zone, screen-coordinate conversion and touch priority.

Physical-device checks still required: left/right sign in portrait and both landscapes; denied/unavailable motion; enable, disable and recalibrate; interruption, lock/unlock and Resume; multitouch with tilt; low battery/performance profiling. Simulator/Node checks cannot establish these hardware outcomes.

## Verification boundaries

Native source and bundle configuration can be reviewed here. macOS, Xcode, signing, real iPhone touch/audio/performance and TestFlight are external checks and are explicitly recorded as not run. Do not turn these into passed entries without build logs or device evidence for this exact game hash.

Official API references:

- [WKWebView local file loading](https://developer.apple.com/documentation/webkit/wkwebview/loadfileurl(_:allowingreadaccessto:))
- [Ambient audio session](https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/ambient)
- [Core Motion manager: use one manager, poll newest values for games and stop unused services](https://developer.apple.com/documentation/coremotion/cmmotionmanager)
- [Processed device-motion data and lifecycle/battery guidance](https://developer.apple.com/documentation/coremotion/getting-processed-device-motion-data)
- [Motion usage description](https://developer.apple.com/documentation/bundleresources/information-property-list/nsmotionusagedescription)
- [WKWebView motion permission delegate](https://developer.apple.com/documentation/webkit/wkuidelegate/webview(_:requestdeviceorientationandmotionpermissionfor:initiatedbyframe:decisionhandler:))
- [WebKit's UIKit-to-screen-angle mapping](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/ios/WKWebViewIOS.mm)
- [App Store submission](https://developer.apple.com/app-store/submitting/)
