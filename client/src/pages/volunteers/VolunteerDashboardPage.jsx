import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  ImagePlus,
  MapPin,
  Navigation,
  Package,
  Phone,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import LocationPickerMap from '../../components/common/LocationPickerMap';
import {
  DashboardEmptyState,
  DashboardSummaryGrid,
  DeliveryProgressTracker,
  DeliveryProofGallery,
  DonationMediaHeader,
} from '../../components/dashboard/DashboardWidgets';
import '../donations/DonationPages.css';

const MAX_PROOF_COUNT = 5;
const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PROOF_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const ALLOWED_PROOF_EXT = /\.(jpe?g|png|webp)$/i;

function DeliveryProofUploader({ item, onUploaded }) {
  const toast = useToast();
  const [selectedItems, setSelectedItems] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const blobUrlsRef = useRef(new Set());
  const inputRef = useRef(null);

  const existingCount = Array.isArray(item.delivery?.proofImages)
    ? item.delivery.proofImages.length
    : 0;
  const remainingSlots = Math.max(0, MAX_PROOF_COUNT - existingCount);

  useEffect(() => {
    const tracked = blobUrlsRef.current;
    return () => {
      tracked.forEach((url) => URL.revokeObjectURL(url));
      tracked.clear();
    };
  }, []);

  if (remainingSlots === 0) {
    return (
      <p style={{ margin: 0, fontSize: '0.82rem', color: '#2e7d32', fontWeight: 600 }}>
        Maximum of 5 delivery proof photos uploaded.
      </p>
    );
  }

  const handleSelectFiles = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    if (selectedItems.length + files.length > remainingSlots) {
      const msg = `You can upload up to ${remainingSlots} more proof photo(s) (max ${MAX_PROOF_COUNT} total).`;
      setUploadError(msg);
      toast.error(msg);
      return;
    }

    const nextValid = [];
    let firstError = '';

    for (const file of files) {
      const validMime = ALLOWED_PROOF_TYPES.has(String(file.type || '').toLowerCase());
      const validExt = ALLOWED_PROOF_EXT.test(file.name || '');
      if (!validMime && !validExt) {
        if (!firstError) {
          firstError = `Unsupported file "${file.name}". Use JPG, JPEG, PNG, or WEBP.`;
        }
        continue;
      }
      if (file.size > MAX_PROOF_SIZE_BYTES) {
        if (!firstError) {
          firstError = `"${file.name}" exceeds the 5 MB size limit.`;
        }
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      blobUrlsRef.current.add(previewUrl);
      nextValid.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl,
        name: file.name,
      });
    }

    if (nextValid.length > 0) {
      setSelectedItems((prev) => [...prev, ...nextValid].slice(0, remainingSlots));
      setUploadSuccess(false);
    }

    if (firstError) {
      setUploadError(firstError);
      toast.error(firstError);
    } else {
      setUploadError('');
    }
  };

  const handleRemove = (id) => {
    setSelectedItems((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        blobUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((x) => x.id !== id);
    });
    setUploadError('');
  };

  const handleUpload = async () => {
    if (selectedItems.length === 0 || uploading) return;
    setUploading(true);
    setUploadError('');

    const payload = new FormData();
    selectedItems.forEach((entry) => {
      payload.append('deliveryProofs', entry.file);
    });

    try {
      const { data } = await api.post(
        `/volunteers/deliveries/${item._id}/proof`,
        payload,
        { timeout: 60000 }
      );
      selectedItems.forEach((entry) => {
        URL.revokeObjectURL(entry.previewUrl);
        blobUrlsRef.current.delete(entry.previewUrl);
      });
      setSelectedItems([]);
      setUploadSuccess(true);
      toast.success(data.message || 'Delivery proof uploaded successfully.');
      if (data.delivery && onUploaded) {
        onUploaded(data.delivery);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Unable to upload delivery proof.';
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      style={{
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-md)',
        padding: '0.8rem',
        backgroundColor: 'var(--color-bg)',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.5rem',
          marginBottom: '0.55rem',
        }}
      >
        <strong style={{ fontSize: '0.85rem', color: 'var(--color-forest)' }}>
          Upload Delivery Proof (Optional • {existingCount + selectedItems.length} of{' '}
          {MAX_PROOF_COUNT})
        </strong>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          className="photo-file-input-sr"
          onChange={handleSelectFiles}
        />
        <button
          type="button"
          className="btn btn-outline btn-sm"
          disabled={uploading || selectedItems.length >= remainingSlots}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus size={14} />{' '}
          {existingCount > 0 ? 'Add More Proof Photos' : 'Select Proof Photos'}
        </button>
      </div>

      {uploadSuccess && (
        <p style={{ margin: '0 0 0.5rem', fontSize: '0.82rem', color: '#2e7d32', fontWeight: 600 }}>
          Delivery proof uploaded. Awaiting organisation receipt confirmation.
        </p>
      )}

      {uploadError && (
        <p className="form-error" style={{ margin: '0 0 0.5rem' }}>
          {uploadError}
        </p>
      )}

      {selectedItems.length > 0 && (
        <>
          <div className="photo-preview-grid" style={{ marginBottom: '0.65rem' }}>
            {selectedItems.map((entry, idx) => (
              <div key={entry.id} className="photo-preview-tile">
                <img
                  src={entry.previewUrl}
                  alt={`Delivery proof preview ${idx + 1}`}
                  className="photo-preview-tile-img"
                />
                <button
                  type="button"
                  className="photo-preview-remove"
                  aria-label={`Remove proof preview ${idx + 1}`}
                  onClick={() => handleRemove(entry.id)}
                >
                  <X size={14} />
                </button>
                <span className="photo-preview-tile-caption">{entry.name}</span>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={uploading}
            onClick={handleUpload}
          >
            {uploading ? 'Uploading Proof...' : `Upload ${selectedItems.length} Proof Photo(s)`}
          </button>
        </>
      )}
    </div>
  );
}

function formatDateTime(val) {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString();
}

function VolunteerDashboardPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [confirmModal, setConfirmModal] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [showLocationForm, setShowLocationForm] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationForm, setLocationForm] = useState({
    serviceArea: user?.volunteerDetails?.serviceArea || '',
    transportMode: user?.volunteerDetails?.transportMode || '',
    lat:
      user?.volunteerDetails?.location?.lat != null
        ? String(user.volunteerDetails.location.lat)
        : '',
    lng:
      user?.volunteerDetails?.location?.lng != null
        ? String(user.volunteerDetails.location.lng)
        : '',
  });

  const savedHasLocation =
    user?.volunteerDetails?.location?.lat != null &&
    user?.volunteerDetails?.location?.lng != null;

  const handleSaveVolunteerLocation = async (e) => {
    e.preventDefault();
    const hasLat = locationForm.lat.trim() !== '';
    const hasLng = locationForm.lng.trim() !== '';
    if (hasLat !== hasLng) {
      toast.error('Please provide both latitude and longitude, or clear both.');
      return;
    }
    if (hasLat && hasLng) {
      const latNum = Number(locationForm.lat);
      const lngNum = Number(locationForm.lng);
      if (
        !Number.isFinite(latNum) ||
        !Number.isFinite(lngNum) ||
        latNum < -90 ||
        latNum > 90 ||
        lngNum < -180 ||
        lngNum > 180
      ) {
        toast.error('Coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).');
        return;
      }
    }

    setSavingLocation(true);
    try {
      const payload = {
        serviceArea: locationForm.serviceArea.trim(),
        transportMode: locationForm.transportMode.trim(),
        location:
          hasLat && hasLng
            ? { lat: Number(locationForm.lat), lng: Number(locationForm.lng) }
            : { lat: null, lng: null },
      };
      const { data } = await api.patch('/volunteers/profile', payload);
      await refreshUser();
      toast.success(data.message || 'Volunteer location updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update volunteer location.');
    } finally {
      setSavingLocation(false);
    }
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tasksRes, delivRes] = await Promise.all([
        api.get('/volunteers/tasks'),
        api.get('/volunteers/deliveries'),
      ]);
      setTasks(tasksRes.data.tasks || []);
      setDeliveries(delivRes.data.deliveries || []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load volunteer delivery data.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [tasksRes, delivRes] = await Promise.all([
          api.get('/volunteers/tasks'),
          api.get('/volunteers/deliveries'),
        ]);
        if (active) {
          setTasks(tasksRes.data.tasks || []);
          setDeliveries(delivRes.data.deliveries || []);
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message || 'Unable to load volunteer delivery data.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleConfirmAction = async () => {
    if (!confirmModal) return;
    const { id, action } = confirmModal;
    setBusyId(id);

    try {
      let res;
      if (action === 'accept') {
        res = await api.post(`/volunteers/tasks/${id}/accept`);
        setTasks((prev) => prev.filter((t) => t._id !== id));
        if (res.data.delivery) {
          setDeliveries((prev) => [
            res.data.delivery,
            ...prev.filter((d) => d._id !== id),
          ]);
        }
      } else if (action === 'pickup') {
        res = await api.post(`/volunteers/deliveries/${id}/pickup`);
        if (res.data.delivery) {
          setDeliveries((prev) =>
            prev.map((d) => (d._id === id ? res.data.delivery : d))
          );
        }
      } else if (action === 'deliver') {
        res = await api.post(`/volunteers/deliveries/${id}/deliver`);
        if (res.data.delivery) {
          setDeliveries((prev) =>
            prev.map((d) => (d._id === id ? res.data.delivery : d))
          );
        }
      } else if (action === 'cancel') {
        res = await api.post(`/volunteers/deliveries/${id}/cancel`, {
          reason: cancelReason.trim(),
        });
        setDeliveries((prev) => prev.filter((d) => d._id !== id));
        if (res.data.reopened) {
          await loadData();
        }
      }

      toast.success(res?.data?.message || 'Delivery status updated.');
      setConfirmModal(null);
      setCancelReason('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update delivery.');
    } finally {
      setBusyId('');
    }
  };

  const assignedList = deliveries.filter(
    (d) => d.status === 'Accepted' && d.delivery?.status === 'Assigned'
  );
  const pickedUpList = deliveries.filter(
    (d) => d.status === 'Accepted' && d.delivery?.status === 'PickedUp'
  );
  const deliveredList = deliveries.filter(
    (d) => d.status === 'Accepted' && d.delivery?.status === 'Delivered'
  );
  const completedList = deliveries.filter((d) =>
    ['Collected', 'Distributed', 'Reviewed', 'Completed'].includes(d.status)
  );

  const summaryItems = [
    { label: 'Available Tasks', value: tasks.length, icon: Navigation },
    { label: 'Assigned', value: assignedList.length, icon: Truck },
    { label: 'Picked Up', value: pickedUpList.length, icon: Package },
    {
      label: 'Delivered / Completed',
      value: deliveredList.length + completedList.length,
      icon: CheckCircle2,
    },
  ];

  const renderDeliveryCard = (item, stage) => {
    const orgName =
      item.claimedBy?.organisationDetails?.organisationName ||
      item.claimedBy?.name ||
      'Verified Organisation';

    return (
      <article key={item._id} className="dash-card">
        <DonationMediaHeader
          item={item}
          badgeText={
            item.status === 'Accepted'
              ? item.delivery?.status || 'Assigned'
              : item.status
          }
        />

        <div className="dash-card-body">
          <div className="dash-card-title-row">
            <h3>{item.foodName}</h3>
          </div>

          {item.description && (
            <p style={{ fontSize: '0.9rem', margin: 0 }}>{item.description}</p>
          )}

          <div className="dash-route-strip">
            <span>{item.areaName}</span>
            <ArrowRight size={14} />
            <span>{orgName}</span>
          </div>

          <div className="donation-meta-list">
            <div>
              <Package size={15} />
              <span>
                {item.quantity} ({item.portions} portions)
              </span>
            </div>
            <div>
              <MapPin size={15} />
              <span>
                Pickup: {item.areaName} — {item.fullAddress}
              </span>
            </div>
            {item.donor?.phone && (
              <div>
                <Phone size={15} />
                <span>
                  Donor: {item.donor.name} ({item.donor.phone})
                </span>
              </div>
            )}
            <div>
              <Building2 size={15} />
              <span>
                Destination: {orgName}
                {item.claimedBy?.address ? ` — ${item.claimedBy.address}` : ''}
              </span>
            </div>
            {item.claimedBy?.phone && (
              <div>
                <Phone size={15} />
                <span>Org Contact: {item.claimedBy.phone}</span>
              </div>
            )}
            <div>
              <Clock size={15} />
              <span>Deadline: {formatDateTime(item.pickupDeadline)}</span>
            </div>
          </div>

          <DeliveryProgressTracker item={item} />

          <DeliveryProofGallery
            images={item.delivery?.proofImages}
            uploadedAt={item.delivery?.proofUploadedAt}
          />

          {stage === 'delivered' && (
            <DeliveryProofUploader
              item={item}
              onUploaded={(updated) =>
                setDeliveries((prev) =>
                  prev.map((d) => (d._id === updated._id ? updated : d))
                )
              }
            />
          )}

          {stage === 'assigned' && (
            <div className="donation-card-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busyId === item._id}
                onClick={() =>
                  setConfirmModal({
                    id: item._id,
                    action: 'pickup',
                    foodName: item.foodName,
                  })
                }
              >
                Mark as Picked Up
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busyId === item._id}
                onClick={() =>
                  setConfirmModal({
                    id: item._id,
                    action: 'cancel',
                    foodName: item.foodName,
                  })
                }
              >
                <XCircle size={14} /> Cancel Assignment
              </button>
            </div>
          )}

          {stage === 'pickedUp' && (
            <div className="donation-card-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busyId === item._id}
                onClick={() =>
                  setConfirmModal({
                    id: item._id,
                    action: 'deliver',
                    foodName: item.foodName,
                  })
                }
              >
                Mark as Delivered
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <section className="dash-page">
      <div className="container">
        <div className="dash-hero-bar">
          <div>
            <span className="section-tag">Volunteer Dashboard</span>
            <h1>Welcome, {user?.name || 'Volunteer'}</h1>
            <p>
              Accept available delivery tasks within the 30-minute response
              window, confirm pickups, and deliver meals safely to verified
              organisations.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadData}
          >
            Refresh Tasks
          </button>
        </div>

        <DashboardSummaryGrid items={summaryItems} />

        {/* Volunteer Base Location & Service Area (Private to Volunteer) */}
        <form
          className="donate-card"
          onSubmit={handleSaveVolunteerLocation}
          style={{ maxWidth: '100%', marginBottom: '1.75rem' }}
        >
          <div className="review-block-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.25rem' }}>
                My Service Area &amp; Location
              </h2>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>
                Set your preferred area and optional base coordinates. Your coordinates remain
                private and are never shared with donors or organisations.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowLocationForm((prev) => !prev)}
            >
              {showLocationForm ? 'Hide Location Settings' : 'Update Location'}
            </button>
          </div>

          {showLocationForm && (
            <div style={{ marginTop: '1.25rem' }}>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="vol-serviceArea">
                    Service Area / Neighbourhood
                  </label>
                  <input
                    id="vol-serviceArea"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Indiranagar & Koramangala"
                    value={locationForm.serviceArea}
                    onChange={(e) =>
                      setLocationForm((prev) => ({ ...prev, serviceArea: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="vol-transportMode">
                    Transport Mode
                  </label>
                  <input
                    id="vol-transportMode"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Two-wheeler, Car, Bicycle"
                    value={locationForm.transportMode}
                    onChange={(e) =>
                      setLocationForm((prev) => ({ ...prev, transportMode: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="vol-lat">
                    Base Latitude (Optional)
                  </label>
                  <input
                    id="vol-lat"
                    type="number"
                    step="any"
                    className="form-input"
                    placeholder="e.g. 12.9716"
                    value={locationForm.lat}
                    onChange={(e) =>
                      setLocationForm((prev) => ({ ...prev, lat: e.target.value }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="vol-lng">
                    Base Longitude (Optional)
                  </label>
                  <input
                    id="vol-lng"
                    type="number"
                    step="any"
                    className="form-input"
                    placeholder="e.g. 77.5946"
                    value={locationForm.lng}
                    onChange={(e) =>
                      setLocationForm((prev) => ({ ...prev, lng: e.target.value }))
                    }
                  />
                </div>
              </div>

              <LocationPickerMap
                lat={locationForm.lat}
                lng={locationForm.lng}
                confirmBeforeOverwrite
                hasSavedLocation={savedHasLocation}
                title="Volunteer Base Map Location (Private)"
                hint="Use your current GPS location or click/drag the marker on the map. Existing saved coordinates require confirmation before replacement."
                onChangeCoords={({ lat, lng }) =>
                  setLocationForm((prev) => ({ ...prev, lat, lng }))
                }
              />

              <div className="form-actions-row">
                <span className="form-hint">
                  Save to confirm your updated service area and coordinates.
                </span>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingLocation}
                >
                  {savingLocation ? 'Saving Location...' : 'Save Volunteer Location'}
                </button>
              </div>
            </div>
          )}
        </form>

        {loading && (
          <div className="donate-card" role="status">
            <p style={{ margin: 0 }}>Loading volunteer deliveries...</p>
          </div>
        )}

        {!loading && error && (
          <div className="alert alert-danger" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <p style={{ margin: '0 0 0.5rem' }}>{error}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={loadData}
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {!loading && !error && (
          <>
            {/* 1. Available Delivery Tasks */}
            <div className="dash-section">
              <div className="dash-section-head">
                <h2>Available Delivery Tasks</h2>
                <span className="dash-count-chip">{tasks.length} available</span>
              </div>
              {tasks.length === 0 ? (
                <DashboardEmptyState
                  icon={Truck}
                  title="No delivery tasks awaiting pickup right now"
                  description="New tasks appear here as soon as a verified organisation accepts a surplus donation."
                  actionLabel="Refresh Available Tasks"
                  onAction={loadData}
                />
              ) : (
                <div className="donation-cards-grid">
                  {tasks.map((task) => (
                    <article key={task._id} className="dash-card">
                      <DonationMediaHeader
                        item={task}
                        badgeText="Awaiting Volunteer"
                      />
                      <div className="dash-card-body">
                        <div className="dash-card-title-row">
                          <h3>{task.foodName}</h3>
                        </div>
                        {task.description && (
                          <p style={{ fontSize: '0.9rem', margin: 0 }}>
                            {task.description}
                          </p>
                        )}
                        <div className="dash-route-strip">
                          <span>{task.areaName}</span>
                          <ArrowRight size={14} />
                          <span>{task.organisation?.name}</span>
                        </div>
                        <div className="donation-meta-list">
                          <div>
                            <Package size={15} />
                            <span>
                              {task.quantity} ({task.portions} portions)
                            </span>
                          </div>
                          <div>
                            <MapPin size={15} />
                            <span>
                              Pickup Area: {task.areaName} (exact address unlocked
                              after accepting)
                            </span>
                          </div>
                          <div>
                            <Building2 size={15} />
                            <span>
                              Destination: {task.organisation?.name}
                              {task.organisation?.area
                                ? ` (${task.organisation.area})`
                                : ''}
                            </span>
                          </div>
                          <div>
                            <Clock size={15} />
                            <span>
                              Safe Deadline: {formatDateTime(task.pickupDeadline)}
                            </span>
                          </div>
                        </div>
                        <div className="donation-card-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === task._id}
                            onClick={() =>
                              setConfirmModal({
                                id: task._id,
                                action: 'accept',
                                foodName: task.foodName,
                              })
                            }
                          >
                            Accept Assignment
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>

            {/* 2. My Assigned Deliveries */}
            <div className="dash-section">
              <div className="dash-section-head">
                <h2>My Assigned Deliveries</h2>
                <span className="dash-count-chip">{assignedList.length}</span>
              </div>
              {assignedList.length === 0 ? (
                <DashboardEmptyState
                  icon={Navigation}
                  title="No assigned deliveries waiting for pickup"
                  description="Accept an available task above to unlock donor pickup details and begin delivery."
                />
              ) : (
                <div className="donation-cards-grid">
                  {assignedList.map((item) => renderDeliveryCard(item, 'assigned'))}
                </div>
              )}
            </div>

            {/* 3. Picked Up Deliveries */}
            <div className="dash-section">
              <div className="dash-section-head">
                <h2>Picked Up (In Transit)</h2>
                <span className="dash-count-chip">{pickedUpList.length}</span>
              </div>
              {pickedUpList.length === 0 ? (
                <DashboardEmptyState
                  icon={Package}
                  title="No deliveries currently in transit"
                  description="Once you pick up food from a donor, mark it as Picked Up to track delivery here."
                />
              ) : (
                <div className="donation-cards-grid">
                  {pickedUpList.map((item) => renderDeliveryCard(item, 'pickedUp'))}
                </div>
              )}
            </div>

            {/* 4. Delivered Deliveries */}
            <div className="dash-section">
              <div className="dash-section-head">
                <h2>Delivered (Awaiting Organisation Receipt)</h2>
                <span className="dash-count-chip">{deliveredList.length}</span>
              </div>
              {deliveredList.length === 0 ? (
                <DashboardEmptyState
                  icon={Clock}
                  title="No deliveries awaiting receipt confirmation"
                  description="Deliveries stay here until the accepting organisation confirms physical arrival."
                />
              ) : (
                <div className="donation-cards-grid">
                  {deliveredList.map((item) => renderDeliveryCard(item, 'delivered'))}
                </div>
              )}
            </div>

            {/* 5. Completed Deliveries */}
            <div className="dash-section">
              <div className="dash-section-head">
                <h2>Completed Deliveries</h2>
                <span className="dash-count-chip">{completedList.length}</span>
              </div>
              {completedList.length === 0 ? (
                <DashboardEmptyState
                  icon={CheckCircle2}
                  title="No completed deliveries yet"
                  description="Completed deliveries appear here after the organisation confirms receipt and distributes the meals."
                />
              ) : (
                <div className="donation-cards-grid">
                  {completedList.map((item) => renderDeliveryCard(item, 'completed'))}
                </div>
              )}
            </div>

            {/* 6. Delivery History */}
            <div className="dash-section">
              <div className="dash-section-head">
                <h2>Delivery History</h2>
                <span className="dash-count-chip">{deliveries.length} total</span>
              </div>
              {deliveries.length === 0 ? (
                <DashboardEmptyState
                  icon={Truck}
                  title="Your delivery history is empty"
                  description="Every delivery you accept will be recorded here with pickup and delivery timestamps."
                />
              ) : (
                <div className="donate-card" style={{ maxWidth: '100%' }}>
                  {deliveries.map((item) => (
                    <div
                      key={`hist-${item._id}`}
                      style={{
                        padding: '0.85rem 0',
                        borderBottom: '1px solid var(--color-border)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                      }}
                    >
                      <div>
                        <strong>{item.foodName}</strong> ({item.portions} portions)
                        <div
                          style={{
                            fontSize: '0.85rem',
                            color: 'var(--color-text-secondary)',
                          }}
                        >
                          {item.areaName} →{' '}
                          {item.claimedBy?.organisationDetails?.organisationName ||
                            item.claimedBy?.name}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span className="status-badge status-available">
                          {item.status === 'Accepted'
                            ? item.delivery?.status
                            : item.status}
                        </span>
                        <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                          {formatDateTime(
                            item.delivery?.deliveredAt ||
                              item.delivery?.pickedUpAt ||
                              item.delivery?.assignedAt
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vol-modal-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 140,
            backgroundColor: 'rgba(14, 24, 20, 0.58)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
        >
          <div className="donate-card" style={{ maxWidth: '460px', width: '100%' }}>
            <h3 id="vol-modal-title" style={{ marginBottom: '0.6rem' }}>
              {confirmModal.action === 'accept' && 'Confirm Delivery Assignment'}
              {confirmModal.action === 'pickup' && 'Confirm Food Pickup'}
              {confirmModal.action === 'deliver' && 'Confirm Delivery to Organisation'}
              {confirmModal.action === 'cancel' && 'Cancel Delivery Assignment'}
            </h3>
            <p style={{ marginBottom: '1rem' }}>
              {confirmModal.action === 'accept' &&
                `Accept responsibility for picking up and delivering "${confirmModal.foodName}"?`}
              {confirmModal.action === 'pickup' &&
                `Confirm you have physically collected "${confirmModal.foodName}" from the donor?`}
              {confirmModal.action === 'deliver' &&
                `Confirm you have delivered "${confirmModal.foodName}" to the accepting organisation?`}
              {confirmModal.action === 'cancel' &&
                `Cancel your assignment for "${confirmModal.foodName}"? If the collection deadline has not passed, it will reopen for other volunteers.`}
            </p>

            {confirmModal.action === 'cancel' && (
              <div className="form-group">
                <label className="form-label" htmlFor="vol-cancel-reason">
                  Reason (Optional)
                </label>
                <input
                  id="vol-cancel-reason"
                  type="text"
                  className="form-input"
                  placeholder="Brief reason for cancellation"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
              </div>
            )}

            <div className="form-actions-row" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={busyId === confirmModal.id}
                onClick={() => {
                  setConfirmModal(null);
                  setCancelReason('');
                }}
              >
                Back
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busyId === confirmModal.id}
                onClick={handleConfirmAction}
              >
                {busyId === confirmModal.id ? 'Updating...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default VolunteerDashboardPage;
