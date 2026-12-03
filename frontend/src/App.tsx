import React, { useState, useEffect } from 'react';
import { useAuth, AuthProvider } from './lib/authContext';
import { ThemeProvider } from './lib/themeContext';
import { HeaderBar } from './components/HeaderBar';
import { SidebarNav } from './components/SidebarNav';
import { Login } from './pages/Login';
import { AdminLogin } from './pages/AdminLogin';

// Admin views
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminPipeline } from './pages/admin/AdminPipeline';
import { AdminHierarchy } from './pages/admin/AdminHierarchy';
import { AdminReview } from './pages/admin/AdminReview';
import { AdminUsers } from './pages/admin/AdminUsers';
import { AdminSettings } from './pages/admin/AdminSettings';
import { AdminStudents } from './pages/admin/AdminStudents';
import { AdminParents } from './pages/admin/AdminParents';
import { AdminTeachers } from './pages/admin/AdminTeachers';
import { AdminSubjects } from './pages/admin/AdminSubjects';
import { AdminChapterDetail } from './pages/admin/AdminChapterDetail';
import { AdminTopicDetail } from './pages/admin/AdminTopicDetail';
import { AdminSubtopicDetail } from './pages/admin/AdminSubtopicDetail';
import { AdminTextbooks } from './pages/admin/AdminTextbooks';
import { AdminTextbookReview } from './pages/admin/AdminTextbookReview';
import { AdminVideoPlans } from './pages/admin/AdminVideoPlans';
import { AdminScriptReview } from './pages/admin/AdminScriptReview';
import { AdminVideoReview } from './pages/admin/AdminVideoReview';
import { AdminQuizzes } from './pages/admin/AdminQuizzes';
import { AdminVideoStudio } from './pages/admin/AdminVideoStudio';
import { AdminPublishedContent } from './pages/admin/AdminPublishedContent';
import { AdminSidebar } from './components/admin/AdminSidebar';
import { AdminHeader } from './components/admin/AdminHeader';

// Learning views
import { StudentDashboard } from './pages/learn/StudentDashboard';
import { StudentVideoPlayer } from './pages/learn/StudentVideoPlayer';
import { StudentQuiz } from './pages/learn/StudentQuiz';
import { StudentAdaptiveQuiz } from './pages/learn/StudentAdaptiveQuiz';
import { StudentMastery } from './pages/learn/StudentMastery';
import { ReadOnlyDashboard } from './pages/learn/ReadOnlyDashboard';
import { ParentDashboard } from './pages/learn/ParentDashboard';
import { TeacherAssignments } from './pages/learn/TeacherAssignments';
import { StudentAssignments } from './pages/learn/StudentAssignments';

const isCurrentAppAdmin = (): boolean => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    // Hostname-based detection:
    // Production: admin.veyoralabs.net
    // Localhost dev: admin.localhost or host starting with admin.
    if (host === 'admin.veyoralabs.net' || host.startsWith('admin.')) {
      return true;
    }
    // Environment variable for local dev/build: VITE_APP_PORTAL=admin
    // NOTE: `import.meta.env` must be accessed as a direct member expression so
    // Vite can statically inject the value in both dev and production builds.
    const metaEnv = (import.meta as any).env;
    if (metaEnv?.VITE_APP_PORTAL === 'admin') {
      return true;
    }
    // Also support query param `?portal=admin` or localStorage for local development
    if (window.location.search.includes('portal=admin')) {
      return true;
    }
    try {
      if (localStorage.getItem('active_portal') === 'admin') {
        return true;
      }
    } catch {
      // ignore
    }
  }
  return false;
};

