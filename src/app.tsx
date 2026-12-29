import { useLayoutEffect, useState, type ReactNode } from 'react';
import { Route, Routes, useLocation, useMatch, useParams } from 'react-router-dom';
import { AccountDialog } from './components/account-dialog';
import { AppHeader } from './components/app-header';
import { ChallengeDialog } from './components/challenge-dialog';
import { ErrorBoundary } from './components/error-boundary';
import { BottomNav, Sidebar } from './components/sidebar';
import { Toasts } from './components/ui';
import { getChannelAddressFromHandle, getChannelSection, getScrollPage } from './lib/channels';
import Channel from './views/channel';
import { Create, ImportVideos, PublishVideo } from './views/create';
import Home from './views/home';
import { History, LikedVideos, WatchLater } from './views/library';
import NotFound from './views/not-found';
import Post from './views/post';
import Settings from './views/settings';
import Subscriptions from './views/subscriptions';
import Watch from './views/watch';
import styles from './app.module.css';

const SIDEBAR_EXPANDED_KEY = 'wetube:sidebar-expanded';
const SMALL_SCREEN_QUERY = '(max-width: 768px)';

const readSidebarExpanded = () => {
  try {
    return window.localStorage.getItem(SIDEBAR_EXPANDED_KEY) === 'true';
  } catch {
    return false;
  }
};

// HashRouter has no scroll restoration; start each page at the top. A channel's tabs count as one page.
const ScrollToTop = () => {
  const page = getScrollPage(useLocation().pathname);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  return null;
};

// React Router matches whole segments only, so /@:address can't be a route pattern. Channel routes
// match any segment and render only when it starts with @, and a channel tab only when it is one.
const ChannelRoute = ({ children }: { children: ReactNode }) => {
  const { channelHandle, channelSection } = useParams();
  return getChannelAddressFromHandle(channelHandle) && getChannelSection(channelSection) ? children : <NotFound />;
};

const App = () => {
  const { pathname } = useLocation();
  const [sidebarExpanded, setSidebarExpanded] = useState(readSidebarExpanded);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // As on YouTube, the watch page has no sidebar; the menu button opens it as a drawer.
  const watchMatch = useMatch('/:channelHandle/v/:videoCid');
  const onWatchPage = Boolean(getChannelAddressFromHandle(watchMatch?.params.channelHandle));

  // The menu button expands the rail on wide screens and opens the drawer on the watch page and phones.
  const toggleSidebar = () => {
    if (onWatchPage || window.matchMedia(SMALL_SCREEN_QUERY).matches) {
      setDrawerOpen((open) => !open);
      return;
    }
    const next = !sidebarExpanded;
    setSidebarExpanded(next);
    try {
      window.localStorage.setItem(SIDEBAR_EXPANDED_KEY, String(next));
    } catch {
      // Not persisted; the choice still applies to this page.
    }
  };

  return (
    <div className={styles.app}>
      <ScrollToTop />
      <AppHeader onToggleSidebar={toggleSidebar} solid={onWatchPage} />
      <div className={styles.body}>
        <Sidebar expanded={sidebarExpanded} overlay={onWatchPage} drawerOpen={drawerOpen} onCloseDrawer={() => setDrawerOpen(false)} />
        <main className={styles.main} data-watch={onWatchPage || undefined}>
          {/* A page starts afresh for each address, except that a channel's tabs are one page. */}
          <ErrorBoundary key={getScrollPage(pathname)} pathname={pathname}>
            <Routes>
              <Route path='/' element={<Home />} />
              <Route path='/feed/subscriptions' element={<Subscriptions />} />
              <Route path='/feed/history' element={<History />} />
              <Route path='/feed/liked' element={<LikedVideos />} />
              <Route path='/feed/watch-later' element={<WatchLater />} />
              <Route path='/create' element={<Create />} />
              <Route path='/create/video' element={<PublishVideo />} />
              <Route path='/create/import' element={<ImportVideos />} />
              <Route path='/settings' element={<Settings />} />
              <Route
                path='/:channelHandle/:channelSection?'
                element={
                  <ChannelRoute>
                    <Channel />
                  </ChannelRoute>
                }
              />
              <Route
                path='/:channelHandle/v/:videoCid'
                element={
                  <ChannelRoute>
                    <Watch />
                  </ChannelRoute>
                }
              />
              <Route
                path='/:channelHandle/post/:postCid'
                element={
                  <ChannelRoute>
                    <Post />
                  </ChannelRoute>
                }
              />
              <Route path='*' element={<NotFound />} />
            </Routes>
          </ErrorBoundary>
        </main>
      </div>
      {/* As in YouTube's app, the watch page has no bar. */}
      {!onWatchPage && <BottomNav />}
      <AccountDialog />
      <ChallengeDialog />
      <Toasts />
    </div>
  );
};

export default App;
