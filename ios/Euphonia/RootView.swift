import SwiftUI

struct RootView: View {
    @Environment(AppModel.self) private var app
    @Environment(Player.self) private var player
    @Environment(\.scenePhase) private var phase

    var body: some View {
        @Bindable var app = app
        ZStack(alignment: .bottom) {
            Color.paper.ignoresSafeArea()
            TabView(selection: $app.tab) {
                ForEach(AppTab.allCases, id: \.self) { tab in
                    Tab(value: tab) { TabScreen(tab: tab).toolbarVisibility(.hidden, for: .tabBar) } label: { Text(tab.title) }
                }
            }
            Dock().ignoresSafeArea(.keyboard).offset(y: 12)
        }
        .ignoresSafeArea(.keyboard)
        .sheet(isPresented: $app.isSigningIn) { SignInView(isSignedIn: app.account.user != nil) }
        .sensoryFeedback(.selection, trigger: app.tab)
        .sensoryFeedback(.impact(weight: .light), trigger: player.isPlaying)
        .sensoryFeedback(.error, trigger: player.missing)
        .task {
            await app.loadCharts()
            try? await Task.sleep(for: .seconds(2))
            await app.culture.load() // Ready before anyone taps it
        }
        .task(id: phase) {
            guard phase == .active else { return }
            await app.loadCharts()
            await app.keepFresh()
        }
    }
}

// A tab with its own stack of screens, so each one remembers where it was.
private struct TabScreen: View {
    let tab: AppTab
    @Environment(AppModel.self) private var app

    var body: some View {
        let path = Binding(get: { app.routes[tab] ?? [] }, set: { app.routes[tab] = $0 })
        NavigationStack(path: path) {
            Group {
                switch tab {
                case .discover: DiscoverView()
                case .you: YouView()
                case .search: SearchView()
                case .culture: CultureView()
                case .versus: VersusView()
                }
            }
            .containerBackground(Color.paper, for: .navigation)
            .navigationDestination(for: Route.self) { route in
                switch route {
                case .album(let album): AlbumView(album: album)
                case .artist(let artist): ArtistView(ref: artist)
                case .versus(let a, let b): VersusView(a: a, b: b)
                case .library(let part): LibraryView(part: part)
                case .web(let path): PushedWeb(path: path, tab: tab)
                }
            }
        }
    }
}

private struct PushedWeb: View {
    let path: String
    let tab: AppTab
    @Environment(AppModel.self) private var app
    @State private var page: WebPage?

    var body: some View {
        ZStack {
            Color.paper.ignoresSafeArea()
            if let page { WebScreen(page: page) }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbarBackgroundVisibility(.hidden, for: .navigationBar)
        .onAppear {
            guard page == nil else { return }
            let new = WebPage(path, tab: tab, app: app)
            app.add(new)
            page = new
        }
    }
}
