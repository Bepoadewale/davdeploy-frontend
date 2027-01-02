import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { FinishedProgress, PageLoading } from './components/Progress';
import { AppShell } from './layout/AppShell';

const HomePage = lazy(() => import('./pages/HomePage'));
const TeamPage = lazy(() => import('./pages/TeamPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const PublicCustomerInfoPage = lazy(() => import('./pages/PublicCustomerInfoPage'));
const StatusPage = lazy(() => import('./pages/StatusPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const BlogPostPage = lazy(() => import('./pages/BlogPostPage'));
const BlogManagePage = lazy(() => import('./pages/BlogManagePage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage'));
const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const NewPlanPage = lazy(() => import('./pages/NewPlanPage'));
const PlanPage = lazy(() => import('./pages/PlanPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const ActivityPage = lazy(() => import('./pages/ActivityPage'));
const ConnectionsPage = lazy(() => import('./pages/ConnectionsPage'));
const GitHubCallbackPage = lazy(() => import('./pages/GitHubCallbackPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AgentsPage = lazy(() => import('./pages/AgentsPage'));
const AuthorizePage = lazy(() => import('./pages/AuthorizePage'));
const HelpPage = lazy(() => import('./pages/HelpPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

function ProtectedRoutes() {
  const { profile, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoading />;
  if (!profile) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <AppShell />;
}

export default function App() {
  return (
    <>
      <FinishedProgress />
      <Suspense fallback={<PageLoading label="Loading page…" />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/security" element={<PublicCustomerInfoPage />} />
          <Route path="/privacy" element={<PublicCustomerInfoPage />} />
          <Route path="/terms" element={<PublicCustomerInfoPage />} />
          <Route path="/acceptable-use" element={<PublicCustomerInfoPage />} />
          <Route path="/subprocessors" element={<PublicCustomerInfoPage />} />
          <Route path="/status" element={<StatusPage />} />
          <Route path="/pricing" element={<PublicCustomerInfoPage />} />
          <Route path="/disconnect" element={<PublicCustomerInfoPage />} />
          <Route path="/faq" element={<PublicCustomerInfoPage />} />
          <Route path="/support" element={<PublicCustomerInfoPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/authorize" element={<AuthorizePage />} />
          <Route element={<ProtectedRoutes />}>
            <Route path="/overview" element={<OverviewPage />} />
            <Route path="/plans/new" element={<NewPlanPage />} />
            <Route path="/plans/:revisionId" element={<PlanPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/activity" element={<ActivityPage />} />
            <Route path="/connections" element={<ConnectionsPage />} />
            <Route path="/connections/github/callback" element={<GitHubCallbackPage />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/blog/manage" element={<BlogManagePage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}
