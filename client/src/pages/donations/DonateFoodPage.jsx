import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Info, Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './DonationPages.css';

const DRAFT_KEY = 'ahara_donate_draft';

const ALLERGEN_OPTIONS = [
  'Dairy',
  'Nuts / Peanuts',
  'Gluten / Wheat',
  'Soy',
  'Eggs',
  'Not sure / May contain traces',
];

const INITIAL_FORM = {
  foodName: '',
  description: '',
  category: 'Cooked Meal',
  dietaryType: 'Vegetarian',
  quantity: '',
  preparedAt: '',
  storageNeeds: 'Room Temperature (Covered)',
  allergens: [],
  photoName: '',
  areaName: '',
  fullAddress: '',
  pickupStart: '',
  pickupDeadline: '',
};

function readSavedDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function DonateFoodPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const savedDraft = readSavedDraft();

  const [step, setStep] = useState(savedDraft?.step || 1);
  const [formData, setFormData] = useState(savedDraft?.formData || INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (submitted) return;
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ step, formData }));
    } catch {
      // Ignore storage quota errors
    }
  }, [step, formData, submitted]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const toggleAllergen = (item) => {
    setFormData((prev) => {
      const exists = prev.allergens.includes(item);
      const next = exists
        ? prev.allergens.filter((a) => a !== item)
        : [...prev.allergens, item];
      return { ...prev, allergens: next };
    });
    if (errors.allergens) {
      setErrors((prev) => ({ ...prev, allergens: '' }));
    }
  };

  const validateStep1 = () => {
    const next = {};
    if (!formData.foodName.trim()) next.foodName = 'Enter the food name or dishes.';
    if (!formData.quantity.trim()) next.quantity = 'Specify quantity or estimated portions.';
    if (!formData.preparedAt) next.preparedAt = 'Select preparation date and time.';
    if (formData.allergens.length === 0) {
      next.allergens = 'Select known allergens or choose "Not sure / May contain traces".';
    }
    return next;
  };

  const validateStep2 = () => {
    const next = {};
    if (!formData.areaName.trim()) {
      next.areaName = 'Enter an approximate neighbourhood or area.';
    }
    if (!formData.fullAddress.trim()) {
      next.fullAddress = 'Enter the exact pickup address for the claiming organisation.';
    }
    if (!formData.pickupStart) next.pickupStart = 'Select pickup start time.';
    if (!formData.pickupDeadline) {
      next.pickupDeadline = 'Select a safe collection deadline.';
    } else if (formData.pickupStart && formData.pickupDeadline <= formData.pickupStart) {
      next.pickupDeadline = 'Collection deadline must be after pickup start time.';
    }
    return next;
  };

  const handleNext = () => {
    const stepErrors = step === 1 ? validateStep1() : validateStep2();
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    setStep((prev) => prev + 1);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login', {
        state: {
          from: '/donate',
          reason: 'Please log in or register to submit your food donation. Your draft is saved.',
        },
      });
      return;
    }

    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <section className="journey-page">
        <div className="container">
          <div className="donate-card">
            <div className="alert alert-success" role="status">
              <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Donation Preview Ready</strong> — Your listing for{' '}
                <strong>{formData.foodName}</strong> ({formData.quantity}) has been
                validated.
              </div>
            </div>

            <div className="alert alert-warning">
              <Info size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Frontend Demo Notice:</strong> Backend persistence (Phase 2)
                is not connected yet, so this listing is not saved to a database.
              </div>
            </div>

            <h2>What Happens Next</h2>
            <ol style={{ paddingLeft: '1.25rem', color: 'var(--color-text-secondary)' }}>
              <li>Nearby verified organisations view the approximate area ({formData.areaName}).</li>
              <li>Your exact pickup address is shared only after an organisation claims the listing.</li>
              <li>Volunteers have a 30-minute window to accept pickup, or you can choose self-delivery.</li>
            </ol>

            <div className="form-actions-row">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setFormData(INITIAL_FORM);
                  setStep(1);
                  setSubmitted(false);
                }}
              >
                Create Another Listing
              </button>
              <Link to="/donations" className="btn btn-primary">
                Browse Demo Listings
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="journey-page">
      <div className="container">
        <div className="journey-header">
          <span className="section-tag">Donate Surplus Food</span>
          <h1>List Untouched, Unserved Food</h1>
          <p>
            Share accurate food handling details so nearby verified organisations
            can safely review and accept your donation.
          </p>
        </div>

        <nav className="stepper-bar" aria-label="Donation form progress">
          <div className={`stepper-item ${step === 1 ? 'is-active' : step > 1 ? 'is-done' : ''}`}>
            <span className="stepper-num">1</span>
            <span>Food &amp; Safety</span>
          </div>
          <div className={`stepper-item ${step === 2 ? 'is-active' : step > 2 ? 'is-done' : ''}`}>
            <span className="stepper-num">2</span>
            <span>Pickup &amp; Area</span>
          </div>
          <div className={`stepper-item ${step === 3 ? 'is-active' : ''}`}>
            <span className="stepper-num">3</span>
            <span>Review</span>
          </div>
        </nav>

        <form className="donate-card" onSubmit={handleSubmit} noValidate>
          {step === 1 && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="foodName">
                  Food Name / Dishes
                </label>
                <input
                  id="foodName"
                  name="foodName"
                  type="text"
                  className={`form-input ${errors.foodName ? 'form-input-error' : ''}`}
                  aria-invalid={Boolean(errors.foodName)}
                  aria-describedby={errors.foodName ? 'foodName-err' : undefined}
                  placeholder="e.g. Vegetable Pulao and Dal (Untouched)"
                  value={formData.foodName}
                  onChange={handleChange}
                />
                {errors.foodName && (
                  <span id="foodName-err" className="form-error">
                    {errors.foodName}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="description">
                  Food Description (Optional)
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={2}
                  className="form-textarea"
                  placeholder="Brief note on ingredients, spice level, or packaging"
                  value={formData.description}
                  onChange={handleChange}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="foodPhoto">
                  Food Photograph (Optional)
                </label>
                <input
                  id="foodPhoto"
                  name="foodPhoto"
                  type="file"
                  accept="image/*"
                  className="form-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    setFormData((prev) => ({
                      ...prev,
                      photoName: file ? file.name : '',
                    }));
                  }}
                />
                {formData.photoName && (
                  <span className="form-hint">Selected: {formData.photoName}</span>
                )}
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="category">
                    Food Category
                  </label>
                  <select
                    id="category"
                    name="category"
                    className="form-select"
                    value={formData.category}
                    onChange={handleChange}
                  >
                    <option value="Cooked Meal">Cooked Meal</option>
                    <option value="Baked Goods">Baked Goods</option>
                    <option value="Packaged Dry Food">Packaged Dry Food</option>
                    <option value="Fruits & Produce">Fruits &amp; Produce</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="dietaryType">
                    Dietary Classification
                  </label>
                  <select
                    id="dietaryType"
                    name="dietaryType"
                    className="form-select"
                    value={formData.dietaryType}
                    onChange={handleChange}
                  >
                    <option value="Vegetarian">Vegetarian</option>
                    <option value="Non-Vegetarian">Non-Vegetarian</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="quantity">
                  Quantity / Estimated Portions
                </label>
                <input
                  id="quantity"
                  name="quantity"
                  type="text"
                  className={`form-input ${errors.quantity ? 'form-input-error' : ''}`}
                  aria-invalid={Boolean(errors.quantity)}
                  aria-describedby={errors.quantity ? 'quantity-err' : undefined}
                  placeholder="e.g. 15 portions or 4 packed boxes"
                  value={formData.quantity}
                  onChange={handleChange}
                />
                {errors.quantity && (
                  <span id="quantity-err" className="form-error">
                    {errors.quantity}
                  </span>
                )}
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="preparedAt">
                    Preparation Date &amp; Time
                  </label>
                  <input
                    id="preparedAt"
                    name="preparedAt"
                    type="datetime-local"
                    className={`form-input ${errors.preparedAt ? 'form-input-error' : ''}`}
                    aria-invalid={Boolean(errors.preparedAt)}
                    aria-describedby={errors.preparedAt ? 'preparedAt-err' : undefined}
                    value={formData.preparedAt}
                    onChange={handleChange}
                  />
                  {errors.preparedAt && (
                    <span id="preparedAt-err" className="form-error">
                      {errors.preparedAt}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="storageNeeds">
                    Storage Conditions
                  </label>
                  <select
                    id="storageNeeds"
                    name="storageNeeds"
                    className="form-select"
                    value={formData.storageNeeds}
                    onChange={handleChange}
                  >
                    <option value="Room Temperature (Covered)">
                      Room Temperature (Covered)
                    </option>
                    <option value="Refrigerated">Refrigerated</option>
                    <option value="Hot / Insulated Container">
                      Hot / Insulated Container
                    </option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">Known Allergens (or select Not sure)</span>
                <div className="allergen-grid">
                  {ALLERGEN_OPTIONS.map((item) => {
                    const selected = formData.allergens.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        aria-pressed={selected}
                        className={`allergen-chip ${selected ? 'is-selected' : ''}`}
                        onClick={() => toggleAllergen(item)}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                {errors.allergens && (
                  <span className="form-error">{errors.allergens}</span>
                )}
              </div>

              <div className="form-actions-row" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-primary" onClick={handleNext}>
                  Next: Pickup &amp; Area <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="areaName">
                  Approximate Neighbourhood / Area (Shown Publicly)
                </label>
                <input
                  id="areaName"
                  name="areaName"
                  type="text"
                  className={`form-input ${errors.areaName ? 'form-input-error' : ''}`}
                  aria-invalid={Boolean(errors.areaName)}
                  aria-describedby={errors.areaName ? 'areaName-err' : undefined}
                  placeholder="e.g. Indiranagar, Bengaluru"
                  value={formData.areaName}
                  onChange={handleChange}
                />
                {errors.areaName && (
                  <span id="areaName-err" className="form-error">
                    {errors.areaName}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="fullAddress">
                  Exact Pickup Address (Private Until Claimed)
                </label>
                <textarea
                  id="fullAddress"
                  name="fullAddress"
                  rows={2}
                  className={`form-textarea ${errors.fullAddress ? 'form-input-error' : ''}`}
                  aria-invalid={Boolean(errors.fullAddress)}
                  aria-describedby="fullAddress-hint"
                  placeholder="House/building number, street, landmark"
                  value={formData.fullAddress}
                  onChange={handleChange}
                />
                <span id="fullAddress-hint" className="form-hint">
                  Your exact address is never shown on public listings; it is shared
                  only with the organisation that accepts your donation.
                </span>
                {errors.fullAddress && (
                  <span className="form-error">{errors.fullAddress}</span>
                )}
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="pickupStart">
                    Available Pickup From
                  </label>
                  <input
                    id="pickupStart"
                    name="pickupStart"
                    type="datetime-local"
                    className={`form-input ${errors.pickupStart ? 'form-input-error' : ''}`}
                    aria-invalid={Boolean(errors.pickupStart)}
                    value={formData.pickupStart}
                    onChange={handleChange}
                  />
                  {errors.pickupStart && (
                    <span className="form-error">{errors.pickupStart}</span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="pickupDeadline">
                    Safe Collection Deadline
                  </label>
                  <input
                    id="pickupDeadline"
                    name="pickupDeadline"
                    type="datetime-local"
                    className={`form-input ${
                      errors.pickupDeadline ? 'form-input-error' : ''
                    }`}
                    aria-invalid={Boolean(errors.pickupDeadline)}
                    value={formData.pickupDeadline}
                    onChange={handleChange}
                  />
                  {errors.pickupDeadline && (
                    <span className="form-error">{errors.pickupDeadline}</span>
                  )}
                </div>
              </div>

              <div className="form-actions-row">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setStep(1)}
                >
                  <ArrowLeft size={16} /> Back
                </button>
                <button type="button" className="btn btn-primary" onClick={handleNext}>
                  Review Listing <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="review-block">
                <div className="review-block-header">
                  <strong>1. Food &amp; Safety Details</strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setStep(1)}
                  >
                    Edit
                  </button>
                </div>
                <dl className="review-dl">
                  <dt>Food</dt>
                  <dd>
                    {formData.foodName} ({formData.dietaryType})
                  </dd>
                  <dt>Quantity</dt>
                  <dd>{formData.quantity}</dd>
                  <dt>Storage</dt>
                  <dd>{formData.storageNeeds}</dd>
                  <dt>Allergens</dt>
                  <dd>{formData.allergens.join(', ')}</dd>
                </dl>
              </div>

              <div className="review-block">
                <div className="review-block-header">
                  <strong>2. Pickup &amp; Location</strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setStep(2)}
                  >
                    Edit
                  </button>
                </div>
                <dl className="review-dl">
                  <dt>Public Area</dt>
                  <dd>{formData.areaName}</dd>
                  <dt>Private Pickup Address</dt>
                  <dd>{formData.fullAddress}</dd>
                  <dt>Safe Collection Window</dt>
                  <dd>
                    {formData.pickupStart} → {formData.pickupDeadline}
                  </dd>
                </dl>
              </div>

              {!isAuthenticated && (
                <div className="alert alert-warning" role="note" style={{ marginBottom: '1rem' }}>
                  <Lock size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <strong>Login Required to Submit:</strong> You can review your
                    listing freely. Clicking submit will take you to Login while
                    keeping this draft saved.
                  </div>
                </div>
              )}

              <div className="form-actions-row">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setStep(2)}
                >
                  <ArrowLeft size={16} /> Back
                </button>
                <button type="submit" className="btn btn-primary">
                  {isAuthenticated ? 'Confirm & Submit Donation' : 'Log In & Submit Donation'}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </section>
  );
}

export default DonateFoodPage;
