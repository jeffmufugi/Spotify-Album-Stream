import SafariServices
import SwiftUI
import WebKit

// One of the site's pages inside the app, for the parts that aren't rebuilt yet. The app has its own tabs and player, so
// the site's are hidden: its songs play in the app's player, and its album and artist links open the app's screens.
@MainActor @Observable
final class WebPage: NSObject {
    enum State { case loading, ready, failed }
    private(set) var state = State.loading
    let path: String

    @ObservationIgnored private let app: AppModel
    @ObservationIgnored private let tab: AppTab
    @ObservationIgnored private var hasStarted = false

    init(_ path: String, tab: AppTab, app: AppModel) {
        self.path = path
        self.tab = tab
        self.app = app
    }

    @ObservationIgnored private(set) lazy var view: WKWebView = {
        let setup = WKWebViewConfiguration()
        setup.allowsInlineMediaPlayback = true
        setup.mediaTypesRequiringUserActionForPlayback = []
        setup.applicationNameForUserAgent = "EuphoniaApp" // The site hides its "add to home screen" button for it
        setup.userContentController.add(Listener(page: self), name: "app")
        prepare(setup.userContentController)

        let view = WKWebView(frame: .zero, configuration: setup)
        view.navigationDelegate = self
        view.uiDelegate = self
        view.allowsBackForwardNavigationGestures = true
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.contentInsetAdjustmentBehavior = .never
        let pull = UIRefreshControl()
        pull.addTarget(self, action: #selector(refresh), for: .valueChanged)
        view.scrollView.refreshControl = pull
        #if DEBUG
        view.isInspectable = true
        #endif
        return view
    }()

    // Every page starts with what the app has now.
    private func prepare(_ scripts: WKUserContentController) {
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: "window.fromApp = \(app.forWeb);" + Self.early, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        scripts.addUserScript(WKUserScript(source: Self.fit, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        scripts.addUserScript(WKUserScript(source: Self.videos, injectionTime: .atDocumentStart, forMainFrameOnly: false))
    }

    // Something changed in the app.
    func update() {
        guard hasStarted else { return }
        prepare(view.configuration.userContentController)
        view.evaluateJavaScript("window.euphonia?.take(\(app.forWeb))")
    }

    // Someone signed in or out, which a page only looks for when it opens.
    func restart() {
        guard hasStarted else { return }
        prepare(view.configuration.userContentController)
        view.reload()
    }

    func start() {
        if !hasStarted { load() }
    }

    func load() {
        hasStarted = true
        state = .loading
        view.load(URLRequest(url: view.url ?? Site.address(path)))
    }

    // Uses the site's own handlers for a phone's media buttons, or tells it that the song ended.
    func tell(_ action: String) { view.evaluateJavaScript("window.euphonia?.tell('\(action)')") }

    @objc private func refresh() { view.reload() }

    private func failed(_ error: Error) {
        view.scrollView.refreshControl?.endRefreshing()
        guard (error as NSError).code != NSURLErrorCancelled else { return }
        if state != .ready { state = .failed } // A page that's already there stays
    }

    // MARK: What the page says

    fileprivate func hear(_ message: JSON) {
        switch message.kind.text {
        case "ready": state = .ready
        case "store":
            if let key = message.key.text, let value = message["value"].value { app.heard(key, value, from: self) }
        case "adopt": app.adopt(message.values)
        case "sign in": app.isSigningIn = true
        case "visible": app.player.remind(self)
        case "video": app.player.makeWay()
        case "pause": app.player.pause(from: self)
        case "play":
            guard let preview = message.url.asURL else { return }
            app.player.play(Song(id: preview.absoluteString, name: message.name.text ?? "", artist: message.artist.text ?? "", image: message.image.asURL, preview: preview), from: self)
        case "open":
            guard let url = message.url.asURL else { return }
            app.open(url, from: tab)
        default: break
        }
    }

    private static let origin = Site.home.absoluteString.trimmingCharacters(in: ["/"])

    private static let early = """
    (() => {
      const say = (message) => webkit.messageHandlers.app.postMessage(message);
      if (location.origin !== '\(origin)') return;

      // What the visitor keeps is the app's, so every screen shares it. The site writes it down as always, and the app hears of it.
      const KEYS = ['profile', 'playlists', 'artists', 'savedShows', 'savedItems', 'recentPlays', 'dailyGame', 'gameRecord'];
      const write = Storage.prototype.setItem;
      const take = ({ isNew, account, library }) => {
        if (isNew) return;
        for (const key of KEYS) {
          const next = JSON.stringify(library[key]);
          if (next === undefined || localStorage.getItem(key) === next) continue; // No game yet
          write.call(localStorage, key, next);
          dispatchEvent(new StorageEvent('storage', { key, newValue: next, storageArea: localStorage }));
        }
        if (account) write.call(localStorage, 'account', JSON.stringify(account));
        else localStorage.removeItem('account');
      };
      if (window.fromApp.isNew) {
        // The app's first time: it takes over what the site kept, and the sign-in.
        const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
        say({ kind: 'adopt', values: Object.fromEntries([...KEYS, 'account', 'accountSynced'].map((key) => [key, read(key)])) });
        localStorage.removeItem('account');
      }
      localStorage.removeItem('accountSynced');
      take(window.fromApp);
      delete window.fromApp;
      Storage.prototype.setItem = function (key, value) {
        write.call(this, key, value);
        if (this === localStorage && KEYS.includes(key)) say({ kind: 'store', key, value: JSON.parse(value) });
      };
      // The app saves to the account, so the site doesn't also.
      const ask = window.fetch;
      window.fetch = (what, options) => (String(what?.url ?? what).includes('/rest/v1/profiles') ? Promise.reject(new TypeError('The app does this')) : ask(what, options));
      document.addEventListener('click', (event) => {
        if (!event.target.closest?.('.ac-open')) return;
        event.preventDefault();
        event.stopPropagation();
        say({ kind: 'sign in' });
      }, true);

      const style = document.createElement('style');
      style.textContent = `.menu-bar, .now-dock, .sn, .ap-footer, .in-open { display: none !important; }
        body { -webkit-touch-callout: none; }`;
      document.documentElement.append(style);
      document.addEventListener('DOMContentLoaded', () => say({ kind: 'ready' }));

      // The site plays songs with audio that isn't on the page. The app plays those instead.
      const handlers = {};
      let song = null;
      let isTold = false;
      const session = navigator.mediaSession;
      if (session) {
        const add = session.setActionHandler.bind(session);
        session.setActionHandler = (name, action) => { handlers[name] = action; try { add(name, action); } catch {} };
      }
      const { play, pause } = HTMLMediaElement.prototype;
      const isSong = (media) => media instanceof HTMLAudioElement && !media.isConnected;
      HTMLMediaElement.prototype.play = function () {
        if (!isSong(this)) return play.call(this);
        song = this;
        const { title, artist, artwork } = session?.metadata ?? {};
        if (!isTold) say({ kind: 'play', url: this.src, name: title, artist, image: artwork?.[0]?.src });
        setTimeout(() => this.dispatchEvent(new Event('playing')));
        return Promise.resolve();
      };
      HTMLMediaElement.prototype.pause = function () {
        if (!isSong(this)) return pause.call(this);
        // The site also pauses when it's out of sight, such as behind another tab. The app plays on.
        if (!isTold && !document.hidden) say({ kind: 'pause' });
      };
      // It paused itself when it went out of sight, so its buttons may be behind.
      document.addEventListener('visibilitychange', () => !document.hidden && setTimeout(() => say({ kind: 'visible' })));
      window.euphonia = {
        take,
        tell(action) {
          if (action === 'ended') return song?.dispatchEvent(new Event('ended'));
          isTold = action === 'play' || action === 'pause';
          try { handlers[action]?.({}); } finally { isTold = false; }
        },
      };

      document.addEventListener('click', (event) => {
        const link = event.target.closest?.('a[href]');
        if (!link || link.origin !== location.origin || link.getAttribute('aria-haspopup') === 'dialog') return;
        if (link.pathname === location.pathname && link.search === location.search) return;
        if (!['/', '/album', '/artistinfo', '/culture', '/you', '/vs', '/search'].includes(link.pathname)) return;
        event.preventDefault();
        event.stopPropagation();
        document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close());
        document.querySelectorAll(':popover-open').forEach((bubble) => bubble.hidePopover());
        say({ kind: 'open', url: link.href });
      }, true);
    })();
    """

    // Lets the page run under the tab bar, and leave room for it.
    private static let fit = """
    const view = document.querySelector('meta[name=viewport]');
    if (view && !view.content.includes('viewport-fit')) view.content += ', viewport-fit=cover';
    """

    // Also inside YouTube's player.
    private static let videos = """
    document.addEventListener('playing', (event) => event.isTrusted && !event.target.muted && webkit.messageHandlers.app.postMessage({ kind: 'video' }), true);
    """
}

// The web view holds on to its listener, so this lets go of the page.
private final class Listener: NSObject, WKScriptMessageHandler {
    weak var page: WebPage?
    init(page: WebPage) { self.page = page }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        page?.hear(JSON(message.body))
    }
}

extension WebPage: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == true { prepare(webView.configuration.userContentController) }
        // Videos inside the page load as they are. So does the site itself.
        guard let url = action.request.url, action.targetFrame?.isMainFrame == true, url.host() != Site.home.host(), url.scheme != "about" else {
            return decisionHandler(.allow)
        }
        decisionHandler(.cancel)
        Links.open(url)
    }

