import React from 'react';
import { useAuth } from '../lib/authContext';
import { useTheme } from '../lib/themeContext';
import { LogOut, ChevronRight, Sun, Moon } from 'lucide-react';

interface HeaderBarProps {
  breadcrumbs: string[];
}

/**
 * Learning Portal Header Bar — frosted glass, quiet breadcrumbs,
 * domain pill, theme toggle and a tactile sign-out control.
 */
export const HeaderBar: React.FC<HeaderBarProps> = ({ breadcrumbs }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const isAdmin = user?.role === 'admin';
  const domain = isAdmin ? 'admin.veyoralabs.net' : 'learn.veyoralabs.net';

  return (
    <header className="adm-header">
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
        <span
          className="lrn-pill"
          style={{
            fontSize: '11px',
            letterSpacing: '0.03em',
            padding: '4px 10px',
            color: 'var(--primary)',
            borderColor: 'var(--border)',
            background: 'var(--primary-soft)',
          }}
        >
          {domain}
        </span>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '7px',
            fontSize: '13px',
            color: 'var(--text-secondary)',
            minWidth: 0,
          }}
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={idx}>
                {idx > 0 && <ChevronRight size={13} color="var(--text-muted)" />}
                <span
                  style={{
                    color: isLast ? 'var(--text)' : 'var(--text-secondary)',
                    fontWeight: isLast ? 600 : 400,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {crumb}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          type="button"
          onClick={toggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          className="theme-toggle-btn"
          aria-label="Toggle visual theme"
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>

        {user && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ textAlign: 'right', lineHeight: 1.25 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text)' }}>
                {user.name}
              </div>
              <div
                style={{
                  fontSize: '10px',
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.09em',
                }}
              >
                {user.role}
              </div>
            </div>
            <button
              onClick={logout}
              title="Sign Out"
              className="lrn-btn lrn-btn-secondary"
              style={{ padding: '6px 11px', fontSize: '12px', borderRadius: 999 }}
            >
              <LogOut size={13} />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
