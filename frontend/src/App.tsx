import { Routes, Route, Navigate } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { PublicQrPage } from './pages/PublicQrPage';
import { DashboardPage } from './pages/user/DashboardPage';
import { SosPage } from './pages/user/SosPage';
import { LiveLocationPage } from './pages/user/LiveLocationPage';
import { ContactsPage } from './pages/user/ContactsPage';
import { GroupsPage } from './pages/user/GroupsPage';
import { JourneyPage } from './pages/user/JourneyPage';
import { AiAssistantPage } from './pages/user/AiAssistantPage';
import { NearbyPlacesPage } from './pages/user/NearbyPlacesPage';
import { ReportsPage } from './pages/user/ReportsPage';
import { QrCardPage } from './pages/user/QrCardPage';
import { EvidenceLockerPage } from './pages/user/EvidenceLockerPage';
import { HistoryPage } from './pages/user/HistoryPage';
import { ProfilePage } from './pages/user/ProfilePage';
import { SettingsPage } from './pages/user/SettingsPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminIncidentsPage } from './pages/admin/AdminIncidentsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';

function WithLayout({
  children,
  adminOnly = false,
}: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  return (
    <ProtectedRoute adminOnly={adminOnly}>
      <AppLayout>{children}</AppLayout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/qr/:token" element={<PublicQrPage />} />

      {/* User Protected Routes */}
      <Route path="/dashboard" element={<WithLayout><DashboardPage /></WithLayout>} />
      <Route path="/sos" element={<WithLayout><SosPage /></WithLayout>} />
      <Route path="/location" element={<WithLayout><LiveLocationPage /></WithLayout>} />
      <Route path="/contacts" element={<WithLayout><ContactsPage /></WithLayout>} />
      <Route path="/groups" element={<WithLayout><GroupsPage /></WithLayout>} />
      <Route path="/journey" element={<WithLayout><JourneyPage /></WithLayout>} />
      <Route path="/ai-assistant" element={<WithLayout><AiAssistantPage /></WithLayout>} />
      <Route path="/places" element={<WithLayout><NearbyPlacesPage /></WithLayout>} />
      <Route path="/reports" element={<WithLayout><ReportsPage /></WithLayout>} />
      <Route path="/qr-card" element={<WithLayout><QrCardPage /></WithLayout>} />
      <Route path="/evidence" element={<WithLayout><EvidenceLockerPage /></WithLayout>} />
      <Route path="/history" element={<WithLayout><HistoryPage /></WithLayout>} />
      <Route path="/profile" element={<WithLayout><ProfilePage /></WithLayout>} />
      <Route path="/settings" element={<WithLayout><SettingsPage /></WithLayout>} />

      {/* Admin Protected Routes */}
      <Route path="/admin" element={<WithLayout adminOnly><AdminDashboardPage /></WithLayout>} />
      <Route path="/admin/users" element={<WithLayout adminOnly><AdminUsersPage /></WithLayout>} />
      <Route path="/admin/incidents" element={<WithLayout adminOnly><AdminIncidentsPage /></WithLayout>} />
      <Route path="/admin/reports" element={<WithLayout adminOnly><AdminReportsPage /></WithLayout>} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
