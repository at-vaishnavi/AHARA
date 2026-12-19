import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AUTH_REDIRECT_KEY = 'ahara_auth_redirect';

function ProtectedRoute({ children, reason, allowedRoles }) {
  const { user, isAuthenticated, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <section className="journey-page">
        <div className="container">
          <div className="donate-card" role="status" aria-live="polite">
            <p style={{ margin: 0 }}>Restoring your AHARA session...</p>
          </div>
        </div>
      </section>
    );
  }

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

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return (
      <section className="journey-page">
        <div className="container">
          <div className="donate-card">
            <div className="alert alert-warning" role="alert">
              <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Access Restricted:</strong> Your account role ({user.role})
                does not have permission to view this page.
              </div>
            </div>
            <div className="form-actions-row" style={{ borderTop: 'none', paddingTop: 0 }}>
              <Link to="/" className="btn btn-outline">
                Return Home
              </Link>
              {user.role === 'donor' && (
                <Link to="/donor/dashboard" className="btn btn-primary">
                  Open Donor Dashboard
                </Link>
              )}
              {user.role === 'organisation' && (
                <Link to="/donations" className="btn btn-primary">
                  Find Available Food
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return children;
}

export default ProtectedRoute;
