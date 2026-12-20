import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/common/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import HomePage from './pages/public/HomePage';
import AboutPage from './pages/public/AboutPage';
import HowItWorksPage from './pages/public/HowItWorksPage';
import FoodSafetyPage from './pages/public/FoodSafetyPage';
import ContactPage from './pages/public/ContactPage';
import NotFoundPage from './pages/public/NotFoundPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import DonateFoodPage from './pages/donations/DonateFoodPage';
import FindFoodPage from './pages/donations/FindFoodPage';
import DonorDashboardPage from './pages/donations/DonorDashboardPage';
import OrganisationDashboardPage from './pages/organisations/OrganisationDashboardPage';
import VolunteerDashboardPage from './pages/volunteers/VolunteerDashboardPage';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route
                path="/donate"
                element={
                  <ProtectedRoute
                    allowedRoles={['donor']}
                    reason="Please log in or create an account to share surplus food with the community."
                  >
                    <DonateFoodPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/donor/dashboard"
                element={
                  <ProtectedRoute
                    allowedRoles={['donor']}
                    reason="Please log in as a donor to manage your surplus food donations."
                  >
                    <DonorDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/organisation/dashboard"
                element={
                  <ProtectedRoute
                    allowedRoles={['organisation']}
                    reason="Please log in as a recipient organisation to view your dashboard."
                  >
                    <OrganisationDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/volunteer/dashboard"
                element={
                  <ProtectedRoute
                    allowedRoles={['volunteer']}
                    reason="Please log in as an active volunteer to view delivery tasks."
                  >
                    <VolunteerDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/donations"
                element={
                  <ProtectedRoute reason="Please log in or create an account to explore available food donations.">
                    <FindFoodPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/food-safety" element={<FoodSafetyPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}

export default App;
