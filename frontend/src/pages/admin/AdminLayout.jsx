import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, Database, FileSpreadsheet, LogOut, Map, PlusCircle, ShieldAlert } from 'lucide-react';
import { apiFetch, setCsrfToken } from '../../services/api.js';

export default function AdminLayout() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch('/api/admin/auth/me')
      .then((res) => {
        if (!active) return;
        if (res.csrfToken) setCsrfToken(res.csrfToken);
        setAdmin(res.admin);
      })
      .catch(() => {
        if (active) navigate('/admin/login', { replace: true });
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/admin/auth/logout', { method: 'POST' });
    } catch {}
    setCsrfToken('');
    navigate('/admin/login', { replace: true });
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm" style={{ color: 'var(--ink-muted)' }}>
        Verifying admin session…
      </div>
    );
  }

  if (!admin) return null;

  const links = [
    { to: '/admin', end: true, label: 'Data Quality & Queue', icon: BarChart3 },
    { to: '/admin/venues', label: 'Venues & Menus', icon: Database },
    { to: '/admin/venues/new', label: 'Add Venue', icon: PlusCircle },
    { to: '/admin/csv', label: 'CSV Import / Export', icon: FileSpreadsheet },
    { to: '/admin/areas', label: 'Areas & Campuses', icon: Map },
    { to: '/admin/moderation', label: 'Reports & Reviews', icon: ShieldAlert },
  ];

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-paper)' }}>
      <header
        style={{ backgroundColor: 'var(--bg-surface)', borderBottom: '1px solid var(--border-subtle)' }}
      >
        <div className="p2p-container flex flex-wrap items-center justify-between gap-4 py-3.5">
          <div className="flex items-center gap-6">
            <Link to="/admin" className="font-display text-lg font-bold">
              Paid to Pause · Studio
            </Link>
            <nav className="flex flex-wrap items-center gap-1" aria-label="Admin navigation">
              {links.map((l) => {
                const Icon = l.icon;
                return (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        isActive
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)]'
                          : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                      }`
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{l.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span style={{ color: 'var(--ink-muted)' }}>{admin.email}</span>
            <Link to="/" className="p2p-btn-secondary py-1.5 px-2.5 text-xs">
              Public site
            </Link>
            <button type="button" onClick={handleLogout} className="p2p-btn-secondary py-1.5 px-2.5 text-xs">
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="p2p-container py-8">
        <Outlet />
      </main>
    </div>
  );
}
