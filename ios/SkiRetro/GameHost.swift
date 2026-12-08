import Foundation
import SwiftUI
import WebKit
import AVFoundation
import CoreMotion
import UIKit

typealias WKGameView = WKWebView

/// The game remains the bundled, offline HTML build. The bridge exposes only
/// haptics, opt-in tilt samples, lifecycle and private local save backup.
@MainActor
final class GameHost: NSObject, ObservableObject, WKNavigationDelegate, WKScriptMessageHandler {
    @Published var loadError: String?
    @Published var isLoading = true
    let webView: WKWebView
    private let saveQueue = DispatchQueue(label: "SkiRetro.saveBackup")
    private let maximumSaveBytes = 24 * 1024 * 1024
    private var ready = false
    private var active = false
    private var restoredBackup = false
    private var loadGeneration = 0
    private var currentNavigation: WKNavigation?
    private var lastSentActivity: Bool?
    private var previousHaptic = Date.distantPast
    private var backgroundTask: UIBackgroundTaskIdentifier = .invalid
    private var backgroundSaveGeneration = 0
    private let motionManager = CMMotionManager()
    private var motionTimer: Timer?
    private var motionSession = 0
    private var motionStartedAt: TimeInterval = 0
    private var lastMotionTimestamp: TimeInterval = 0
    private var lastMotionReceivedAt: TimeInterval = 0
    private var motionJavaScriptInFlight = false
    private var motionJavaScriptStartedAt: TimeInterval = 0

    // Arguments are bridged as values, never interpolated into executable script.
    private static let motionEventScript = """
    const age = Date.now() - sample.sentAt;
    if (!Number.isFinite(age) || age < 0 || age > 500) return false;
    document.dispatchEvent(new CustomEvent('skiretro:motion', {detail:sample}));
    """
    private static let motionStatusScript = """
    document.dispatchEvent(new CustomEvent('skiretro:motionstatus', {detail:{status}}));
    """

    nonisolated private static var saveURL: URL {
        let directory = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("SkiRetro", isDirectory: true)
        return directory.appendingPathComponent("save-v1.json")
    }

