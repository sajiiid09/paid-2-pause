import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Bookmark, House, Map, Route as RouteIcon, Settings, Sparkles } from 'lucide-react';
import { AppProvider } from '../context/AppContext.jsx';
import { StoreProvider, useStore } from './store.jsx';
import { Skeleton } from './ui.jsx';
import Onboarding from './screens/Onboarding.jsx';
import HomeScreen from './screens/HomeScreen.jsx';
import AskScreen from './screens/AskScreen.jsx';
import PlanScreen from './screens/PlanScreen.jsx';
import SavedScreen from './screens/SavedScreen.jsx';
import SettingsScreen from './screens/SettingsScreen.jsx';
import LegalScreen from './screens/LegalScreen.jsx';
import './app.css';

// These pull in the map library, so they load on demand.
const ExploreScreen = lazy(() => import('./screens/ExploreScreen.jsx'));
const VenueScreen = lazy(() => import('./screens/VenueScreen.jsx'));

const TABS = [
  ['/', 'home', House], ['/explore', 'map', Map], ['/ask', 'ask', Sparkles], ['/plan', 'plan', RouteIcon], ['/saved', 'saved', Bookmark],
];

function Frame() {
  const { t, prefs, status, venues, toast } = useStore();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  if (!prefs.onboarded) return pathname.startsWith('/legal/') ? <Outlet /> : <Onboarding />;
  return (
    <div className="a-frame">
      <nav className="a-tabs" aria-label={t('home')}>
        {TABS.map(([to, key, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `${isActive ? 'is-on' : ''} ${key === 'ask' ? 'is-ask' : ''}`}>
            <span><Icon aria-hidden="true" /></span>{t(key)}
          </NavLink>
        ))}
        <NavLink to="/settings" className="a-rail-only"><span><Settings aria-hidden="true" /></span>{t('settings')}</NavLink>
      </nav>
      <main className="a-main">
        {status === 'offline' && venues.length ? <p className="a-offline" role="status">{t('offline')}</p> : null}
        <Suspense fallback={<Skeleton />}><Outlet /></Suspense>
      </main>
      <div className="a-toast" role="status" aria-live="polite">{toast ? <span>{toast}</span> : null}</div>
    </div>
  );
}

export default function AppShell() {
  return (
    <AppProvider>
      <StoreProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Frame />}>
              <Route path="/" element={<HomeScreen />} />
              <Route path="/explore" element={<ExploreScreen />} />
              <Route path="/venues/:slug" element={<VenueScreen />} />
              <Route path="/ask" element={<AskScreen />} />
              <Route path="/plan" element={<PlanScreen />} />
              <Route path="/saved" element={<SavedScreen />} />
              <Route path="/settings" element={<SettingsScreen />} />
              <Route path="/legal/:doc" element={<LegalScreen />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </StoreProvider>
    </AppProvider>
  );
}
