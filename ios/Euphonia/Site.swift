import SafariServices
import SwiftUI
import WebKit

// The web page behind the app.
@Observable
final class Site: NSObject {
    enum State { case loading, ready, failed }
    private(set) var state = State.loading

    // To try a version that isn't live, add SITE to the scheme's environment variables, such as http://localhost:5199
    private static let home = ProcessInfo.processInfo.environment["SITE"].flatMap { URL(string: $0) } ?? URL(string: "https://spotify-album-stream.vercel.app")!

    @ObservationIgnored private(set) lazy var page: WKWebView = {
        let setup = WKWebViewConfiguration()
        setup.allowsInlineMediaPlayback = true
        setup.mediaTypesRequiringUserActionForPlayback = [] // The player goes on to the next song by itself
        setup.applicationNameForUserAgent = "EuphoniaApp" // The site hides its "add to home screen" button for it
        // Lets the page run under the home bar, where the site's menu leaves room for it.
        let fit = """
        const view = document.querySelector('meta[name=viewport]');
        if (view && !view.content.includes('viewport-fit')) view.content += ', viewport-fit=cover';
        // The page is ready before all its pictures are.
        document.addEventListener('DOMContentLoaded', () => webkit.messageHandlers.ready.postMessage(''));
        """
        setup.userContentController.add(self, name: "ready")
        setup.userContentController.addUserScript(WKUserScript(source: fit, injectionTime: .atDocumentEnd, forMainFrameOnly: true))

        let page = WKWebView(frame: .zero, configuration: setup)
        page.navigationDelegate = self
        page.uiDelegate = self
        page.allowsBackForwardNavigationGestures = true
        page.isOpaque = false
        page.backgroundColor = .clear
        page.scrollView.contentInsetAdjustmentBehavior = .never
        let pull = UIRefreshControl()
        pull.addTarget(self, action: #selector(refresh), for: .valueChanged)
        page.scrollView.refreshControl = pull
        #if DEBUG
        page.isInspectable = true
        #endif
        return page
    }()

    func load() {
        state = .loading
        page.load(URLRequest(url: page.url ?? Self.home))
    }

    @objc private func refresh() {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        page.reload()
    }

    private func stopPulling() {
        page.scrollView.refreshControl?.endRefreshing()
    }

    private func failed(_ error: Error) {
        stopPulling()
        guard (error as NSError).code != NSURLErrorCancelled else { return } // Another page took its place
        // A page that's already there stays, such as after pulling to refresh without a connection.
        if state != .ready { state = .failed }
    }

    // Other sites open over the app, with a Done button. Apps such as Spotify open themselves.
    private func openElsewhere(_ url: URL) {
        guard ["http", "https"].contains(url.scheme) else {
            if ["mailto", "tel", "sms", "spotify", "music"].contains(url.scheme) { UIApplication.shared.open(url) }
            return
        }
        UIApplication.shared.open(url, options: [.universalLinksOnly: true]) { [weak self] opened in
            guard !opened else { return }
            let browser = SFSafariViewController(url: url)
            browser.preferredControlTintColor = .darkGray
            self?.front?.present(browser, animated: true)
        }
    }

    private var front: UIViewController? {
        var top = page.window?.rootViewController
        while let next = top?.presentedViewController { top = next }
        return top
    }
}

extension Site: WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        state = .ready
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        // Videos inside the page load as they are. So does the site itself.
        guard let url = action.request.url, action.targetFrame?.isMainFrame == true, url.host() != Self.home.host(), url.scheme != "about" else {
            return decisionHandler(.allow)
        }
        decisionHandler(.cancel)
        openElsewhere(url)
    }

    // Links that ask for a new tab.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = action.request.url else { return nil }
        if url.host() == Self.home.host() { webView.load(action.request) } else { openElsewhere(url) }
        return nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        stopPulling()
        state = .ready
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }

    // iOS can stop a page that has been in the background for long, which would leave it blank.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load() }
}

struct SiteView: UIViewRepresentable {
    let site: Site

    func makeUIView(context: Context) -> WKWebView {
        site.load()
        return site.page
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}