    override init() {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = .all
        let environment = WKUserScript(
            source: "window.SkiRetroNativeEnvironment = Object.freeze({platform:'iOS',bridgeVersion:2,motion:true});",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        configuration.userContentController.addUserScript(environment)
        webView = WKWebView(frame: .zero, configuration: configuration)
        super.init()
        configuration.userContentController.add(WeakScriptHandler(self), name: "skiretroNative")
        webView.navigationDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0, green: 0.5, blue: 0.5, alpha: 1)
        webView.scrollView.backgroundColor = webView.backgroundColor
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsLinkPreview = false
        if #available(iOS 16.4, *) {
            #if DEBUG
            webView.isInspectable = true
            #else
            webView.isInspectable = false
            #endif
        }
        // Respect the silent switch and allow the player's existing audio to continue.
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        loadGame()
    }

    deinit {
        motionTimer?.invalidate()
        motionManager.stopDeviceMotionUpdates()
    }

    func loadGame() {
        stopMotion(notify: false)
        loadGeneration += 1
        lastSentActivity = nil
        ready = false
        restoredBackup = false
        isLoading = true
        loadError = nil
        guard let folder = Bundle.main.resourceURL?.appendingPathComponent("www", isDirectory: true),
              FileManager.default.fileExists(atPath: folder.appendingPathComponent("index.html").path) else {
            loadError = "The game files could not be opened. Please reinstall this build."
            return
        }
        currentNavigation = webView.loadFileURL(folder.appendingPathComponent("index.html"), allowingReadAccessTo: folder)
    }

    func setActive(_ isActive: Bool) {
        active = isActive
        // Do this before the readiness/de-duplication guard: sensors must also
        // stop during a reload, interrupted restore, or repeated inactive event.
        if !isActive { stopMotion() }
        guard ready, lastSentActivity != isActive else { return }
        lastSentActivity = isActive
        let generation = loadGeneration
        if !isActive { backgroundSaveGeneration += 1 }
        let saveGeneration = backgroundSaveGeneration
        if !isActive && backgroundTask == .invalid {
            backgroundTask = UIApplication.shared.beginBackgroundTask(withName: "Save ski day") { [weak self] in
                self?.endBackgroundTask()
            }
        }
        let task = backgroundTask
        let flag = isActive ? "true" : "false"
        let script = """
        (() => {
          document.dispatchEvent(new CustomEvent('skiretro:lifecycle', {detail:{active:\(flag)}}));
          if (!\(flag) && window.SkiRetroPersistence) {
            // The lifecycle listener just captured this state. Export that exact
            // prepared snapshot without building the world graph a second time.
            return window.SkiRetroPersistence.exportSave({flush:false});
          }
          return null;
        })()
        """
        webView.evaluateJavaScript(script) { [weak self] result, _ in
            guard let self = self else { return }
            if generation == self.loadGeneration, let text = result as? String { self.storeBackup(text) }
            if !isActive {
                // Wait for queued atomic writes; a foreground-only callback must not
                // prematurely end the background save's task.
                self.saveQueue.async { [weak self] in
                    DispatchQueue.main.async {
                        self?.endBackgroundTask(expected: task, saveGeneration: saveGeneration)
                    }
                }
            }
        }
        // Returning to the foreground deliberately leaves an interrupted run paused.
        // JavaScript explicitly requests fresh samples after the player resumes.
    }

    private func sendMotionStatus(_ status: String) {
        guard ready else { return }
        webView.callAsyncJavaScript(Self.motionStatusScript, arguments: ["status": status], in: nil, in: .page) { _ in }
    }

    private func startMotion() {
        guard ready, active else {
            sendMotionStatus("stopped")
            return
        }
        guard motionManager.isDeviceMotionAvailable,
              CMMotionManager.availableAttitudeReferenceFrames().contains(.xArbitraryZVertical) else {
            sendMotionStatus("unavailable")
            return
        }
        if motionTimer != nil {
            sendMotionStatus("started")
            return
        }
        motionSession += 1
        let session = motionSession
        motionStartedAt = ProcessInfo.processInfo.systemUptime
        lastMotionReceivedAt = motionStartedAt
        lastMotionTimestamp = 0
        motionJavaScriptInFlight = false
        // A gravity-only reference avoids compass calibration or a north heading.
        // Polling the newest sample is Apple's recommended approach for games.
        motionManager.deviceMotionUpdateInterval = 1.0 / 30.0
        motionManager.startDeviceMotionUpdates(using: .xArbitraryZVertical)
        let timer = Timer(timeInterval: 1.0 / 30.0, repeats: true) { [weak self] _ in
            Task { @MainActor [weak self] in self?.sampleMotion(session: session) }
        }
        motionTimer = timer
        RunLoop.main.add(timer, forMode: .common)
        sendMotionStatus("started")
    }

    private func stopMotion(notify: Bool = true) {
        motionSession += 1
        motionTimer?.invalidate()
        motionTimer = nil
        motionManager.stopDeviceMotionUpdates()
        motionJavaScriptInFlight = false
        lastMotionTimestamp = 0
        if notify { sendMotionStatus("stopped") }
    }

    private func sampleMotion(session: Int) {
        guard session == motionSession, ready, active, motionTimer != nil else { return }
        let now = ProcessInfo.processInfo.systemUptime
        if motionJavaScriptInFlight, now - motionJavaScriptStartedAt > 3 {
            stopMotion(notify: false)
            sendMotionStatus("error")
            return
        }
        guard let data = motionManager.deviceMotion,
              data.timestamp.isFinite, data.timestamp >= motionStartedAt,
              data.timestamp > lastMotionTimestamp,
              now - data.timestamp >= 0, now - data.timestamp < 0.5,
              data.gravity.x.isFinite, data.gravity.y.isFinite, data.gravity.z.isFinite else {
            // A denied/unavailable or stalled sensor must never leave held steering.
            if now - lastMotionReceivedAt > 3 {
                stopMotion(notify: false)
                sendMotionStatus("error")
            }
            return
        }
        lastMotionTimestamp = data.timestamp
        lastMotionReceivedAt = now
        // Discard samples while WebKit is busy; never queue a backlog of old turns.
        guard !motionJavaScriptInFlight else { return }
        motionJavaScriptInFlight = true
        motionJavaScriptStartedAt = now
        let sample: [String: Any] = [
            "source": "native",
            "gravity": ["x": data.gravity.x, "y": data.gravity.y, "z": data.gravity.z],
            "timestamp": data.timestamp,
            "sentAt": Date().timeIntervalSince1970 * 1000,
            "screenAngle": motionScreenAngle()
        ]
        webView.callAsyncJavaScript(Self.motionEventScript, arguments: ["sample": sample], in: nil, in: .page) {
            [weak self] result in
            guard let self = self, session == self.motionSession else { return }
            self.motionJavaScriptInFlight = false
            if case .failure = result {
                self.stopMotion(notify: false)
                self.sendMotionStatus("error")
            }
        }
    }

    private func motionScreenAngle() -> Int {
        // Match WebKit's deviceOrientationForUIInterfaceOrientation mapping;
        // UIKit interface landscape names are opposite to UIDeviceOrientation.
        switch webView.window?.windowScene?.interfaceOrientation {
        case .landscapeLeft: return 270
        case .landscapeRight: return 90
        case .portraitUpsideDown: return 180
        default: return 0
        }
    }

    private func endBackgroundTask(expected: UIBackgroundTaskIdentifier? = nil, saveGeneration: Int? = nil) {
        if let expected = expected, expected != backgroundTask { return }
        // A rapid foreground/background cycle may reuse the same UIKit task.
        // Only its newest suspend callback may finish that shared save window.
        if let saveGeneration = saveGeneration, saveGeneration != backgroundSaveGeneration { return }
        if backgroundTask != .invalid {
            UIApplication.shared.endBackgroundTask(backgroundTask)
            backgroundTask = .invalid
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard navigation === currentNavigation else { return }
        let target = Self.saveURL
        let generation = loadGeneration
        let maximumBytes = maximumSaveBytes
        saveQueue.async { [weak self] in
            let result: Result<Data?, Error>
            do {
                if FileManager.default.fileExists(atPath: target.path) {
                    let data = try Data(contentsOf: target)
                    // An oversized file may belong to a future format. Keep it
                    // protected rather than guessing that it is safe to replace.
                    guard data.count <= maximumBytes else {
                        throw CocoaError(.fileReadCorruptFile)
                    }
                    result = .success(data)
                } else { result = .success(nil) }
            } catch { result = .failure(error) }
            DispatchQueue.main.async {
                guard let self = self, generation == self.loadGeneration else { return }
                switch result {
                case .failure(let error):
                    self.failRestore(error.localizedDescription, generation: generation)
                case .success(let backupData):
                    // Always verify that the bundled persistence API booted, even on a
                    // first launch. Argument bridging never interpolates saved data.
                    let script = """
                    const persistence = window.SkiRetroPersistence;
                    if (!persistence || typeof persistence.importSave !== 'function' ||
                        typeof persistence.flush !== 'function' || typeof persistence.exportSave !== 'function' ||
                        typeof persistence.assessNativeBackup !== 'function') {
                      throw new Error('Game persistence did not initialise');
                    }
                    if (backup === null && !backupInvalid) return {ok:true};
                    const assessment = persistence.assessNativeBackup(backup, {backupInvalid});
                    if (assessment.classification === 'unsupported') {
                      return {ok:false, unsupported:true, reason:assessment.reason};
                    }
                    if (assessment.classification === 'corrupt') {
                      return {
                        ok:false,
                        quarantineBackup:assessment.primaryValid === true && assessment.primaryLoaded === true && assessment.canRecoverFromPrimary === true,
                        reason:assessment.reason
                      };
                    }
                    return persistence.importSave(backup, {onlyIfNewer:true});
                    """
                    let backup = backupData.flatMap { String(data: $0, encoding: .utf8) }
                    let argument: Any = backup.map { $0 as Any } ?? NSNull()
                    let backupInvalid = backupData != nil && backup == nil
                    self.webView.callAsyncJavaScript(script, arguments: ["backup": argument, "backupInvalid": backupInvalid], in: nil, in: .page) {
                        [weak self] result in
                        guard let self = self, generation == self.loadGeneration else { return }
                        switch result {
                        case .success(let value):
                            guard let response = value as? [String: Any] else {
                                self.failRestore("Unexpected restore response", generation: generation)
                                return
                            }
                            if response["quarantineBackup"] as? Bool == true, let data = backupData {
                                self.quarantineBackup(data, generation: generation)
                            } else if response["unsupported"] as? Bool == true {
                                self.failRestore(response["reason"] as? String ?? "Unsupported save", generation: generation, unsupported: true)
                            } else if response["ok"] as? Bool == true ||
                                response["reason"] as? String == "Current save is newer or equal" {
                                self.finishRestore(generation: generation)
                            } else {
                                self.failRestore(response["reason"] as? String ?? "Restore failed", generation: generation)
                            }
                        case .failure(let error):
                            self.failRestore(error.localizedDescription, generation: generation)
                        }
                    }
                }
            }
        }
    }

    private func quarantineBackup(_ original: Data, generation: Int) {
        guard generation == loadGeneration else { return }
        // The JavaScript assessment has verified the actual durable primary save.
        // Preserve the damaged recovery bytes before any fresh backup can be written.
        saveQueue.async { [weak self] in
            let result: Result<Void, Error>
            do {
                let source = Self.saveURL
                guard try Data(contentsOf: source) == original else {
                    throw CocoaError(.fileReadUnknown)
                }
                let destination = source.deletingLastPathComponent()
                    .appendingPathComponent("save-recovery-\(UUID().uuidString).data")
                try FileManager.default.moveItem(at: source, to: destination)
                var recoveryFile = destination
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try? recoveryFile.setResourceValues(values)
                result = .success(())
            } catch { result = .failure(error) }
            DispatchQueue.main.async {
                guard let self = self, generation == self.loadGeneration else { return }
                switch result {
                case .success:
                    self.finishRestore(generation: generation)
                case .failure(let error):
                    self.failRestore(error.localizedDescription, generation: generation)
                }
            }
        }
    }

    private func finishRestore(generation: Int) {
        guard generation == loadGeneration else { return }
        restoredBackup = true
        ready = true
        isLoading = false
        webView.evaluateJavaScript("window.SkiRetroPersistence?.flush('native-ready');")
        setActive(active)
    }

    private func failRestore(_ reason: String, generation: Int, unsupported: Bool = false) {
        guard generation == loadGeneration else { return }
        stopMotion(notify: false)
        // Keep the recovery file intact. In particular, do not flush boot defaults
        // after a rejected import, missing bridge, or terminated WebKit process.
        ready = false
        restoredBackup = false
        isLoading = false
        loadError = unsupported
            ? "This saved game needs a newer version of SkiRetro. Update the app to continue. Your saved progress has been kept."
            : "Saved progress could not be restored. Your recovery copy has been kept. Tap Try again to reload."
        #if DEBUG
        print("SkiRetro restore unavailable: \(reason)")
        #endif
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        guard navigation === currentNavigation else { return }
        stopMotion(notify: false)
        loadError = "The game could not start. Your saved progress is kept on this device."
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        guard navigation === currentNavigation else { return }
        stopMotion(notify: false)
        loadError = "The game could not start. Tap Try again to reload it."
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // Recovery returns to the title's Continue Day, never resumes a moving skier unseen.
        loadGame()
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url,
              let root = Bundle.main.resourceURL?.appendingPathComponent("www", isDirectory: true) else {
            decisionHandler(.cancel)
            return
        }
        let rootPath = root.standardizedFileURL.path + "/"
        let allowed = url.isFileURL && url.standardizedFileURL.path.hasPrefix(rootPath)
        if allowed, navigationAction.targetFrame?.isMainFrame == true { stopMotion(notify: false) }
        decisionHandler(allowed ? .allow : .cancel)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.name == "skiretroNative",
              message.webView === webView,
              let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "motionStart":
            startMotion()
        case "motionStop":
            stopMotion()
        case "saveBackup":
            if let payload = body["payload"] as? String { storeBackup(payload) }
        case "clearBackup":
            saveQueue.async {
                let canonical = Self.saveURL
                let directory = canonical.deletingLastPathComponent()
                guard let files = try? FileManager.default.contentsOfDirectory(
                    at: directory, includingPropertiesForKeys: [.isRegularFileKey], options: []
                ) else { return }
                for file in files {
                    let name = file.lastPathComponent
                    let prefix = "save-recovery-"
                    let suffix = ".data"
                    let isRecovery = name.hasPrefix(prefix) && name.hasSuffix(suffix) &&
                        UUID(uuidString: String(name.dropFirst(prefix.count).dropLast(suffix.count))) != nil
                    guard name == canonical.lastPathComponent || isRecovery,
                          (try? file.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true else { continue }
                    // Reset also removes every raw recovery file this app created.
                    // Other files in Application Support are outside this operation.
                    try? FileManager.default.removeItem(at: file)
                }
            }
        case "haptic":
            guard active, Date().timeIntervalSince(previousHaptic) >= 0.07 else { return }
            previousHaptic = Date()
            let duration = (body["duration"] as? Double) ?? 20
            let style: UIImpactFeedbackGenerator.FeedbackStyle = duration > 70 ? .medium : .light
            UIImpactFeedbackGenerator(style: style).impactOccurred()
        default:
            break
        }
    }

    nonisolated private static func saveOrder(_ data: Data) -> (revision: Double, savedAt: Double)? {
        guard let object = try? JSONSerialization.jsonObject(with: data),
              let bundle = object as? [String: Any],
              let version = bundle["version"] as? NSNumber, version.doubleValue == 2,
              let revisionValue = bundle["revision"] as? NSNumber,
              let timestampValue = bundle["savedAt"] as? NSNumber else { return nil }
        let revision = revisionValue.doubleValue
        let timestamp = timestampValue.doubleValue
        guard revision.isFinite, revision >= 0, revision <= 9_007_199_254_740_991,
              revision.rounded(.down) == revision, timestamp.isFinite, timestamp >= 0 else { return nil }
        return (revision, timestamp)
    }

    private func storeBackup(_ text: String) {
        // Boot-time defaults must never overwrite a recovery copy before import.
        guard restoredBackup, let data = text.data(using: .utf8), data.count <= maximumSaveBytes,
              let incoming = Self.saveOrder(data) else { return }
        saveQueue.async {
            do {
                let file = Self.saveURL
                if let existingData = try? Data(contentsOf: file), let existing = Self.saveOrder(existingData),
                   existing.revision > incoming.revision ||
                    (existing.revision == incoming.revision && existing.savedAt >= incoming.savedAt) {
                    // JS can post a fresh recovery copy on quota failure, then return
                    // an older durable export. Late callbacks must never roll it back.
                    return
                }
                try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
                try data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
                // This is a local recovery copy; keep it out of iCloud device backups.
                var localFile = file
                var values = URLResourceValues()
                values.isExcludedFromBackup = true
                try localFile.setResourceValues(values)
            } catch {
                // WebKit's own guarded durable save remains authoritative. A failed
                // second copy never reports that the primary game save succeeded.
                #if DEBUG
                print("SkiRetro native backup unavailable: \(error.localizedDescription)")
                #endif
            }
        }
    }
}

@MainActor
private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) {
        self.target = target
        super.init()
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(userContentController, didReceive: message)
    }
}
