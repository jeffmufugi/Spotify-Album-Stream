import { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { resume } from './account';
import NowPlaying from './NowPlaying';
import ScrollToTop from './scroll.jsx';

// Each page's code loads when it is first opened
const HomePage = lazy(() => import('./Home'));
const AlbumPage = lazy(() => import('./AlbumPage'));
const ArtistPage = lazy(() => import('./ArtistPage'));
const SearchPage = lazy(() => import('./Search'));
const VersusPage = lazy(() => import('./Versus'));
const NewsPage = lazy(() => import('./News'));
const YouPage = lazy(() => import('./You'));
const MatchPage = lazy(() => import('./Match'));
const FriendPage = lazy(() => import('./Friend'));
const PrivacyPage = lazy(() => import('./Privacy'));
const TermsPage = lazy(() => import('./Terms'));
const VibePage = lazy(() => import('./TheirVibe'));
const GamePage = lazy(() => import('./Game'));
const AdminPage = lazy(() => import('./Admin'));
const PlaylistsPage = lazy(() => import('./Playlists'));
const NotFoundPage = lazy(() => import('./NotFound'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity, // Counts change about once a day, so keep them for the visit
      gcTime: Infinity,
      retry: false, // Every retry uses another RapidAPI request
      refetchOnWindowFocus: false, // Disable refetch on window focus
    },
  },
});


resume().catch(() => {}); // Offline: this browser's copy is still here

function App() {
 

  return (
    <QueryClientProvider client={queryClient}>
    <Router>
    <ScrollToTop />
       <div className="app-container">
       <Suspense fallback={null}>
       <Routes>
       <Route path="/" element={
                <>
            
           <HomePage/>
                </>
              } />
              <Route path="/album" element={<AlbumPage/>} />
              <Route path="/artistinfo" element={<ArtistPage/>} />
              <Route path="/search" element={<SearchPage/>} />
              <Route path="/vs" element={<VersusPage/>} />
              <Route path="/culture" element={<NewsPage/>} />
              <Route path="/you" element={<YouPage/>} />
              <Route path="/match" element={<MatchPage/>} />
              <Route path="/friend" element={<FriendPage/>} />
              <Route path="/playlists" element={<PlaylistsPage/>} />
              <Route path="/privacy" element={<PrivacyPage/>} />
              <Route path="/terms" element={<TermsPage/>} />
              <Route path="/vibe" element={<VibePage/>} />
              <Route path="/game" element={<GamePage/>} />
              <Route path="/admin" element={<AdminPage/>} />
              <Route path="/news" element={<Navigate to="/culture" replace />} /> {/* Its old address */}
              <Route path="*" element={<NotFoundPage/>} />
        </Routes>
       </Suspense>
       </div>
       <NowPlaying />
    </Router>
    </QueryClientProvider>
  )
}

export default App
