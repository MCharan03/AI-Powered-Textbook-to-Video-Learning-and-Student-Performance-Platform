import React from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Film,
  CheckCircle2,
  RotateCcw,
  TrendingUp,
  Users,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../lib/authContext';

interface SidebarNavProps {
  currentRoute: string;
  onRouteChange: (route: string) => void;
}

interface NavItemDef {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number | string; strokeWidth?: number | string }>;
}

/**
 * Learning-portal navigation (Student / Parent / Teacher).
 * Frosted glass rail, serif wordmark, spring-eased active states.
 */
export const SidebarNav: React.FC<SidebarNavProps> = ({ currentRoute, onRouteChange }) => {
  const { user } = useAuth();
  const isParent = user?.role === 'parent';
  const isTeacher = user?.role === 'teacher';

  const studentNavItems: NavItemDef[] = [
    { id: 'student-dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'student-assignments', label: 'Assignments', icon: ClipboardList },
    { id: 'student-video', label: 'Video Lessons', icon: Film },
    { id: 'student-quiz', label: 'Topic Quizzes', icon: CheckCircle2 },
    { id: 'student-adaptive', label: 'Remediation', icon: RotateCcw },
    { id: 'student-mastery', label: 'Mastery & Progress', icon: TrendingUp },
  ];

  const parentNavItems: NavItemDef[] = [
    { id: 'parent-dashboard', label: 'Student Progress', icon: Users },
  ];

  const teacherNavItems: NavItemDef[] = [
    { id: 'readonly-dashboard', label: 'Class Overview', icon: GraduationCap },
    { id: 'teacher-assignments', label: 'Assignments', icon: ClipboardList },
  ];

  const items = isParent ? parentNavItems : isTeacher ? teacherNavItems : studentNavItems;

  return (
    <aside
      className="adm-sidebar"
      style={{ width: 'var(--learn-sidebar-width)', minWidth: 'var(--learn-sidebar-width)' }}
    >
      {/* Brand */}
      <div
        style={{
          padding: '18px 18px',
          borderBottom: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          minHeight: 'var(--learn-header-height)',
        }}
      >
        <div
          style={{
            width: '36px',
            height: '36px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--learn-primary)',
            color: 'var(--primary-contrast)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            boxShadow:
              '0 12px 24px -12px rgba(22, 60, 46, 0.75), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
          }}
        >
          <GraduationCap size={19} strokeWidth={2} />
        </div>
        <div style={{ minWidth: 0 }}>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: '16px',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: 'var(--learn-text)',
              lineHeight: 1.15,
            }}
          >
            {isParent ? 'Parent Portal' : isTeacher ? 'Teacher Portal' : 'Veyora Learn'}
          </h2>
          <p style={{ fontSize: '10.5px', color: 'var(--learn-text-muted)', marginTop: 2 }}>
            {isParent
              ? 'Academic Guardian View'
              : isTeacher
                ? 'Class Analytics'
                : 'Modular Learning Studio'}
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav
        className="adm-sidebar-nav"
        aria-label="Learning navigation"
        style={{ padding: '14px 12px' }}
      >
        <div className="adm-nav-section-label">Curriculum</div>

        {items.map((item) => {
          const isActive = currentRoute === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onRouteChange(item.id)}
              className={`adm-nav-item${isActive ? ' active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={16} strokeWidth={isActive ? 2.1 : 1.8} />
              <span style={{ flex: 1 }}>{item.label}</span>
              {isActive && (
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: 'var(--learn-primary)',
                    boxShadow: '0 0 0 4px var(--learn-primary-soft)',
                  }}
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Session pill */}
      <div
        style={{
          margin: '12px',
          padding: '11px 13px',
          borderRadius: 'var(--radius-md)',
          background: 'var(--surface-raised)',
          border: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: '9px',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: 'var(--learn-success)',
            flexShrink: 0,
            boxShadow: '0 0 0 4px var(--learn-success-soft)',
          }}
        />
        <div style={{ fontSize: '11.5px', color: 'var(--learn-text-secondary)', lineHeight: 1.4 }}>
          {user?.name || 'Active Session'}
        </div>
      </div>
    </aside>
  );
};
