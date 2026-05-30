import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'

import ProtectedRoute from '@components/ProtectedRoute'
import DashboardLayout from '@components/layout/DashboardLayout'

import LandingPage from '@pages/LandingPage'
import LoginPage from '@pages/auth/LoginPage'
import RegisterPage from '@pages/auth/RegisterPage'
import DashboardHome from '@pages/dashboard/DashboardHome'
import BotsListPage from '@pages/dashboard/BotsListPage'
import BotDetailPage from '@pages/dashboard/BotDetailPage'

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#1a1a2e',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
            fontSize: '13px',
            padding: '12px 16px',
          },
          success: { iconTheme: { primary: '#6366f1', secondary: '#fff' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
        }}
      />

      <Routes>
        {/* Landing page */}
        <Route path="/" element={<LandingPage />} />

        {/* Auth routes */}
        <Route path="/login"    element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Protected dashboard routes */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <DashboardHome />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/bots"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <BotsListPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/bots/:id"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <BotDetailPage />
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        {/* Placeholder routes for future steps */}
        <Route
          path="/dashboard/conversations"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <div className="p-8 text-center text-white/50">Conversations — coming soon</div>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/settings"
          element={
            <ProtectedRoute>
              <DashboardLayout>
                <div className="p-8 text-center text-white/50">Settings — coming soon</div>
              </DashboardLayout>
            </ProtectedRoute>
          }
        />

        {/* Catch-all → landing */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
