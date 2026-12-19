import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AUTH_REDIRECT_KEY } from '../../components/common/ProtectedRoute';
import { FadeIn } from '../../components/common/MotionPrimitives';
import './AuthPages.css';

function readPendingRedirect(locationState) {
  if (locationState?.from) {
    return { from: locationState.from, reason: locationState.reason || '' };
  }
  try {
    const raw = sessionStorage.getItem(AUTH_REDIRECT_KEY);
    return raw ? JSON.parse(raw) : { from: '', reason: '' };
  } catch {
    return { from: '', reason: '' };
  }
}

function LoginPage() {
  const { loginPreview } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const pending = readPendingRedirect(location.state);
  const redirectReason = pending.reason;
  const redirectTo = pending.from;

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (statusMessage) {
      setStatusMessage('');
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!formData.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!formData.password) {
      nextErrors.password = 'Password is required.';
    } else if (formData.password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }

    return nextErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    loginPreview({ email: formData.email.trim() });

    try {
      sessionStorage.removeItem(AUTH_REDIRECT_KEY);
    } catch {
      // Ignore storage errors
    }

    if (redirectTo) {
      navigate(redirectTo, { replace: true });
      return;
    }

    // Phase 1/preview session only; backend JWT login is added in Phase 2.
    setStatusMessage(
      'Preview session active. Backend JWT authentication will be connected in Phase 2.'
    );
  };

  return (
    <section className="auth-section">
      <div className="container">
        <FadeIn>
          <div className="auth-card">
            <div className="auth-header">
              <div className="icon-box" style={{ margin: '0 auto 0.9rem' }}>
                <LogIn size={22} />
              </div>
              <h1>Welcome Back</h1>
              <p>Log in to your AHARA account to manage donations or deliveries.</p>
            </div>

            {redirectReason && (
              <div className="alert alert-warning" role="status">
                <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{redirectReason}</span>
              </div>
            )}

            {statusMessage && (
              <div className="alert alert-success" role="status">
                <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{statusMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="login-email">
                  Email Address
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className={`form-input ${errors.email ? 'form-input-error' : ''}`}
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                />
                {errors.email && <span className="form-error">{errors.email}</span>}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="login-password">
                  Password
                </label>
                <div className="password-wrapper">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className={`form-input ${errors.password ? 'form-input-error' : ''}`}
                    placeholder="Enter your password"
                    style={{ paddingRight: '2.5rem' }}
                    value={formData.password}
                    onChange={handleChange}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
                {errors.password && <span className="form-error">{errors.password}</span>}
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                Log In
              </button>
            </form>

            <div className="auth-footer">
              New to AHARA?{' '}
              <Link
                to="/register"
                state={redirectTo ? { from: redirectTo, reason: redirectReason } : undefined}
              >
                Create an account
              </Link>
            </div>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}

export default LoginPage;
