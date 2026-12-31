import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { MapPin, Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { translateArea } from '../i18n/translations.js';
import LocationPickerModal from './LocationPickerModal.jsx';

export default function Layout() {
  const { lang, setLang, t, origin, setLocationModalOpen } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const isMapHome = location.pathname === '/';

  const navItems = [
    { to: '/', end: true, label: t.navMap },
    { to: '/explore', label: t.navList },
    { to: '/calculator', label: t.navCalc },
    { to: '/planner', label: t.navPlan },
    { to: '/campus', label: t.navCampus },
    { to: '/free', label: t.navFree },
  ];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="p2p-navbar sticky top-0 z-30">
        <div className="p2p-credit-bar">
          <div className="p2p-container flex min-h-[26px] items-center justify-end py-1 text-right">
            <p className="m-0">
              <span>{t.creditPrefix}</span>{' '}
              <strong>{t.creditName}</strong>
            </p>
          </div>
        </div>
        <div className="p2p-container relative flex h-14 items-center justify-between gap-2">
          <Link to="/" className="p2p-logo group flex items-center gap-2 shrink-0" aria-label={t.brandName}>
            <span className="p2p-logo-splash" aria-hidden="true" />
            <svg className="p2p-logo-mark" width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="28" height="28" rx="9" fill="#FF2E88" stroke="#14181F" strokeWidth="2" />
              <rect x="10" y="9" width="4.2" height="14" rx="2" fill="#FFFDF9" />
              <rect x="17.8" y="9" width="4.2" height="14" rx="2" fill="#FFD23F" />
            </svg>
            <span className="brand-wordmark p2p-sticker-text text-[1.6rem] whitespace-nowrap">{t.brandName}</span>
            <svg className="p2p-logo-star" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 1.8l2.9 6.6 7.2.6-5.5 4.7 1.7 7-6.3-3.8-6.3 3.8 1.7-7L1.9 9l7.2-.6z" fill="#FFD23F" stroke="#14181F" strokeWidth="1.6" strokeLinejoin="round" />
            </svg>
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `p2p-nav-pill ${isActive ? 'is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="p2p-nav-btn"
              aria-label={origin ? translateArea(origin.label, lang) : t.setStart}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
              <span className="hidden sm:inline max-w-[110px] truncate">
                {origin ? translateArea(origin.label, lang) : t.setStart}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
              className="p2p-nav-btn"
              aria-label="Switch language between English and Bangla"
            >
              {lang === 'en' ? 'বাংলা' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="p2p-nav-btn lg:hidden"
              aria-label="Menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen ? (
          <nav
            className="lg:hidden px-4 pb-3 pt-2 flex flex-wrap gap-1.5"
            style={{ backgroundColor: 'var(--color-paper-2)', borderTop: '1px solid var(--color-rule)' }}
            aria-label="Mobile navigation"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `p2p-chip ${isActive ? 'p2p-chip-active' : ''}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {!isMapHome ? (
        <footer
          className="py-5 text-xs"
          style={{ backgroundColor: 'var(--color-paper-3)', borderTop: '1px solid var(--color-rule)', color: 'var(--color-muted)' }}
        >
          <div className="p2p-container flex flex-wrap items-center justify-between gap-3">
            <span>Paid to Pause Dhaka (BDT ৳)</span>
            <div className="flex items-center gap-4">
              <Link to="/discover/free-places-to-visit-dhaka" className="hover:underline">{t.navFree}</Link>
              <a href="/privacy" className="hover:underline">{lang === 'bn' ? 'গোপনীয়তা' : 'Privacy'}</a>
              <a href="/terms" className="hover:underline">{lang === 'bn' ? 'শর্তাবলি' : 'Terms'}</a>
              <a href="/support" className="hover:underline">{lang === 'bn' ? 'সহায়তা' : 'Support'}</a>
              <a href="/sitemap.xml" className="hover:underline">Sitemap</a>
              <Link to="/admin" className="hover:underline">Studio</Link>
            </div>
          </div>
        </footer>
      ) : null}

      <LocationPickerModal />
    </div>
  );
}
