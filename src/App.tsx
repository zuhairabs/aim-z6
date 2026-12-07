import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ui/primitives';
import { AppShell } from './components/layout/AppShell';
import { LoginPage } from './pages/auth/LoginPage';
import { InstallPrompt } from './components/common/InstallPrompt';

// Member Portal Pages
import { MemberDashboardPage } from './pages/member/MemberDashboardPage';
import { RequestSyllabusPage } from './pages/member/RequestSyllabusPage';
import { MyRequestsPage } from './pages/member/MyRequestsPage';
import { MySyllabusesPage } from './pages/member/MySyllabusesPage';
import { MyProfilePage } from './pages/member/MyProfilePage';

// Shared Authenticated Pages
import { SyllabusCataloguePage } from './pages/catalogue/SyllabusCataloguePage';
import { HelpCentrePage } from './pages/help/HelpCentrePage';

// Admin Portal Pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminRequestsPage } from './pages/admin/AdminRequestsPage';
import { AdminSyllabusesPage } from './pages/admin/AdminSyllabusesPage';
import { AdminClassesPage } from './pages/admin/AdminClassesPage';
import { AdminMembersPage } from './pages/admin/AdminMembersPage';
import { AdminAnticipationPage } from './pages/admin/AdminAnticipationPage';
import { AdminCategoriesPage } from './pages/admin/AdminCategoriesPage';
import { AdminHelpPage } from './pages/admin/AdminHelpPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

function FullScreenLoader() {
  return (
    <div className="page-wrapper-bg flex min-h-[100svh] items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-[#314F6A]" />
        <p className="text-xs font-medium text-[#7E655D]">Loading AIM Z6 Supply…</p>
      </div>
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { authReady, loadingProfile, appUser } = useAuth();
  if (!authReady || loadingProfile) return <FullScreenLoader />;
  if (!appUser) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAdminView } = useAuth();
  if (!isAdminView) return <Navigate to="/member/dashboard" replace />;
  return <>{children}</>;
}

function RequireSuperAdmin({ children }: { children: React.ReactNode }) {
  const { effectiveRole } = useAuth();
  if (effectiveRole !== 'super_admin') return <Navigate to="/admin/dashboard" replace />;
  return <>{children}</>;
}

function RequireHelpPermission({ children }: { children: React.ReactNode }) {
  const { effectiveRole, appUser } = useAuth();
  if (effectiveRole === 'super_admin' || (effectiveRole === 'app_admin' && appUser?.canManageHelp)) {
    return <>{children}</>;
  }
  return <Navigate to="/admin/dashboard" replace />;
}

function RoleHomeRedirect() {
  const { authReady, loadingProfile, appUser, isAdminView } = useAuth();
  if (!authReady || loadingProfile) return <FullScreenLoader />;
  if (!appUser) return <Navigate to="/login" replace />;
  return <Navigate to={isAdminView ? '/admin/dashboard' : '/member/dashboard'} replace />;
}

function PublicLoginRoute() {
  const { authReady, loadingProfile, appUser, isAdminView } = useAuth();
  if (!authReady || loadingProfile) return <FullScreenLoader />;
  if (appUser) {
    return <Navigate to={isAdminView ? '/admin/dashboard' : '/member/dashboard'} replace />;
  }
  return <LoginPage />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<PublicLoginRoute />} />
              <Route path="/" element={<RoleHomeRedirect />} />

              <Route
                element={
                  <RequireAuth>
                    <AppShell />
                  </RequireAuth>
                }
              >
                {/* Member Portal */}
                <Route path="/member/dashboard" element={<MemberDashboardPage />} />
                <Route path="/member/request-syllabus" element={<RequestSyllabusPage />} />
                <Route path="/member/my-requests" element={<MyRequestsPage />} />
                <Route path="/member/my-syllabuses" element={<MySyllabusesPage />} />
                <Route path="/member/profile" element={<MyProfilePage />} />

                {/* Shared Authenticated */}
                <Route path="/catalogue" element={<SyllabusCataloguePage />} />
                <Route path="/help" element={<HelpCentrePage />} />

                {/* Admin Portal */}
                <Route
                  path="/admin/dashboard"
                  element={
                    <RequireAdmin>
                      <AdminDashboardPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/requests"
                  element={
                    <RequireAdmin>
                      <AdminRequestsPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/syllabuses"
                  element={
                    <RequireAdmin>
                      <AdminSyllabusesPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/classes"
                  element={
                    <RequireAdmin>
                      <AdminClassesPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/members"
                  element={
                    <RequireAdmin>
                      <AdminMembersPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/categories"
                  element={
                    <RequireAdmin>
                      <RequireSuperAdmin>
                        <AdminCategoriesPage />
                      </RequireSuperAdmin>
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/help-management"
                  element={
                    <RequireAdmin>
                      <RequireHelpPermission>
                        <AdminHelpPage />
                      </RequireHelpPermission>
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/analytics"
                  element={
                    <RequireAdmin>
                      <AdminAnalyticsPage />
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/settings"
                  element={
                    <RequireAdmin>
                      <RequireSuperAdmin>
                        <AdminSettingsPage />
                      </RequireSuperAdmin>
                    </RequireAdmin>
                  }
                />
                <Route
                  path="/admin/anticipation"
                  element={
                    <RequireAdmin>
                      <AdminAnticipationPage />
                    </RequireAdmin>
                  }
                />
              </Route>

              <Route path="*" element={<RoleHomeRedirect />} />
            </Routes>
          </BrowserRouter>
          <Toaster
            position="top-right"
            richColors
            toastOptions={{
              style: {
                fontFamily: 'Poppins, sans-serif',
              },
            }}
          />
          <InstallPrompt />
      </AuthProvider>
    </ErrorBoundary>
  );
}
