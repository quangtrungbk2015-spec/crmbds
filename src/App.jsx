import { Toaster } from "@/components/ui/toaster"
import { lazy, Suspense } from 'react';
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppLayout from '@/components/AppLayout';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import Mfa from '@/pages/Mfa';
// Add page imports here
import Home from '@/pages/Home';
const Notes = lazy(() => import('@/pages/Notes'));
const CalendarPage = lazy(() => import('@/pages/CalendarPage'));
const Appointments = lazy(() => import('@/pages/Appointments'));
const Tasks = lazy(() => import('@/pages/Tasks'));
const Customers = lazy(() => import('@/pages/Customers'));
const CustomerDetail = lazy(() => import('@/pages/CustomerDetail'));
const Settings = lazy(() => import('@/pages/Settings'));
const AuthCallback = lazy(() => import('@/pages/AuthCallback'));
const JoinTeam = lazy(() => import('@/pages/JoinTeam'));

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, checkAppState } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-border border-t-primary rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type !== 'auth_required') {
      return <main className="mx-auto max-w-lg p-8"><h1 className="text-2xl">Chưa kết nối được ứng dụng</h1><p className="my-4">Kiểm tra kết nối mạng hoặc cấu hình máy chủ rồi thử lại. Bản nháp trên máy vẫn được giữ.</p><button className="rounded bg-primary px-4 py-2 text-primary-foreground" onClick={checkAppState}>Thử kết nối lại</button></main>;
    }
  }

  // Render the main app
  return (
    <Suspense fallback={<div role="status" className="p-8 text-center">Đang mở…</div>}><Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/mfa" element={<Mfa />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/join" element={<JoinTeam />} />

      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/ghi-chu" element={<Notes />} />
          <Route path="/lich" element={<CalendarPage />} />
          <Route path="/nhac-hen" element={<Appointments />} />
          <Route path="/cong-viec" element={<Tasks />} />
          <Route path="/khach-hang" element={<Customers />} />
          <Route path="/khach-hang/:id" element={<CustomerDetail />} />
          <Route path="/cai-dat" element={<Settings />} />
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes></Suspense>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App
