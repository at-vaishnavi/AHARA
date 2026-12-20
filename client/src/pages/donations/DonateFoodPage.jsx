import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Info,
  X,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import LocationPickerMap from '../../components/common/LocationPickerMap';
import './DonationPages.css';

const MAX_PHOTO_COUNT = 5;
const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_PHOTO_EXT = /\.(jpe?g|png|webp)$/i;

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
  portions: '10',
  preparedAt: '',
  storageNeeds: 'Room Temperature (Covered)',
  allergens: [],
  imageUrl: '',
  areaName: '',
  lat: '',
  lng: '',
  fullAddress: '',
  pickupStart: '',
  pickupDeadline: '',
  isUntouchedConfirmed: false,
};

function toDateTimeLocal(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function DonateFoodPage() {
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const navigate = useNavigate();
  const toast = useToast();

  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [photoItems, setPhotoItems] = useState([]);
  const fileInputRef = useRef(null);
  const blobUrlsRef = useRef(new Set());
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [loadingEdit, setLoadingEdit] = useState(Boolean(editId));
  const [submitting, setSubmitting] = useState(false);
  const [savedDonation, setSavedDonation] = useState(null);

  useEffect(() => {
    const tracked = blobUrlsRef.current;
    return () => {
      tracked.forEach((url) => URL.revokeObjectURL(url));
      tracked.clear();
    };
  }, []);

  useEffect(() => {
    if (!editId) return undefined;
    let active = true;

    (async () => {
      setLoadingEdit(true);
      setApiError('');
      try {
        const { data } = await api.get(`/donations/${editId}`);
        const d = data.donation;
        if (active && d) {
          setFormData({
            foodName: d.foodName || '',
            description: d.description || '',
            category: d.category || 'Cooked Meal',
            dietaryType: d.dietaryType || 'Vegetarian',
            quantity: d.quantity || '',
            portions: String(d.portions || 1),
            preparedAt: toDateTimeLocal(d.preparedAt),
            storageNeeds: d.storageNeeds || 'Room Temperature (Covered)',
            allergens: Array.isArray(d.allergens) ? d.allergens : [],
            imageUrl: d.imageUrl || '',
            areaName: d.areaName || '',
            lat: d.location?.lat != null ? String(d.location.lat) : '',
            lng: d.location?.lng != null ? String(d.location.lng) : '',
            fullAddress: d.fullAddress || '',
            pickupStart: toDateTimeLocal(d.pickupStart),
            pickupDeadline: toDateTimeLocal(d.pickupDeadline),
            isUntouchedConfirmed: Boolean(d.isUntouchedConfirmed),
          });
          const existingUrls =
            Array.isArray(d.imageUrls) && d.imageUrls.length > 0
              ? d.imageUrls
              : d.imageUrl
                ? [d.imageUrl]
                : [];
          setPhotoItems(
            existingUrls.slice(0, MAX_PHOTO_COUNT).map((url, idx) => ({
              id: `existing-${idx}-${url}`,
              kind: 'existing',
              url,
              previewUrl: resolveMediaUrl(url),
              name: `Uploaded photo ${idx + 1}`,
            }))
          );
        }
      } catch (err) {
        if (active) {
          setApiError(
            err.response?.data?.message || 'Unable to load donation for editing.'
          );
        }
      } finally {
        if (active) setLoadingEdit(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [editId]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (apiError) setApiError('');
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
    if (!formData.quantity.trim()) next.quantity = 'Specify quantity (e.g. 25 boxes, 8 kg).';
    if (!formData.portions || Number(formData.portions) < 1) {
      next.portions = 'Enter estimated portions (minimum 1).';
    }
    if (!formData.preparedAt) {
      next.preparedAt = 'Select preparation date and time.';
    } else if (new Date(formData.preparedAt) > new Date()) {
      next.preparedAt = 'Preparation date and time cannot be in the future.';
    }
    if (formData.allergens.length === 0) {
      next.allergens = 'Select known allergens or choose "Not sure / May contain traces".';
    }
    if (!formData.isUntouchedConfirmed) {
      next.isUntouchedConfirmed =
        'Confirm that this food is untouched, unserved, and safely stored.';
    }
    return next;
  };

  const handlePhotoChange = (e) => {
    const incomingFiles = Array.from(e.target.files || []);
    e.target.value = '';
    if (incomingFiles.length === 0) return;

    const remainingSlots = MAX_PHOTO_COUNT - photoItems.length;
    if (remainingSlots <= 0 || incomingFiles.length > remainingSlots) {
      const msg = `You can upload up to ${MAX_PHOTO_COUNT} images per donation (${photoItems.length} of ${MAX_PHOTO_COUNT} selected).`;
      setErrors((prev) => ({ ...prev, foodPhoto: msg }));
      toast.error(msg);
      return;
    }

    const validItems = [];
    let firstError = '';

    for (const file of incomingFiles) {
      const hasValidMime = ALLOWED_PHOTO_TYPES.has(String(file.type || '').toLowerCase());
      const hasValidExt = ALLOWED_PHOTO_EXT.test(file.name || '');

      if (!hasValidMime && !hasValidExt) {
        if (!firstError) {
          firstError = `Unsupported file "${file.name}". Please select JPG, JPEG, PNG, or WEBP images.`;
        }
        continue;
      }

      if (file.size > MAX_PHOTO_SIZE_BYTES) {
        if (!firstError) {
          firstError = `"${file.name}" exceeds the 5 MB limit.`;
        }
        continue;
      }

      const objectUrl = URL.createObjectURL(file);
      blobUrlsRef.current.add(objectUrl);
      validItems.push({
        id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        kind: 'new',
        file,
        previewUrl: objectUrl,
        name: file.name,
        size: file.size,
      });
    }

    if (validItems.length > 0) {
      setPhotoItems((prev) => [...prev, ...validItems].slice(0, MAX_PHOTO_COUNT));
    }

    if (firstError) {
      setErrors((prev) => ({ ...prev, foodPhoto: firstError }));
      toast.error(firstError);
    } else {
      setErrors((prev) => {
        if (!prev.foodPhoto) return prev;
        const copy = { ...prev };
        delete copy.foodPhoto;
        return copy;
      });
    }
  };

  const handleRemovePhoto = (idToRemove) => {
    setPhotoItems((prev) => {
      const target = prev.find((item) => item.id === idToRemove);
      if (target?.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
        blobUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.id !== idToRemove);
    });
    setErrors((prev) => {
      if (!prev.foodPhoto) return prev;
      const copy = { ...prev };
      delete copy.foodPhoto;
      return copy;
    });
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

    const hasLat = String(formData.lat).trim() !== '';
    const hasLng = String(formData.lng).trim() !== '';
    if (hasLat !== hasLng) {
      next.location = 'Provide both latitude and longitude, or clear both.';
    } else if (hasLat && hasLng) {
      const latNum = Number(formData.lat);
      const lngNum = Number(formData.lng);
      if (
        !Number.isFinite(latNum) ||
        !Number.isFinite(lngNum) ||
        latNum < -90 ||
        latNum > 90 ||
        lngNum < -180 ||
        lngNum > 180
      ) {
        next.location = 'Coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).';
      }
    }
    return next;
  };

  const handleNext = () => {
    const stepErrors = step === 1 ? validateStep1() : validateStep2();
    const errorMessages = Object.values(stepErrors);
    if (errorMessages.length > 0) {
      setErrors(stepErrors);
      toast.error(errorMessages[0]);
      requestAnimationFrame(() => {
        const firstInvalid = document.querySelector(
          '.donate-card .form-input-error, .donate-card .form-error'
        );
        if (firstInvalid) {
          firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (typeof firstInvalid.focus === 'function' && firstInvalid.matches('input, select, textarea')) {
            firstInvalid.focus({ preventScroll: true });
          }
        }
      });
      return;
    }
    setErrors({});
    setStep((prev) => prev + 1);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setApiError('');

    const payload = new FormData();
    payload.append('foodName', formData.foodName.trim());
    payload.append('description', formData.description.trim());
    payload.append('category', formData.category);
    payload.append('dietaryType', formData.dietaryType);
    payload.append('quantity', formData.quantity.trim());
    payload.append('portions', String(Number(formData.portions)));
    payload.append('preparedAt', new Date(formData.preparedAt).toISOString());
    payload.append('storageNeeds', formData.storageNeeds);
    payload.append('allergens', JSON.stringify(formData.allergens));
    payload.append('areaName', formData.areaName.trim());
    payload.append('fullAddress', formData.fullAddress.trim());
    payload.append('pickupStart', new Date(formData.pickupStart).toISOString());
    payload.append('pickupDeadline', new Date(formData.pickupDeadline).toISOString());
    payload.append('isUntouchedConfirmed', String(formData.isUntouchedConfirmed));

    if (formData.lat !== '' && formData.lng !== '') {
      payload.append(
        'location',
        JSON.stringify({
          lat: Number(formData.lat),
          lng: Number(formData.lng),
        })
      );
    }

    const keptImageUrls = photoItems
      .filter((item) => item.kind === 'existing')
      .map((item) => item.url);
    payload.append('keptImageUrls', JSON.stringify(keptImageUrls));

    photoItems
      .filter((item) => item.kind === 'new')
      .forEach((item) => {
        payload.append('foodPhotos', item.file);
      });

    try {
      const requestConfig = { timeout: 60000 };
      const { data } = editId
        ? await api.patch(`/donations/${editId}`, payload, requestConfig)
        : await api.post('/donations', payload, requestConfig);
      toast.success(
        data.message ||
          (editId
            ? 'Donation updated successfully.'
            : 'Surplus food donation listed successfully (FREE).')
      );
      navigate('/donor/dashboard', { replace: true });
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        'Unable to save donation. Please review your details and try again.';
      setApiError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingEdit) {
    return (
      <section className="journey-page">
        <div className="container">
          <div className="donate-card" role="status">
            <p style={{ margin: 0 }}>Loading donation details...</p>
          </div>
        </div>
      </section>
    );
  }

  if (savedDonation) {
    return (
      <section className="journey-page">
        <div className="container">
          <div className="donate-card">
            <div className="alert alert-success" role="status">
              <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>
                  {editId ? 'Donation Updated' : 'Donation Listed (FREE)'}
                </strong>{' '}
                — <strong>{savedDonation.foodName}</strong> ({savedDonation.quantity})
                is saved.
              </div>
            </div>

            <h2>What Happens Next</h2>
            <ol style={{ paddingLeft: '1.25rem', color: 'var(--color-text-secondary)' }}>
              <li>
                Verified organisations see the approximate area ({savedDonation.areaName})
                and safe collection deadline.
              </li>
              <li>
                Your exact pickup address stays private until an organisation accepts
                the donation.
              </li>
              <li>
                You can edit or cancel eligible donations anytime from your Donor
                Dashboard.
              </li>
            </ol>

            <div className="form-actions-row">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => {
                  setFormData(INITIAL_FORM);
                  setStep(1);
                  setSavedDonation(null);
                }}
              >
                Create Another Listing
              </button>
              <Link to="/donor/dashboard" className="btn btn-primary">
                Go to Donor Dashboard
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
          <span className="section-tag">
            {editId ? 'Edit Donation' : 'Donate Surplus Food'}
          </span>
          <h1>
            {editId ? 'Update Your Surplus Listing' : 'List Untouched, Unserved Food'}
          </h1>
          <p>
            Every donation on AHARA is 100% free. Only untouched, unserved surplus
            food with clear preparation and storage details can be listed.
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
          {apiError && (
            <div className="alert alert-danger" role="alert">
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>{apiError}</span>
            </div>
          )}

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
                  placeholder="e.g. Vegetable Pulao and Dal (Untouched)"
                  value={formData.foodName}
                  onChange={handleChange}
                />
                {errors.foodName && <span className="form-error">{errors.foodName}</span>}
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
                <div className="photo-upload-header">
                  <label className="form-label" htmlFor="foodPhotos" style={{ marginBottom: 0 }}>
                    Food Photos (Optional, up to {MAX_PHOTO_COUNT})
                  </label>
                  <span className="photo-count-badge">
                    {photoItems.length} of {MAX_PHOTO_COUNT} images selected
                  </span>
                </div>
                <div className="photo-upload-box" style={{ marginTop: '0.45rem' }}>
                  <input
                    ref={fileInputRef}
                    id="foodPhotos"
                    name="foodPhotos"
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="photo-file-input-sr"
                    onChange={handlePhotoChange}
                  />

                  {photoItems.length > 0 && (
                    <div className="photo-preview-grid">
                      {photoItems.map((item, idx) => (
                        <div key={item.id} className="photo-preview-tile">
                          <img
                            src={item.previewUrl}
                            alt={`Food preview ${idx + 1}`}
                            className="photo-preview-tile-img"
                          />
                          <button
                            type="button"
                            className="photo-preview-remove"
                            aria-label={`Remove image ${idx + 1}`}
                            onClick={() => handleRemovePhoto(item.id)}
                          >
                            <X size={14} />
                          </button>
                          <span className="photo-preview-tile-caption" title={item.name}>
                            {item.kind === 'new'
                              ? `${item.name} (${(item.size / (1024 * 1024)).toFixed(1)} MB)`
                              : item.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {photoItems.length < MAX_PHOTO_COUNT && (
                    <label
                      htmlFor="foodPhotos"
                      className={`photo-upload-dropzone ${errors.foodPhoto ? 'has-error' : ''}`}
                    >
                      <ImagePlus size={24} className="photo-upload-icon" aria-hidden="true" />
                      <span className="photo-upload-title">
                        {photoItems.length === 0
                          ? 'Choose up to 5 photos from your device'
                          : `Add more photos (${MAX_PHOTO_COUNT - photoItems.length} remaining)`}
                      </span>
                      <span className="photo-upload-sub">
                        JPG, JPEG, PNG, or WEBP • max 5 MB per image
                      </span>
                    </label>
                  )}
                </div>
                {errors.foodPhoto && <span className="form-error">{errors.foodPhoto}</span>}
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
                    <option value="Fresh Produce">Fresh Produce</option>
                    <option value="Packaged Dry Food">Packaged Dry Food</option>
                    <option value="Baked Goods">Baked Goods</option>
                    <option value="Dairy & Beverages">Dairy &amp; Beverages</option>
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
                    <option value="Vegan">Vegan</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="quantity">
                    Quantity Summary
                  </label>
                  <input
                    id="quantity"
                    name="quantity"
                    type="text"
                    className={`form-input ${errors.quantity ? 'form-input-error' : ''}`}
                    placeholder="e.g. 25 meal boxes or 8 kg"
                    value={formData.quantity}
                    onChange={handleChange}
                  />
                  {errors.quantity && <span className="form-error">{errors.quantity}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="portions">
                    Estimated Portions
                  </label>
                  <input
                    id="portions"
                    name="portions"
                    type="number"
                    min={1}
                    className={`form-input ${errors.portions ? 'form-input-error' : ''}`}
                    value={formData.portions}
                    onChange={handleChange}
                  />
                  {errors.portions && <span className="form-error">{errors.portions}</span>}
                </div>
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
                    value={formData.preparedAt}
                    onChange={handleChange}
                  />
                  {errors.preparedAt && (
                    <span className="form-error">{errors.preparedAt}</span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="storageNeeds">
                    Storage &amp; Handling Details
                  </label>
                  <select
                    id="storageNeeds"
                    name="storageNeeds"
                    className="form-select"
                    value={formData.storageNeeds}
                    onChange={handleChange}
                  >
                    <option value="Room Temperature (Covered)">Room Temperature (Covered)</option>
                    <option value="Refrigerated (Below 5°C)">Refrigerated (Below 5°C)</option>
                    <option value="Hot / Insulated Container">Hot / Insulated Container</option>
                    <option value="Dry / Sealed Packaging">Dry / Sealed Packaging</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <span className="form-label">Known Allergens</span>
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
                {errors.allergens && <span className="form-error">{errors.allergens}</span>}
              </div>

              <div className="form-group">
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.6rem',
                    cursor: 'pointer',
                    fontSize: '0.92rem',
                  }}
                >
                  <input
                    type="checkbox"
                    name="isUntouchedConfirmed"
                    checked={formData.isUntouchedConfirmed}
                    onChange={handleChange}
                    style={{ marginTop: '0.25rem' }}
                  />
                  <span>
                    I confirm this surplus food is <strong>untouched, unserved, and FREE</strong>{' '}
                    (not plate leftovers, partially eaten, or spoiled).
                  </span>
                </label>
                {errors.isUntouchedConfirmed && (
                  <span className="form-error">{errors.isUntouchedConfirmed}</span>
                )}
              </div>

              <div className="form-actions-row">
                <span className="form-hint">Step 1 of 3</span>
                <button type="button" className="btn btn-primary" onClick={handleNext}>
                  Continue to Pickup <ArrowRight size={16} />
                </button>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="form-group">
                <label className="form-label" htmlFor="areaName">
                  Approximate Neighbourhood / Area (Shown on Public Listings)
                </label>
                <input
                  id="areaName"
                  name="areaName"
                  type="text"
                  className={`form-input ${errors.areaName ? 'form-input-error' : ''}`}
                  placeholder="e.g. Indiranagar, Bengaluru"
                  value={formData.areaName}
                  onChange={handleChange}
                />
                {errors.areaName && <span className="form-error">{errors.areaName}</span>}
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
                  placeholder="Building, street, landmark for collection"
                  value={formData.fullAddress}
                  onChange={handleChange}
                />
                <span className="form-hint">
                  Private addresses are omitted from public listings until an organisation
                  claims the donation.
                </span>
                {errors.fullAddress && <span className="form-error">{errors.fullAddress}</span>}
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="area-lat">
                    Approximate Latitude (Optional Map Pin)
                  </label>
                  <input
                    id="area-lat"
                    name="lat"
                    type="number"
                    step="any"
                    className="form-input"
                    placeholder="e.g. 12.9784"
                    value={formData.lat}
                    onChange={handleChange}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="area-lng">
                    Approximate Longitude (Optional Map Pin)
                  </label>
                  <input
                    id="area-lng"
                    name="lng"
                    type="number"
                    step="any"
                    className="form-input"
                    placeholder="e.g. 77.6408"
                    value={formData.lng}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <LocationPickerMap
                lat={formData.lat}
                lng={formData.lng}
                title="Pickup Pin on Map (Optional)"
                hint="Use your current GPS location or click/drag the marker on the map to adjust pickup coordinates."
                onChangeCoords={({ lat, lng }) =>
                  setFormData((prev) => ({ ...prev, lat, lng }))
                }
              />
              {errors.location && (
                <span className="form-error" style={{ display: 'block', marginBottom: '0.85rem' }}>
                  {errors.location}
                </span>
              )}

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
                    className={`form-input ${errors.pickupDeadline ? 'form-input-error' : ''}`}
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
              <div className="alert alert-warning">
                <Info size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>Free Donation &amp; Safety Notice:</strong> AHARA coordinates
                  free food redistribution and does not certify food safety. Recipient
                  organisations inspect every delivery.
                </div>
              </div>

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
                    {formData.foodName} ({formData.category} • {formData.dietaryType})
                  </dd>
                  <dt>Quantity</dt>
                  <dd>
                    {formData.quantity} ({formData.portions} portions)
                  </dd>
                  <dt>Storage</dt>
                  <dd>{formData.storageNeeds}</dd>
                  <dt>Allergens</dt>
                  <dd>{formData.allergens.join(', ')}</dd>
                  {photoItems.length > 0 && (
                    <>
                      <dt>Food Photos ({photoItems.length})</dt>
                      <dd>
                        <div className="review-photo-strip">
                          {photoItems.map((item, idx) => (
                            <img
                              key={item.id}
                              src={item.previewUrl}
                              alt={`Food listing preview ${idx + 1}`}
                              className="review-photo-thumb"
                            />
                          ))}
                        </div>
                      </dd>
                    </>
                  )}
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

              <div className="form-actions-row">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setStep(2)}
                >
                  <ArrowLeft size={16} /> Back
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting
                    ? 'Saving Donation...'
                    : editId
                      ? 'Save Changes'
                      : 'Confirm & Submit Donation'}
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
