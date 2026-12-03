import React, { useState } from 'react';
import { useAuth } from '../lib/authContext';
import { useTheme } from '../lib/themeContext';
import {
  GraduationCap,
  Users,
  Presentation,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  Sun,
  Moon,
} from 'lucide-react';

type LearningRole = 'student' | 'parent' | 'teacher';

/**
 * Learning Portal Login (learn.veyoralabs.net).
 * Sunlit-glass redesign: editorial serif headline, floating frosted planes,
 * segmented role switcher, quick-fill demo credentials, password visibility.
 */
export const Login: React.FC = () => {
  const { login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [selectedRole, setSelectedRole] = useState<LearningRole>('student');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const roleConfigs = {
    student: {
      label: 'Student ID / USN',
      placeholder: 'e.g. CMRIT26ECE001 or student1',
      description: 'Authenticate with your institutional student identity',
      icon: GraduationCap,
      demoId: 'CMRIT26ECE001',
      demoPass: 'StudentPass123!',
      demoName: 'Alex Student',
    },
    parent: {
      label: 'Parent Guardian ID',
      placeholder: 'e.g. parent1',
      description: 'Authenticate with your assigned parent portal credentials',
      icon: Users,
      demoId: 'parent1',
      demoPass: 'ParentPass123!',
      demoName: 'Parent Jordan',
    },
    teacher: {
      label: 'Teacher ID or Email',
      placeholder: 'e.g. TCH001 or teacher@example.com',
      description: 'Authenticate using your faculty ID or academic email',
      icon: Presentation,
      demoId: 'TCH001',
      demoPass: 'TeacherPass123!',
      demoName: 'Teacher Morgan',
    },
  };

  const currentConfig = roleConfigs[selectedRole];

  const handleRoleChange = (role: LearningRole) => {
    setSelectedRole(role);
    setIdentifier('');
    setPassword('');
    setError(null);
  };

  const applyDemoCredentials = () => {
    setIdentifier(currentConfig.demoId);
    setPassword(currentConfig.demoPass);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setError('Please fill in both identifier and password.');
      return;
    }
    try {
      setLoading(true);
      setError(null);
      await login(identifier.trim(), password, selectedRole);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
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

      {/* Editorial stage */}
      <section className="auth-stage">
        <div className="auth-stage__badge">
          <i />
          learn.veyoralabs.net
        </div>

        <h1 className="display-serif">
          Learning that
          <br />
          <em>grows</em> with you.
        </h1>

        <p className="auth-stage__lede">
          Modular video lessons, concept-mastery quizzes and adaptive practice — one calm,
          considered place to build understanding that actually sticks.
        </p>

        <div className="auth-stage__meta">
          <span className="auth-chip">
            <Sparkles size={14} />
            Adaptive practice
          </span>
          <span className="auth-chip">
            <GraduationCap size={14} />
            Mastery tracking
          </span>
          <span className="auth-chip">
            <Users size={14} />
            Guardian visibility
          </span>
        </div>

        <div className="auth-float" aria-hidden="true">
          <div className="auth-float__plane auth-float__plane--a">
            <span>Concept mastery</span>
            <strong>92%</strong>
            <small>Up 14 points this term</small>
          </div>
          <div className="auth-float__plane auth-float__plane--b">
            <span>Lessons completed</span>
            <strong>28</strong>
            <small>Across 4 chapters</small>
          </div>
          <div className="auth-float__plane auth-float__plane--c">
            <span>Practice streak</span>
            <strong>12 days</strong>
            <small>Keep the rhythm going</small>
          </div>
        </div>
      </section>

      {/* Glass auth panel */}
      <section className="auth-panel">
        <div className="auth-panel__head" style={{ marginBottom: 22 }}>
          <h2>Student &amp; Faculty Sign In</h2>
          <p>Modular video learning and concept mastery assessments</p>
        </div>

        <div className="segmented" role="tablist" aria-label="Select portal role">
          {(['student', 'parent', 'teacher'] as LearningRole[]).map((role) => {
            const active = selectedRole === role;
            const RoleIcon = roleConfigs[role].icon;
            return (
              <button
                key={role}
                type="button"
                role="tab"
                aria-selected={active}
                aria-pressed={active}
                onClick={() => handleRoleChange(role)}
              >
                <RoleIcon size={14} />
                <span>{role}</span>
              </button>
            );
          })}
        </div>

        <div className="demo-strip">
          <span>
            Demo: <strong>{currentConfig.demoName}</strong>
          </span>
          <button type="button" onClick={applyDemoCredentials}>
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
            <label htmlFor="learning-identifier-input">{currentConfig.label}</label>
            <input
              id="learning-identifier-input"
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={currentConfig.placeholder}
            />
            <p>{currentConfig.description}</p>
          </div>

          <div className="auth-field">
            <label htmlFor="learning-password-input">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="learning-password-input"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your account password"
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

          <button id="learning-signin-button" type="submit" disabled={loading} className="auth-submit">
            {loading ? 'Authenticating…' : 'Sign In to Portal'}
            {!loading && <ArrowRight size={15} />}
          </button>
        </form>

        <div className="auth-footer-link" style={{ marginTop: 20 }}>
          <span>Administrator access? </span>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.setItem('active_portal', 'admin');
              } catch {}
              window.location.search = '?portal=admin';
            }}
          >
            Switch to Admin Console →
          </button>
        </div>
      </section>
    </div>
  );
};