const MainLayout: React.FC = () => {
  const { user, loading, logout } = useAuth();
  const isAdminPortal = isCurrentAppAdmin();
  const [route, setRoute] = useState<string>('');
  const [routeParams, setRouteParams] = useState<any>({});
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('admin_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  const handleNavigate = (newRoute: string, params?: any) => {
    if (!user) return;

    // Strict RBAC routing guard
    let resolvedRoute = newRoute;
    if (user.role === 'admin') {
      if (!resolvedRoute.startsWith('admin-')) {
        resolvedRoute = 'admin-dashboard';
      }
    } else if (user.role === 'student') {
      const allowedStudentRoutes = [
        'student-dashboard',
        'student-assignments',
        'student-video',
        'student-quiz',
        'student-adaptive',
        'student-mastery',
      ];
      if (!allowedStudentRoutes.includes(resolvedRoute)) {
        resolvedRoute = 'student-dashboard';
      }
    } else if (user.role === 'parent') {
      if (resolvedRoute !== 'parent-dashboard') {
        resolvedRoute = 'parent-dashboard';
      }
    } else if (user.role === 'teacher') {
      const allowedTeacherRoutes = [
        'readonly-dashboard',
        'teacher-assignments',
      ];
      if (!allowedTeacherRoutes.includes(resolvedRoute)) {
        resolvedRoute = 'readonly-dashboard';
      }
    }

    if (params) {
      setRouteParams((prev: any) => ({ ...prev, ...params }));
    }
    setRoute(resolvedRoute);
  };

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      try {
        localStorage.setItem('admin_sidebar_collapsed', String(!prev));
      } catch {
        // ignore
      }
      return !prev;
    });
  };

  useEffect(() => {
    if (user) {
      if (user.role === 'admin') {
        setRoute('admin-dashboard');
      } else if (user.role === 'parent') {
        setRoute('parent-dashboard');
      } else if (user.role === 'teacher') {
        setRoute('readonly-dashboard');
      } else {
        setRoute('student-dashboard');
      }
    }
  }, [user]);

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, color: 'var(--text-secondary)', fontSize: '13.5px' }}>
        <div className="adm-spinner" style={{ width: 26, height: 26, borderRadius: '50%', border: '2px solid var(--border)', borderTopColor: 'var(--primary)' }} />
        Loading platform environment…
      </div>
    );
  }

  // Not logged in: Render dedicated login according to application domain / environment
  if (!user) {
    if (isAdminPortal) {
      return <AdminLogin />;
    }
    return <Login />;
  }

  // Cross-application protection
  if (isAdminPortal && user.role !== 'admin') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div className="glass-strong" style={{ maxWidth: 460, padding: '36px 32px', textAlign: 'center' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 500, letterSpacing: '-0.03em', color: 'var(--error)', marginBottom: '10px' }}>Access Denied — Administrator Portal</h2>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '24px', fontSize: '13.5px' }}>
            This portal is strictly restricted to institutional administrators. Student, Parent, and Teacher accounts belong on <strong>learn.veyoralabs.net</strong>.
          </p>
          <button onClick={logout} className="lrn-btn lrn-btn-primary" style={{ padding: '10px 20px' }}>
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (!isAdminPortal && user.role === 'admin') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div className="glass-strong" style={{ maxWidth: 480, padding: '36px 32px', textAlign: 'center' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: 500, letterSpacing: '-0.03em', color: 'var(--text)', marginBottom: '10px' }}>Administrator Session Detected</h2>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '24px', fontSize: '13.5px' }}>
            Administrator accounts are managed exclusively on <strong>admin.veyoralabs.net</strong>. Launch the operational console below to manage curriculum and review media.
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              onClick={() => {
                try { localStorage.setItem('active_portal', 'admin'); } catch {}
                window.location.search = '?portal=admin';
              }}
              className="lrn-btn lrn-btn-primary"
              style={{ padding: '10px 20px' }}
            >
              Open Admin Console →
            </button>
            <button onClick={logout} className="lrn-btn lrn-btn-secondary" style={{ padding: '10px 20px' }}>
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const getBreadcrumbs = () => {
    const portal = isAdminPortal ? 'Admin Portal' : 'Learning Portal';
    let current = 'Dashboard';
    switch (route) {

      case 'admin-dashboard':
        current = 'Dashboard';
        break;
      case 'admin-students':
        current = 'Students';
        break;
      case 'admin-parents':
        current = 'Parents';
        break;
      case 'admin-teachers':
        current = 'Teachers';
        break;
      case 'admin-subjects':
        current = 'Subjects';
        break;
      case 'admin-chapters':
      case 'admin-chapter-detail':
        current = 'Chapters';
        break;
      case 'admin-topics':
      case 'admin-topic-detail':
        current = 'Topics';
        break;
      case 'admin-subtopics':
      case 'admin-subtopic-detail':
        current = 'Subtopics';
        break;
      case 'admin-textbooks':
        current = 'Textbooks';
        break;
      case 'admin-textbook-review':
        current = 'Textbook Review';
        break;
      case 'admin-video-plans':
        current = 'Video Plans';
        break;
      case 'admin-script-review':
        current = 'Script Review';
        break;
      case 'admin-video-review':
        current = 'Video Review';
        break;
      case 'admin-quizzes':
        current = 'Quiz Management';
        break;
      case 'admin-video-studio':
        current = 'Video Studio';
        break;
      case 'admin-published-content':
        current = 'Published Content';
        break;
      case 'admin-pipeline':
        current = 'Processing Monitor';
        break;
      case 'admin-hierarchy':
        current = 'Content Hierarchy';
        break;
      case 'admin-review':
        current = 'Content Review';
        break;
      case 'admin-users':
        current = 'Users';
        break;
      case 'admin-settings':
        current = 'Settings';
        break;
      case 'student-dashboard':
        current = 'Student Overview';
        break;
      case 'student-assignments':
        current = 'Assignments & Submissions';
        break;
      case 'student-video':
        current = 'Pre-Rendered Video Lessons';
        break;
      case 'student-quiz':
        current = 'Topic Quizzes';
        break;
      case 'student-adaptive':
        current = 'Stage 6 Adaptive Practice';
        break;
      case 'student-mastery':
        current = 'Mastery Analytics';
        break;
      case 'parent-dashboard':
        current = "My Child's Learning";
        break;
      case 'readonly-dashboard':
        current = user?.role === 'teacher' ? 'My Students & Class Performance' : 'Academic Observer Summary';
        break;
      case 'teacher-assignments':
        current = 'Assignment Management';
        break;
    }
    return [portal, current];
  };

  const renderContent = () => {
    switch (route) {
      // Admin Portal - BUILD 02 User & Academic Management
      case 'admin-dashboard':
        return <AdminDashboard onNavigate={handleNavigate} />;
      case 'admin-students':
        return <AdminStudents onNavigate={handleNavigate} selectedStudentId={routeParams.studentId} />;
      case 'admin-parents':
        return <AdminParents onNavigate={handleNavigate} selectedParentId={routeParams.parentId} />;
      case 'admin-teachers':
        return <AdminTeachers onNavigate={handleNavigate} selectedTeacherId={routeParams.teacherId} />;
      case 'admin-subjects':
        return <AdminSubjects onNavigate={handleNavigate} selectedSubjectId={routeParams.subjectId} />;
      case 'admin-chapters':
      case 'admin-chapter-detail':
        return <AdminChapterDetail chapterId={routeParams.chapterId} onNavigate={handleNavigate} />;
      case 'admin-topics':
      case 'admin-topic-detail':
        return <AdminTopicDetail topicId={routeParams.topicId} onNavigate={handleNavigate} />;
      case 'admin-subtopics':
      case 'admin-subtopic-detail':
        return <AdminSubtopicDetail subtopicId={routeParams.subtopicId} onNavigate={handleNavigate} />;

      // Admin Portal - BUILD 03 Textbook Ingestion & Extraction
      case 'admin-textbooks':
        return <AdminTextbooks onNavigate={handleNavigate} />;
      case 'admin-textbook-review':
        return <AdminTextbookReview textbookId={routeParams.textbookId} onNavigate={handleNavigate} />;

      // Admin Portal - BUILD 04 Video Plan Generation & Review
      case 'admin-video-plans':
        return <AdminVideoPlans onNavigate={handleNavigate} initialTopicId={routeParams.topicId} />;

      // Admin Portal - BUILD 05 Educational Script Review
      case 'admin-script-review':
        return <AdminScriptReview onNavigate={handleNavigate} initialVideoId={routeParams.videoId} />;

      // Admin Portal - BUILD 06 Video Review & Publishing
      case 'admin-video-review':
        return <AdminVideoReview />;

      // Admin Portal - BUILD 07 Interactive Quiz Review
      case 'admin-quizzes':
        return <AdminQuizzes />;

      // Admin Portal - Consolidated One-Flow Video Studio
      case 'admin-video-studio':
        return <AdminVideoStudio onNavigate={handleNavigate} initialTextbookId={routeParams.textbookId} />;

      // Admin Portal - Published Content & Live Materials
      case 'admin-published-content':
        return <AdminPublishedContent onNavigate={handleNavigate} />;

      // Admin Portal - Pipeline, Review, Settings
      case 'admin-pipeline':
        return <AdminPipeline />;
      case 'admin-hierarchy':
        return <AdminHierarchy />;
      case 'admin-review':
        return <AdminReview />;
      case 'admin-users':
        return <AdminUsers />;
      case 'admin-settings':
        return <AdminSettings />;

      // Learning Portal (Student)
      case 'student-dashboard':
        return <StudentDashboard onNavigate={handleNavigate} />;
      case 'student-assignments':
        return <StudentAssignments onNavigate={handleNavigate} />;
      case 'student-video':
        return <StudentVideoPlayer onNavigate={handleNavigate} videoId={routeParams.videoId} />;
      case 'student-quiz':
        return <StudentQuiz onNavigate={handleNavigate} quizId={routeParams.quizId} topicId={routeParams.topicId} />;
      case 'student-adaptive':
        return <StudentAdaptiveQuiz onNavigate={handleNavigate} topicId={routeParams.topicId} />;
      case 'student-mastery':
        return <StudentMastery onNavigate={handleNavigate} />;

      // Learning Portal (Parent)
      case 'parent-dashboard':
        return <ParentDashboard />;

      // Learning Portal (Teacher)
      case 'readonly-dashboard':
        return <ReadOnlyDashboard onNavigate={handleNavigate} />;
      case 'teacher-assignments':
        return <TeacherAssignments />;

      default:
        return (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <h3 style={{ color: 'var(--text)' }}>Route not found</h3>
            <button
              onClick={() => handleNavigate(
                user.role === 'admin'
                  ? 'admin-dashboard'
                  : (user.role === 'parent'
                    ? 'parent-dashboard'
                    : (user.role === 'teacher' ? 'readonly-dashboard' : 'student-dashboard'))
              )}
              className="lrn-btn lrn-btn-primary"
              style={{ marginTop: '12px', padding: '9px 18px' }}
            >
              Return to Dashboard
            </button>
          </div>
        );
    }
  };

  if (isAdminPortal) {
    return (
      <div className="app-container">
        <AdminSidebar
          currentRoute={route}
          onRouteChange={(r) => handleNavigate(r)}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={toggleSidebarCollapsed}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <AdminHeader
            breadcrumbs={getBreadcrumbs()}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          />
          <main className="main-content">{renderContent()}</main>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <SidebarNav currentRoute={route} onRouteChange={(r) => handleNavigate(r)} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <HeaderBar breadcrumbs={getBreadcrumbs()} />
        <main className="main-content">{renderContent()}</main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainLayout />
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
