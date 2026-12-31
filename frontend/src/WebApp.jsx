import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext.jsx';
import Layout from './components/Layout.jsx';
import HomePage from './pages/HomePage.jsx';
import ExplorePage from './pages/ExplorePage.jsx';
import VenueDetailPage from './pages/VenueDetailPage.jsx';
import GroupCalculatorPage from './pages/GroupCalculatorPage.jsx';
import OutingPlannerPage from './pages/OutingPlannerPage.jsx';
import CampusPage from './pages/CampusPage.jsx';
import FreeActivitiesPage from './pages/FreeActivitiesPage.jsx';
import CuratedGuidePage from './pages/CuratedGuidePage.jsx';

const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage.jsx'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const AdminQualityDashboard = lazy(() => import('./pages/admin/AdminQualityDashboard.jsx'));
const AdminVenuesPage = lazy(() => import('./pages/admin/AdminVenuesPage.jsx'));
const AdminVenueEditorPage = lazy(() => import('./pages/admin/AdminVenueEditorPage.jsx'));
const AdminCsvCenterPage = lazy(() => import('./pages/admin/AdminCsvCenterPage.jsx'));
const AdminAreasPage = lazy(() => import('./pages/admin/AdminAreasPage.jsx'));
const AdminModerationPage = lazy(() => import('./pages/admin/AdminModerationPage.jsx'));

export default function WebApp() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center text-sm">
              Loading Paid to Pause…
            </div>
          }
        >
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/venues/:slug" element={<VenueDetailPage />} />
              <Route path="/calculator" element={<GroupCalculatorPage />} />
              <Route path="/planner" element={<OutingPlannerPage />} />
              <Route path="/campus" element={<CampusPage />} />
              <Route path="/campus/:slug" element={<CampusPage />} />
              <Route path="/free" element={<FreeActivitiesPage />} />
              <Route path="/discover/:slug" element={<CuratedGuidePage />} />
            </Route>

            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminQualityDashboard />} />
              <Route path="venues" element={<AdminVenuesPage />} />
              <Route path="venues/new" element={<AdminVenueEditorPage />} />
              <Route path="venues/:id" element={<AdminVenueEditorPage />} />
              <Route path="csv" element={<AdminCsvCenterPage />} />
              <Route path="areas" element={<AdminAreasPage />} />
              <Route path="moderation" element={<AdminModerationPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  );
}
