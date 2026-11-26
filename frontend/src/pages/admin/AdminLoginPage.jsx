import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { apiFetch, setCsrfToken } from '../../services/api.js';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = 'Admin Sign In | Paid to Pause Data Studio';
    apiFetch('/api/admin/auth/me')
      .then((res) => {
        if (res.csrfToken) setCsrfToken(res.csrfToken);
        navigate('/admin', { replace: true });
      })
      .catch(() => {});
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/admin/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setCsrfToken(res.csrfToken);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4" style={{ backgroundColor: 'var(--bg-paper)' }}>
      <div className="p2p-card w-full max-w-md p-7 space-y-5">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
          >
            <Lock className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-xl font-bold">Paid to Pause Data Studio</h1>
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Restricted administrative access
            </p>
          </div>
        </div>

        {error ? (
          <div
            className="rounded-xl p-3 text-xs font-semibold"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-primary)' }}
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="adm-email" className="block text-xs font-semibold mb-1">Admin email</label>
            <input
              id="adm-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="p2p-input text-sm"
            />
          </div>
          <div>
            <label htmlFor="adm-pass" className="block text-xs font-semibold mb-1">Password</label>
            <input
              id="adm-pass"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="p2p-input text-sm"
            />
          </div>
          <button type="submit" disabled={loading} className="p2p-btn-primary w-full py-2.5 text-sm">
            {loading ? 'Signing in…' : 'Sign in to Admin Studio'}
          </button>
        </form>

        <div className="pt-2 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
          <Link to="/" className="hover:underline">Return to public website</Link>
        </div>
      </div>
    </div>
  );
}
