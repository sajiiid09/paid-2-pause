import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { initNative, isAppMode, registerServiceWorker } from './native.js';

// The store build (vite --mode mobile) contains only the app: website and admin code are left out.
const Root =
  import.meta.env.MODE === 'mobile' || isAppMode
    ? lazy(() => import('./app/AppShell.jsx'))
    : lazy(() => import('./WebApp.jsx'));

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      <Root />
    </Suspense>
  </React.StrictMode>
);

initNative();
registerServiceWorker();