    // Links that ask for a new tab.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = action.request.url else { return nil }
        if url.host() == Site.home.host() { webView.load(action.request) } else { Links.open(url) }
        return nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.scrollView.refreshControl?.endRefreshing()
        state = .ready
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }

    // iOS can stop a page that has been away for long, which would leave it blank.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }
}

// Other sites open over the app, with a Done button. Apps such as Spotify open themselves.
@MainActor
enum Links {
    static func open(_ url: URL) {
        guard ["http", "https"].contains(url.scheme) else {
            if ["mailto", "tel", "sms", "spotify", "music"].contains(url.scheme) { UIApplication.shared.open(url) }
            return
        }
        UIApplication.shared.open(url, options: [.universalLinksOnly: true]) { opened in
            guard !opened else { return }
            let browser = SFSafariViewController(url: url)
            front?.present(browser, animated: true)
        }
    }

    private static var front: UIViewController? {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first { $0.activationState == .foregroundActive }
        var top = scene?.keyWindow?.rootViewController
        while let next = top?.presentedViewController { top = next }
        return top
    }
}

struct WebScreen: View {
    let page: WebPage

    var body: some View {
        ZStack {
            Color.paper.ignoresSafeArea()
            Holder(page: page)
                .ignoresSafeArea(edges: .bottom)
                .opacity(page.state == .ready ? 1 : 0)
            if page.state == .loading { Waiting() }
            if page.state == .failed { Problem(text: "Can't reach Euphonia") { page.load() } }
        }
        .animation(.easeOut(duration: 0.3), value: page.state)
        .onAppear { page.start() }
    }

    private struct Holder: UIViewRepresentable {
        let page: WebPage
        func makeUIView(context: Context) -> WKWebView { page.view }
        func updateUIView(_ view: WKWebView, context: Context) {}
    }
}
