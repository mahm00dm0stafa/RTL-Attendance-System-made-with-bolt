import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import Layout from './components/Layout';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import StudentsPage from './pages/StudentsPage';
import GroupsPage from './pages/GroupsPage';
import ScanPage from './pages/ScanPage';
import ClosePage from './pages/ClosePage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ReportsPage from './pages/ReportsPage';
import PrintPage from './pages/PrintPage';
import BarcodesPage from './pages/BarcodesPage';
import TeachersPage from './pages/TeachersPage';
import { Spinner } from './components/ui';

function Protected() {
  const { session, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/login" replace />;
  return <Layout />;
}

function AppRoutes() {
  const { session, loading } = useAuth();
  return (
    <Routes>
      <Route
        path="/login"
        element={loading ? <Spinner /> : session ? <Navigate to="/" replace /> : <AuthPage />}
      />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<Protected />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/groups" element={<GroupsPage />} />
        <Route path="/scan" element={<ScanPage />} />
        <Route path="/scan/new/:groupId" element={<ScanPage />} />
        <Route path="/scan/:sessionId" element={<ScanPage />} />
        <Route path="/close/:sessionId" element={<ClosePage />} />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/print" element={<PrintPage />} />
        <Route path="/barcodes" element={<BarcodesPage />} />
        <Route path="/teachers" element={<TeachersPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
