import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export const AUTH_REDIRECT_KEY = 'ahara_auth_redirect';

function ProtectedRoute({ children, reason }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const from = `${location.pathname}${location.search}`;
    const message =
      reason || 'Please log in or create an account to continue.';

    try {
      sessionStorage.setItem(
        AUTH_REDIRECT_KEY,
        JSON.stringify({ from, reason: message })
      );
    } catch {
      // Ignore storage quota errors
    }

    return (
      <Navigate
        to="/login"
        replace
        state={{ from, reason: message }}
      />
    );
  }

  return children;
}

export default ProtectedRoute;
