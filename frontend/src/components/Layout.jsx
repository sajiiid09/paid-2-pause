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
      <header
        className="sticky top-0 z-30"
        style={{
          backgroundColor: 'var(--color-glass)',
          backdropFilter: 'blur(10px)',
          borderBottom: '2px solid var(--color-ink)',
        }}
      >
        <div className="p2p-container flex h-14 items-center justify-between gap-2">
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <svg
              width="30"
              height="30"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <rect x="1" y="1" width="30" height="30" rx="8" fill="#1B7F4B" stroke="#14181F" strokeWidth="2" />
              <rect x="10" y="9" width="4" height="14" rx="1.5" fill="#FEF6DF" />
              <rect x="18" y="9" width="4" height="14" rx="1.5" fill="#E59F12" />
            </svg>
            <span className="brand-wordmark text-2xl whitespace-nowrap">
              {t.brandName}
            </span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap no-underline ${
                    isActive
                      ? 'bg-[var(--color-accent)] text-[var(--color-accent-ink)]'
                      : 'text-[var(--color-ink-2)] hover:bg-[var(--color-paper-3)] hover:text-[var(--color-ink)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              className="p2p-btn-secondary text-xs py-1.5 px-2.5"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
              <span className="max-w-[110px] truncate">
                {origin ? translateArea(origin.label, lang) : t.setStart}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
              className="p2p-btn-secondary text-xs font-semibold py-1.5 px-2.5"
              aria-label="Switch language between English and Bangla"
            >
              {lang === 'en' ? 'বাংলা' : 'EN'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="p2p-btn-secondary p-2 lg:hidden"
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
