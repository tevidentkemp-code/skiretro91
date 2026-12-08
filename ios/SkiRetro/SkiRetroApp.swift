import SwiftUI
import AVFoundation

@main
@MainActor
struct SkiRetroApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @StateObject private var host = GameHost()

    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 0, green: 0.5, blue: 0.5).ignoresSafeArea()
                GameWebView(host: host).ignoresSafeArea()
                    .allowsHitTesting(!host.isLoading && host.loadError == nil)
                    .accessibilityHidden(host.isLoading || host.loadError != nil)
                if host.isLoading && host.loadError == nil {
                    ZStack {
                        Color(red: 0, green: 0.5, blue: 0.5).ignoresSafeArea()
                        ProgressView("Opening ski day…").tint(.white).foregroundStyle(.white)
                    }
                }
                if let message = host.loadError {
                    VStack(spacing: 16) {
                        Text("SkiRetro ’91").font(.title2.bold())
                        Text(message).multilineTextAlignment(.center)
                        Button("Try again") { host.loadGame() }
                            .buttonStyle(.borderedProminent)
                    }
                    .padding(28)
                    .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 16))
                    .padding()
                }
            }
            .statusBarHidden(true)
            .onAppear { host.setActive(scenePhase == .active) }
            .onChange(of: scenePhase) { phase in
                host.setActive(phase == .active)
            }
            .onReceive(NotificationCenter.default.publisher(for: AVAudioSession.interruptionNotification)
                .receive(on: DispatchQueue.main)) { notice in
                guard let raw = notice.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                      let interruption = AVAudioSession.InterruptionType(rawValue: raw) else { return }
                switch interruption {
                case .began:
                    host.setActive(false)
                case .ended:
                    // Re-enable interaction when a call/audio interruption ends even if
                    // scenePhase never changed. The game still waits for explicit Resume.
                    host.setActive(scenePhase == .active)
                @unknown default:
                    break
                }
            }
        }
    }
}

@MainActor
struct GameWebView: UIViewRepresentable {
    @ObservedObject var host: GameHost

    func makeUIView(context: Context) -> WKGameView { host.webView }
    func updateUIView(_ uiView: WKGameView, context: Context) {}
}
