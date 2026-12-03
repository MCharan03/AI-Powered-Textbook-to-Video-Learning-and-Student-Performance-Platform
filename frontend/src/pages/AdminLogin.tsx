import React, { useState } from 'react';
import { useAuth } from '../lib/authContext';
import { useTheme } from '../lib/themeContext';
import {
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldAlert,
  Sun,
  Moon,
  Lock,
} from 'lucide-react';

/**
 * Administrator Console Login (admin.veyoralabs.net).
 * Sunlit-glass redesign: single centred frosted panel, deep teal identity,
 * clay security mark and quiet, precise motion.
 */
export const AdminLogin: React.FC = () => {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const applyDemoAdmin = () => {
    setEmail('admin@example.com');
    setPassword('AdminPass123!');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please provide your admin email and password.');
      return;
    }
    try {
      setLoading(true);
      setError(null);
      await login(email.trim(), password, 'admin');
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify administrator credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell auth-shell--solo">
      <button
        type="button"
        onClick={toggleTheme}
        title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
        className="theme-toggle-btn"
        aria-label="Toggle visual theme"
        style={{ position: 'fixed', top: 22, right: 24, zIndex: 20 }}
      >
        {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
      </button>

      <div
        style={{
          width: '100%',
          maxWidth: 440,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
          animation: 'fade-up 900ms var(--ease-out) both',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div className="auth-mark auth-mark--clay" style={{ margin: '0 auto 18px' }}>
            <ShieldCheck size={23} strokeWidth={2} />
          </div>
          <div className="eyebrow" style={{ marginBottom: 10 }}>
            admin.veyoralabs.net
          </div>
          <h1
            className="display-serif"
            style={{ fontSize: 'clamp(30px, 4vw, 40px)', lineHeight: 1.02 }}
          >
            Institutional
            <br />
            <em style={{ fontStyle: 'italic', color: 'var(--primary)' }}>Administration</em>
          </h1>
          <p
            style={{
              marginTop: 12,
              fontSize: '13.5px',
              lineHeight: 1.6,
              color: 'var(--text-secondary)',
              maxWidth: '36ch',
              marginInline: 'auto',
            }}
          >
            Governance console for curriculum pipelines, review gates and publishing.
          </p>
        </div>

        <section className="auth-panel auth-panel--solo">
          <div className="demo-strip" style={{ marginBottom: 18 }}>
            <span>
              Demo: <strong>System Admin</strong>
            </span>
            <button type="button" onClick={applyDemoAdmin}>
              Fill credentials
            </button>
          </div>

          {error && (
            <div className="auth-error" role="alert">
              <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="auth-field">
              <label htmlFor="admin-email-input">Administrator Email or Username</label>
              <input
                id="admin-email-input"
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
              />
              <p>Use your registered institutional credentials</p>
            </div>

            <div className="auth-field">
              <label htmlFor="admin-password-input">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="admin-password-input"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter administrator password"
                  style={{ paddingRight: 38 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    padding: 2,
                  }}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button id="admin-signin-button" type="submit" disabled={loading} className="auth-submit">
              {loading ? 'Authenticating…' : 'Sign In to Executive Console'}
              {!loading && <ArrowRight size={15} />}
            </button>
          </form>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              marginTop: 18,
              fontSize: 11.5,
              color: 'var(--text-muted)',
            }}
          >
            <Lock size={12} />
            Restricted to institutional administrators
          </div>
        </section>

        <div className="auth-footer-link">
          <span>Student, Parent, or Teacher? </span>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem('active_portal', 'learn');
              } catch {}
              window.location.search = '';
            }}
          >
            Switch to Learning Portal →
          </button>
        </div>
      </div>
    </div>
  );
};
