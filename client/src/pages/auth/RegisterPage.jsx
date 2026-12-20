import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Info, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { AUTH_REDIRECT_KEY } from '../../components/common/ProtectedRoute';
import { FadeIn } from '../../components/common/MotionPrimitives';
import {
  DIETARY_PREFERENCES,
  DONOR_TYPES,
  ORGANISATION_TYPES,
  ROLE_OPTIONS,
  USER_ROLES,
} from '../../utils/constants';
import './AuthPages.css';

const initialFormState = {
  role: USER_ROLES.DONOR,
  fullName: '',
  email: '',
  phone: '',
  address: '',
  password: '',
  confirmPassword: '',
  // Donor fields
  donorType: DONOR_TYPES[0],
  businessName: '',
  // Recipient Organisation fields
  organisationName: '',
  organisationType: ORGANISATION_TYPES[0],
  registrationNumber: '',
  capacityPortions: '',
  dietaryPreference: DIETARY_PREFERENCES[0],
  // Volunteer fields
  serviceArea: '',
  transportMode: 'Two-Wheeler',
};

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

function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const pending = readPendingRedirect(location.state);
  const redirectTo = pending.from;
  const redirectReason = pending.reason;

  const [formData, setFormData] = useState(initialFormState);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (apiError) {
      setApiError('');
    }
  };

  const handleRoleChange = (roleValue) => {
    setFormData((prev) => ({ ...prev, role: roleValue }));
    setErrors({});
    setApiError('');
  };

  const validate = () => {
    const nextErrors = {};

    if (!formData.fullName.trim()) {
      nextErrors.fullName = 'Full name is required.';
    }
    if (!formData.email.trim()) {
      nextErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (!formData.phone.trim()) {
      nextErrors.phone = 'Phone number is required.';
    } else if (!/^[0-9+\-\s()]{7,15}$/.test(formData.phone.trim())) {
      nextErrors.phone = 'Please enter a valid phone number.';
    }

    if (!formData.address.trim()) {
      nextErrors.address = 'Address / city is required.';
    }

    if (formData.role === USER_ROLES.RECIPIENT) {
      if (!formData.organisationName.trim()) {
        nextErrors.organisationName = 'Organisation name is required.';
      }
      if (!formData.registrationNumber.trim()) {
        nextErrors.registrationNumber = 'Registration or trust ID is required.';
      }
      if (!formData.capacityPortions || Number(formData.capacityPortions) <= 0) {
        nextErrors.capacityPortions = 'Please enter daily meal capacity.';
      }
    }

    if (formData.role === USER_ROLES.VOLUNTEER && !formData.serviceArea.trim()) {
      nextErrors.serviceArea = 'Please enter your preferred pickup/delivery area.';
    }

    if (!formData.password) {
      nextErrors.password = 'Password is required.';
    } else if (formData.password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.';
    }

    if (formData.confirmPassword !== formData.password) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    return nextErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    setApiError('');

    try {
      const data = await register({
        name: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        password: formData.password,
        role: formData.role,
        donorType: formData.donorType,
        businessName: formData.businessName.trim(),
        organisationName: formData.organisationName.trim(),
        organisationType: formData.organisationType,
        registrationNumber: formData.registrationNumber.trim(),
        capacityPortions: formData.capacityPortions,
        dietaryPreference: formData.dietaryPreference,
        serviceArea: formData.serviceArea.trim(),
        transportMode: formData.transportMode,
      });

      try {
        sessionStorage.removeItem(AUTH_REDIRECT_KEY);
      } catch {
        // Ignore storage errors
      }

      toast.success(data.message || 'Account created successfully!');

      if (redirectTo) {
        navigate(redirectTo, { replace: true });
        return;
      }

      const defaultDest =
        data.user?.role === 'donor'
          ? '/donor/dashboard'
          : data.user?.role === 'organisation'
            ? '/organisation/dashboard'
            : data.user?.role === 'volunteer'
              ? '/volunteer/dashboard'
              : '/';
      navigate(defaultDest, { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'Registration failed. Please review your details and try again.';
      setApiError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="auth-section">
      <div className="container">
        <FadeIn>
          <div className="auth-card auth-card-wide">
            <div className="auth-header">
              <div className="icon-box" style={{ margin: '0 auto 0.9rem' }}>
                <UserPlus size={22} />
              </div>
              <h1>Join AHARA</h1>
              <p>Choose your role and complete the details below to get started.</p>
            </div>

            {redirectReason && (
              <div className="alert alert-warning" role="status">
                <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{redirectReason}</span>
              </div>
            )}

            {apiError && (
              <div className="alert alert-danger" role="alert">
                <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{apiError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label className="form-label">Select Your Role</label>
                <div className="role-selector" role="radiogroup" aria-label="User role">
                  {ROLE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={formData.role === option.value}
                      className={`role-option ${
                        formData.role === option.value ? 'is-selected' : ''
                      }`}
                      onClick={() => handleRoleChange(option.value)}
                    >
                      <strong>{option.label}</strong>
                      <span>{option.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-fullName">
                    {formData.role === USER_ROLES.RECIPIENT
                      ? 'Contact Person Name'
                      : 'Full Name'}
                  </label>
                  <input
                    id="reg-fullName"
                    name="fullName"
                    type="text"
                    className={`form-input ${errors.fullName ? 'form-input-error' : ''}`}
                    placeholder="Enter full name"
                    value={formData.fullName}
                    onChange={handleChange}
                  />
                  {errors.fullName && <span className="form-error">{errors.fullName}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="reg-email">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    className={`form-input ${errors.email ? 'form-input-error' : ''}`}
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                  />
                  {errors.email && <span className="form-error">{errors.email}</span>}
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-phone">
                    Phone Number
                  </label>
                  <input
                    id="reg-phone"
                    name="phone"
                    type="tel"
                    className={`form-input ${errors.phone ? 'form-input-error' : ''}`}
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                  {errors.phone && <span className="form-error">{errors.phone}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="reg-address">
                    Address / City
                  </label>
                  <input
                    id="reg-address"
                    name="address"
                    type="text"
                    className={`form-input ${errors.address ? 'form-input-error' : ''}`}
                    placeholder="Street, area, city"
                    value={formData.address}
                    onChange={handleChange}
                  />
                  {errors.address && <span className="form-error">{errors.address}</span>}
                </div>
              </div>

              {/* Role-Specific Fields: Donor */}
              {formData.role === USER_ROLES.DONOR && (
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-donorType">
                      Donor Category
                    </label>
                    <select
                      id="reg-donorType"
                      name="donorType"
                      className="form-select"
                      value={formData.donorType}
                      onChange={handleChange}
                    >
                      {DONOR_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-businessName">
                      Organisation / Restaurant Name (Optional)
                    </label>
                    <input
                      id="reg-businessName"
                      name="businessName"
                      type="text"
                      className="form-input"
                      placeholder="Leave blank for household"
                      value={formData.businessName}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              )}

              {/* Role-Specific Fields: Recipient Organisation */}
              {formData.role === USER_ROLES.RECIPIENT && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-orgName">
                        Organisation Name
                      </label>
                      <input
                        id="reg-orgName"
                        name="organisationName"
                        type="text"
                        className={`form-input ${
                          errors.organisationName ? 'form-input-error' : ''
                        }`}
                        placeholder="Registered organisation name"
                        value={formData.organisationName}
                        onChange={handleChange}
                      />
                      {errors.organisationName && (
                        <span className="form-error">{errors.organisationName}</span>
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-orgType">
                        Organisation Type
                      </label>
                      <select
                        id="reg-orgType"
                        name="organisationType"
                        className="form-select"
                        value={formData.organisationType}
                        onChange={handleChange}
                      >
                        {ORGANISATION_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-regNum">
                        Registration / Trust ID
                      </label>
                      <input
                        id="reg-regNum"
                        name="registrationNumber"
                        type="text"
                        className={`form-input ${
                          errors.registrationNumber ? 'form-input-error' : ''
                        }`}
                        placeholder="Official registration number"
                        value={formData.registrationNumber}
                        onChange={handleChange}
                      />
                      {errors.registrationNumber && (
                        <span className="form-error">{errors.registrationNumber}</span>
                      )}
                    </div>

                    <div className="form-group">
                      <label className="form-label" htmlFor="reg-capacity">
                        Daily Meal Capacity (Portions)
                      </label>
                      <input
                        id="reg-capacity"
                        name="capacityPortions"
                        type="number"
                        min="1"
                        className={`form-input ${
                          errors.capacityPortions ? 'form-input-error' : ''
                        }`}
                        placeholder="e.g. 50"
                        value={formData.capacityPortions}
                        onChange={handleChange}
                      />
                      {errors.capacityPortions && (
                        <span className="form-error">{errors.capacityPortions}</span>
                      )}
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-dietary">
                      Dietary Preference
                    </label>
                    <select
                      id="reg-dietary"
                      name="dietaryPreference"
                      className="form-select"
                      value={formData.dietaryPreference}
                      onChange={handleChange}
                    >
                      {DIETARY_PREFERENCES.map((pref) => (
                        <option key={pref} value={pref}>
                          {pref}
                        </option>
                      ))}
                    </select>
                    <span className="form-hint">
                      Note: Recipient organisations require admin verification before
                      accessing full recipient features.
                    </span>
                  </div>
                </>
              )}

              {/* Role-Specific Fields: Volunteer */}
              {formData.role === USER_ROLES.VOLUNTEER && (
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-serviceArea">
                      Preferred Service Area / Locality
                    </label>
                    <input
                      id="reg-serviceArea"
                      name="serviceArea"
                      type="text"
                      className={`form-input ${
                        errors.serviceArea ? 'form-input-error' : ''
                      }`}
                      placeholder="e.g. Indiranagar, Koramangala"
                      value={formData.serviceArea}
                      onChange={handleChange}
                    />
                    {errors.serviceArea && (
                      <span className="form-error">{errors.serviceArea}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="reg-transport">
                      Transport Mode
                    </label>
                    <select
                      id="reg-transport"
                      name="transportMode"
                      className="form-select"
                      value={formData.transportMode}
                      onChange={handleChange}
                    >
                      <option value="Two-Wheeler">Two-Wheeler</option>
                      <option value="Car">Car</option>
                      <option value="Bicycle / On Foot">Bicycle / On Foot</option>
                    </select>
                  </div>
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label" htmlFor="reg-password">
                    Password
                  </label>
                  <div className="password-wrapper">
                    <input
                      id="reg-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      className={`form-input ${errors.password ? 'form-input-error' : ''}`}
                      placeholder="At least 6 characters"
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

                <div className="form-group">
                  <label className="form-label" htmlFor="reg-confirmPassword">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirmPassword"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    className={`form-input ${
                      errors.confirmPassword ? 'form-input-error' : ''
                    }`}
                    placeholder="Re-enter password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                  />
                  {errors.confirmPassword && (
                    <span className="form-error">{errors.confirmPassword}</span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="btn btn-primary btn-full"
                disabled={submitting}
              >
                {submitting ? 'Creating Account...' : 'Create AHARA Account'}
              </button>
            </form>

            <div className="auth-footer">
              Already have an account?{' '}
              <Link
                to="/login"
                state={redirectTo ? { from: redirectTo, reason: redirectReason } : undefined}
              >
                Log in
              </Link>
            </div>
          </div>
        </FadeIn>
      </div>
    </section>
  );
}

export default RegisterPage;
