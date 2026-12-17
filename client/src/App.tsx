import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { CitizenDashboardPage } from './pages/citizen/CitizenDashboardPage';
import { IssueDetailsPage } from './pages/citizen/IssueDetailsPage';
import { MyIssuesPage } from './pages/citizen/MyIssuesPage';
import { PublicIssuesPage } from './pages/citizen/PublicIssuesPage';
import { ReportIssuePage } from './pages/citizen/ReportIssuePage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminDepartmentsPage } from './pages/admin/AdminDepartmentsPage';
import { AdminIssueDetailsPage } from './pages/admin/AdminIssueDetailsPage';
import { AdminIssuesPage } from './pages/admin/AdminIssuesPage';
import { AdminStaffPage } from './pages/admin/AdminStaffPage';
import { StaffDashboardPage } from './pages/staff/StaffDashboardPage';
import { StaffIssueDetailsPage } from './pages/staff/StaffIssueDetailsPage';
import { StaffIssuesPage } from './pages/staff/StaffIssuesPage';

export function AppRoutes() {
  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/dashboard/citizen"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <CitizenDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/issues/report"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <ReportIssuePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/issues/my"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <MyIssuesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/issues"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <PublicIssuesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/issues/:id"
          element={
            <ProtectedRoute allowedRoles={['citizen']}>
              <IssueDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/staff"
          element={
            <ProtectedRoute allowedRoles={['department_staff']}>
              <StaffDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff/issues"
          element={
            <ProtectedRoute allowedRoles={['department_staff']}>
              <StaffIssuesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/staff/issues/:id"
          element={
            <ProtectedRoute allowedRoles={['department_staff']}>
              <StaffIssueDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/issues"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminIssuesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/issues/:id"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminIssueDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/departments"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminDepartmentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/staff"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminStaffPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute
              allowedRoles={['citizen', 'department_staff', 'admin']}
            >
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
