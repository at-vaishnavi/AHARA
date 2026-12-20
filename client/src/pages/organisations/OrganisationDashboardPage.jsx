import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MapPin,
  Package,
  ShieldAlert,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  DIETARY_PREFERENCES,
  ORGANISATION_TYPES,
} from '../../utils/constants';
import LocationPickerMap from '../../components/common/LocationPickerMap';
import DiscoveryMap from '../../components/donations/DiscoveryMap';
import {
  DashboardEmptyState,
  DashboardSummaryGrid,
  DeliveryProgressTracker,
  DeliveryProofGallery,
  DonationMediaHeader,
} from '../../components/dashboard/DashboardWidgets';
import '../donations/DonationPages.css';

function formatDateTime(val) {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString();
}

function OrganisationDashboardPage() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [profileForm, setProfileForm] = useState({
    name: '',
    phone: '',
    address: '',
    organisationName: '',
    organisationType: ORGANISATION_TYPES[0],
    description: '',
    registrationNumber: '',
    capacityPortions: '',
    dietaryPreference: DIETARY_PREFERENCES[0],
    foodRequirements: '',
    lat: '',
    lng: '',
  });

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [myDonations, setMyDonations] = useState([]);
  const [availableDonations, setAvailableDonations] = useState([]);
  const [orgLocations, setOrgLocations] = useState([]);
  const [loadingFeeds, setLoadingFeeds] = useState(false);
  const [feedError, setFeedError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [confirmModal, setConfirmModal] = useState(null);
  const [activeReviewId, setActiveReviewId] = useState('');
  const [reviewDrafts, setReviewDrafts] = useState({});

  const isVerified = user?.status === 'active';

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get('/organisations/profile');
        const org = data.organisation;
        if (active && org) {
          setProfileForm({
            name: org.name || '',
            phone: org.phone || '',
            address: org.address || '',
            organisationName: org.organisationDetails?.organisationName || '',
            organisationType:
              org.organisationDetails?.organisationType || ORGANISATION_TYPES[0],
            description: org.organisationDetails?.description || '',
            registrationNumber: org.organisationDetails?.registrationNumber || '',
            capacityPortions: org.organisationDetails?.capacityPortions
              ? String(org.organisationDetails.capacityPortions)
              : '',
            dietaryPreference:
              org.organisationDetails?.dietaryPreference || DIETARY_PREFERENCES[0],
            foodRequirements: org.organisationDetails?.foodRequirements || '',
            lat:
              org.organisationDetails?.location?.lat != null
                ? String(org.organisationDetails.location.lat)
                : '',
            lng:
              org.organisationDetails?.location?.lng != null
                ? String(org.organisationDetails.location.lng)
                : '',
          });
        }
      } catch (err) {
        if (active) {
          toast.error(
            err.response?.data?.message || 'Unable to load organisation profile.'
          );
        }
      } finally {
        if (active) setLoadingProfile(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [toast]);

  useEffect(() => {
    if (!isVerified) return undefined;
    let active = true;

    (async () => {
      setLoadingFeeds(true);
      setFeedError('');
      try {
        const [mineRes, availRes, locsRes] = await Promise.all([
          api.get('/organisations/donations'),
          api.get('/donations', { params: { limit: 12 } }),
          api.get('/organisations/locations'),
        ]);
        if (active) {
          setMyDonations(mineRes.data.donations || []);
          setAvailableDonations(availRes.data.donations || []);
          setOrgLocations(locsRes.data.organisations || []);
        }
      } catch (err) {
        if (active) {
          setFeedError(
            err.response?.data?.message || 'Unable to load organisation donations.'
          );
        }
      } finally {
        if (active) setLoadingFeeds(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isVerified]);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    const hasLat = profileForm.lat.trim() !== '';
    const hasLng = profileForm.lng.trim() !== '';
    if (hasLat !== hasLng) {
      toast.error('Please provide both latitude and longitude, or clear both.');
      return;
    }
    if (hasLat && hasLng) {
      const latNum = Number(profileForm.lat);
      const lngNum = Number(profileForm.lng);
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

    setSavingProfile(true);

    try {
      const payload = {
        name: profileForm.name.trim(),
        phone: profileForm.phone.trim(),
        address: profileForm.address.trim(),
        organisationName: profileForm.organisationName.trim(),
        organisationType: profileForm.organisationType,
        description: profileForm.description.trim(),
        registrationNumber: profileForm.registrationNumber.trim(),
        capacityPortions: profileForm.capacityPortions
          ? Number(profileForm.capacityPortions)
          : undefined,
        dietaryPreference: profileForm.dietaryPreference,
        foodRequirements: profileForm.foodRequirements.trim(),
      };

      if (profileForm.lat.trim() !== '' && profileForm.lng.trim() !== '') {
        payload.location = {
          lat: Number(profileForm.lat),
          lng: Number(profileForm.lng),
        };
      }

      const { data } = await api.patch('/organisations/profile', payload);
      await refreshUser();
      toast.success(data.message || 'Organisation profile updated successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleDonationAction = async (id, action, foodName) => {
    setBusyId(id);
    try {
      const { data } = await api.post(`/donations/${id}/${action}`);
      if (action === 'accept' || action === 'request') {
        setAvailableDonations((prev) => prev.filter((d) => d._id !== id));
        if (data.donation) {
          setMyDonations((prev) => [
            data.donation,
            ...prev.filter((d) => d._id !== id),
          ]);
        }
      } else if (
        action === 'collect' ||
        action === 'confirm-received' ||
        action === 'distribute'
      ) {
        if (data.donation) {
          setMyDonations((prev) =>
            prev.map((d) => (d._id === id ? data.donation : d))
          );
        }
      } else if (action === 'reject') {
        setAvailableDonations((prev) => prev.filter((d) => d._id !== id));
        setMyDonations((prev) => prev.filter((d) => d._id !== id));
      }

      toast.success(data.message || `${action} succeeded for "${foodName}".`);
    } catch (err) {
      toast.error(err.response?.data?.message || `Unable to ${action} donation.`);
    } finally {
      setBusyId('');
      setConfirmModal(null);
    }
  };

  const handleReviewSubmit = async (e, donationId) => {
    e.preventDefault();
    const draft = reviewDrafts[donationId] || { rating: 5, feedback: '' };
    const rating = Number(draft.rating);
    const feedback = String(draft.feedback || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      toast.error('Please select a star rating from 1 to 5.');
      return;
    }
    if (feedback.length < 3) {
      toast.error('Please write at least 3 characters of feedback.');
      return;
    }

    setBusyId(donationId);
    try {
      const { data } = await api.post(`/donations/${donationId}/review`, {
        rating,
        feedback,
      });
      if (data.donation) {
        setMyDonations((prev) =>
          prev.map((d) => (d._id === donationId ? data.donation : d))
        );
      }
      setActiveReviewId('');
      toast.success(data.message || 'Review submitted successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to submit review.');
    } finally {
      setBusyId('');
    }
  };

  const acceptedList = myDonations.filter((d) =>
    ['Requested', 'Accepted'].includes(d.status)
  );
  const collectedList = myDonations.filter((d) => d.status === 'Collected');
  const distributedList = myDonations.filter((d) => d.status === 'Distributed');
  const reviewedList = myDonations.filter((d) =>
    ['Reviewed', 'Completed'].includes(d.status)
  );
  const awaitingReceiptCount = acceptedList.filter((d) =>
    ['Delivered', 'SelfDelivery'].includes(d.delivery?.status)
  ).length;

  const summaryItems = [
    {
      label: 'Available Donations',
      value: availableDonations.length,
      icon: Package,
    },
    {
      label: 'Accepted',
      value: acceptedList.length + collectedList.length,
      icon: HeartHandshake,
    },
    {
      label: 'Awaiting Receipt',
      value: awaitingReceiptCount,
      icon: Truck,
    },
    {
      label: 'Distributed',
      value: distributedList.length + reviewedList.length,
      icon: CheckCircle2,
    },
  ];

  return (
    <section className="dash-page">
      <div className="container">
        <div className="dash-hero-bar">
          <div>
            <span className="section-tag">Organisation Dashboard</span>
            <h1>
              {profileForm.organisationName || user?.name || 'Organisation Portal'}
            </h1>
            <p>
              Manage your organisation profile, coordinate volunteer deliveries,
              confirm received food, and share community feedback.
            </p>
          </div>
          {isVerified && (
            <Link to="/donations" className="btn btn-primary">
              Browse Available Food
            </Link>
          )}
        </div>

        {isVerified && <DashboardSummaryGrid items={summaryItems} />}

        {user?.status === 'pending_verification' && (
          <div className="alert alert-warning" role="status">
            <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Pending Admin Verification:</strong> Your organisation
              profile can be updated below, but requesting or accepting donations
              remains locked until an administrator verifies your account.
            </div>
          </div>
        )}

        {isVerified && (
          <div className="alert alert-success" role="status">
            <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Verified Organisation:</strong> Your account is active and
              can request, accept, or decline available surplus donations.
            </div>
          </div>
        )}

        {/* Profile Management Form */}
        <form
          className="donate-card"
          style={{ maxWidth: '100%', marginBottom: '2.5rem' }}
          onSubmit={handleProfileSubmit}
        >
          <h2 style={{ marginBottom: '1rem' }}>Organisation Profile &amp; Capacity</h2>

          {loadingProfile && <p>Loading profile...</p>}

          {!loadingProfile && (
            <>
              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="org-name">
                    Organisation Name
                  </label>
                  <input
                    id="org-name"
                    name="organisationName"
                    type="text"
                    className="form-input"
                    value={profileForm.organisationName}
                    onChange={handleProfileChange}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="org-type">
                    Organisation Type
                  </label>
                  <select
                    id="org-type"
                    name="organisationType"
                    className="form-select"
                    value={profileForm.organisationType}
                    onChange={handleProfileChange}
                  >
                    {ORGANISATION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="org-desc">
                  Organisation Description
                </label>
                <textarea
                  id="org-desc"
                  name="description"
                  rows={2}
                  className="form-textarea"
                  placeholder="Who you serve and collection notes"
                  value={profileForm.description}
                  onChange={handleProfileChange}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="org-contact">
                    Contact Person
                  </label>
                  <input
                    id="org-contact"
                    name="name"
                    type="text"
                    className="form-input"
                    value={profileForm.name}
                    onChange={handleProfileChange}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="org-phone">
                    Phone Number
                  </label>
                  <input
                    id="org-phone"
                    name="phone"
                    type="text"
                    className="form-input"
                    value={profileForm.phone}
                    onChange={handleProfileChange}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="org-address">
                  Organisation Address
                </label>
                <input
                  id="org-address"
                  name="address"
                  type="text"
                  className="form-input"
                  value={profileForm.address}
                  onChange={handleProfileChange}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="org-cap">
                    Daily Meal Capacity (Portions)
                  </label>
                  <input
                    id="org-cap"
                    name="capacityPortions"
                    type="number"
                    min={1}
                    className="form-input"
                    value={profileForm.capacityPortions}
                    onChange={handleProfileChange}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="org-diet">
                    Dietary Preference
                  </label>
                  <select
                    id="org-diet"
                    name="dietaryPreference"
                    className="form-select"
                    value={profileForm.dietaryPreference}
                    onChange={handleProfileChange}
                  >
                    {DIETARY_PREFERENCES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="org-req">
                  Food Requirements
                </label>
                <input
                  id="org-req"
                  name="foodRequirements"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Cooked vegetarian meals for 60 residents"
                  value={profileForm.foodRequirements}
                  onChange={handleProfileChange}
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="org-lat">
                    Latitude (Optional for Map)
                  </label>
                  <input
                    id="org-lat"
                    name="lat"
                    type="number"
                    step="any"
                    className="form-input"
                    placeholder="e.g. 12.9716"
                    value={profileForm.lat}
                    onChange={handleProfileChange}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="org-lng">
                    Longitude (Optional for Map)
                  </label>
                  <input
                    id="org-lng"
                    name="lng"
                    type="number"
                    step="any"
                    className="form-input"
                    placeholder="e.g. 77.5946"
                    value={profileForm.lng}
                    onChange={handleProfileChange}
                  />
                </div>
              </div>

              <LocationPickerMap
                lat={profileForm.lat}
                lng={profileForm.lng}
                title="Organisation Map Location (Optional)"
                hint="Use your current GPS location or click/drag the marker on the map to set your organisation's location."
                onChangeCoords={({ lat, lng }) =>
                  setProfileForm((prev) => ({ ...prev, lat, lng }))
                }
              />

              <div className="form-actions-row">
                <span className="form-hint">
                  Confirm coordinates on the map and save to update your profile.
                </span>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingProfile}
                >
                  {savingProfile ? 'Saving Profile...' : 'Save Organisation Profile'}
                </button>
              </div>
            </>
          )}
        </form>

        {/* Verified Organisation Donations & Map */}
        {isVerified && (
          <>
            {feedError && (
              <div className="alert alert-danger" role="alert">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{feedError}</span>
              </div>
            )}

            {[
              {
                key: 'accepted',
                title: 'Accepted Donations',
                emptyTitle: 'No accepted donations awaiting receipt',
                emptyDesc: 'Accept an available surplus donation below or from the discovery page.',
                icon: HeartHandshake,
                items: acceptedList,
              },
              {
                key: 'collected',
                title: 'Collected Donations',
                emptyTitle: 'No collected donations awaiting distribution',
                emptyDesc: 'Once you confirm receipt, donations move here ready for distribution.',
                icon: Package,
                items: collectedList,
              },
              {
                key: 'distributed',
                title: 'Distributed Donations',
                emptyTitle: 'No distributed donations awaiting review',
                emptyDesc: 'After distributing meals to people in need, submit a 1–5 star review for the donor.',
                icon: CheckCircle2,
                items: distributedList,
              },
              {
                key: 'reviewed',
                title: 'Reviewed Donations',
                emptyTitle: 'No reviewed donations yet',
                emptyDesc: 'Completed distributions with submitted reviews are archived here.',
                icon: Star,
                items: reviewedList,
              },
            ].map((section) => (
              <div key={section.key} className="dash-section">
                <div className="dash-section-head">
                  <h2>{section.title}</h2>
                  <span className="dash-count-chip">{section.items.length}</span>
                </div>
                {loadingFeeds ? (
                  <p>Loading donations...</p>
                ) : section.items.length === 0 ? (
                  <DashboardEmptyState
                    icon={section.icon}
                    title={section.emptyTitle}
                    description={section.emptyDesc}
                  />
                ) : (
                  <div className="donation-cards-grid">
                    {section.items.map((item) => {
                      const draft = reviewDrafts[item._id] || {
                        rating: 5,
                        feedback: '',
                      };

                      return (
                        <article key={item._id} className="dash-card">
                          <DonationMediaHeader item={item} />
                          <div className="dash-card-body">
                            <div className="dash-card-title-row">
                              <h3>{item.foodName}</h3>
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
                                  {item.fullAddress
                                    ? `${item.areaName} — ${item.fullAddress}`
                                    : item.areaName}
                                </span>
                              </div>
                              <div>
                                <Clock size={15} />
                                <span>
                                  Deadline: {formatDateTime(item.pickupDeadline)}
                                </span>
                              </div>
                              {item.delivery?.status && (
                                <div>
                                  <Truck size={15} />
                                  <span>
                                    Delivery: {item.delivery.status}
                                    {item.delivery.volunteer?.name
                                      ? ` (${item.delivery.volunteer.name}${
                                          item.delivery.volunteer.phone
                                            ? ` • ${item.delivery.volunteer.phone}`
                                            : ''
                                        })`
                                      : ''}
                                  </span>
                                </div>
                              )}
                            </div>

                            <DeliveryProgressTracker item={item} />

                            <DeliveryProofGallery
                              images={item.delivery?.proofImages}
                              uploadedAt={item.delivery?.proofUploadedAt}
                            />

                            {item.status === 'Requested' && (
                              <div className="donation-card-actions">
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busyId === item._id}
                                  onClick={() =>
                                    handleDonationAction(
                                      item._id,
                                      'accept',
                                      item.foodName
                                    )
                                  }
                                >
                                  Accept &amp; Unlock Address
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  disabled={busyId === item._id}
                                  onClick={() =>
                                    handleDonationAction(
                                      item._id,
                                      'reject',
                                      item.foodName
                                    )
                                  }
                                >
                                  <XCircle size={14} /> Reject
                                </button>
                              </div>
                            )}

                            {item.status === 'Accepted' && (
                              <div className="donation-card-actions">
                                {['Delivered', 'SelfDelivery'].includes(
                                  item.delivery?.status
                                ) ? (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    disabled={busyId === item._id}
                                    onClick={() =>
                                      setConfirmModal({
                                        id: item._id,
                                        action: 'confirm-received',
                                        foodName: item.foodName,
                                      })
                                    }
                                  >
                                    Confirm Food Received
                                  </button>
                                ) : ['Assigned', 'PickedUp'].includes(
                                    item.delivery?.status
                                  ) ? (
                                  <span className="status-badge status-claimed">
                                    {item.delivery.status === 'Assigned'
                                      ? 'Volunteer Assigned — En Route to Pickup'
                                      : 'Picked Up — In Transit to You'}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn btn-outline btn-sm"
                                    disabled={busyId === item._id}
                                    onClick={() =>
                                      setConfirmModal({
                                        id: item._id,
                                        action: 'collect',
                                        foodName: item.foodName,
                                      })
                                    }
                                  >
                                    Mark as Collected (Direct Pickup)
                                  </button>
                                )}
                              </div>
                            )}

                            {item.status === 'Collected' && (
                              <div className="donation-card-actions">
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busyId === item._id}
                                  onClick={() =>
                                    setConfirmModal({
                                      id: item._id,
                                      action: 'distribute',
                                      foodName: item.foodName,
                                    })
                                  }
                                >
                                  Mark as Distributed
                                </button>
                              </div>
                            )}

                            {item.status === 'Distributed' && (
                              <>
                                <div className="donation-card-actions">
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() =>
                                      setActiveReviewId(
                                        activeReviewId === item._id ? '' : item._id
                                      )
                                    }
                                  >
                                    <Star size={14} />{' '}
                                    {activeReviewId === item._id
                                      ? 'Close Review Form'
                                      : 'Submit Review'}
                                  </button>
                                </div>

                                {activeReviewId === item._id && (
                                  <form
                                    onSubmit={(e) => handleReviewSubmit(e, item._id)}
                                    className="review-block"
                                    style={{ marginTop: '0.5rem' }}
                                  >
                                    <div className="form-group">
                                      <label
                                        className="form-label"
                                        htmlFor={`rating-${item._id}`}
                                      >
                                        Rating (1–5 Stars)
                                      </label>
                                      <div
                                        id={`rating-${item._id}`}
                                        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}
                                      >
                                        {[1, 2, 3, 4, 5].map((star) => (
                                          <button
                                            key={star}
                                            type="button"
                                            aria-label={`${star} star${star > 1 ? 's' : ''}`}
                                            className={`allergen-chip ${
                                              Number(draft.rating) >= star
                                                ? 'is-selected'
                                                : ''
                                            }`}
                                            onClick={() =>
                                              setReviewDrafts((prev) => ({
                                                ...prev,
                                                [item._id]: {
                                                  ...draft,
                                                  rating: star,
                                                },
                                              }))
                                            }
                                          >
                                            <Star
                                              size={15}
                                              fill={
                                                Number(draft.rating) >= star
                                                  ? '#2E7D32'
                                                  : 'none'
                                              }
                                              color="#2E7D32"
                                            />
                                            <span>{star}</span>
                                          </button>
                                        ))}
                                      </div>
                                    </div>

                                    <div className="form-group">
                                      <label
                                        className="form-label"
                                        htmlFor={`feedback-${item._id}`}
                                      >
                                        Feedback on Food Quality &amp; Donor
                                      </label>
                                      <textarea
                                        id={`feedback-${item._id}`}
                                        rows={2}
                                        className="form-textarea"
                                        placeholder="Share how the food was received and distributed..."
                                        value={draft.feedback}
                                        onChange={(e) =>
                                          setReviewDrafts((prev) => ({
                                            ...prev,
                                            [item._id]: {
                                              ...draft,
                                              feedback: e.target.value,
                                            },
                                          }))
                                        }
                                      />
                                    </div>

                                    <button
                                      type="submit"
                                      className="btn btn-primary btn-sm"
                                      disabled={busyId === item._id}
                                    >
                                      {busyId === item._id
                                        ? 'Submitting...'
                                        : 'Confirm & Submit Review'}
                                    </button>
                                  </form>
                                )}
                              </>
                            )}

                            {item.status === 'Reviewed' && item.review && (
                              <div className="review-block" style={{ margin: 0 }}>
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    marginBottom: '0.35rem',
                                    color: 'var(--color-forest)',
                                    fontWeight: 700,
                                  }}
                                >
                                  <Star size={15} fill="#2E7D32" color="#2E7D32" />
                                  <span>{item.review.rating} / 5 Stars</span>
                                </div>
                                <p style={{ margin: '0 0 0.25rem', fontSize: '0.9rem' }}>
                                  {item.review.feedback}
                                </p>
                                <small style={{ color: 'var(--color-text-secondary)' }}>
                                  Reviewed: {formatDateTime(item.review.createdAt)}
                                </small>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            <div className="dash-section">
              <div className="dash-section-head">
                <h2>Available Surplus Donations Nearby</h2>
                <Link to="/donations" className="btn btn-outline btn-sm">
                  Open Full Discovery Page
                </Link>
              </div>

              <DiscoveryMap
                donations={availableDonations}
                organisations={orgLocations}
              />

              {!loadingFeeds && availableDonations.length === 0 ? (
                <DashboardEmptyState
                  icon={Package}
                  title="No available surplus donations right now"
                  description="New untouched food listings from nearby donors will appear here automatically."
                  actionLabel="Open Discovery Page"
                  actionTo="/donations"
                />
              ) : (
                <div className="donation-cards-grid">
                  {availableDonations.map((item) => (
                    <article key={item._id} className="dash-card">
                      <DonationMediaHeader item={item} />
                      <div className="dash-card-body">
                        <div className="dash-card-title-row">
                          <h3>{item.foodName}</h3>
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
                            <span>{item.areaName}</span>
                          </div>
                          <div>
                            <Clock size={15} />
                            <span>Deadline: {formatDateTime(item.pickupDeadline)}</span>
                          </div>
                        </div>
                        <div className="donation-card-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === item._id}
                            onClick={() =>
                              handleDonationAction(item._id, 'accept', item.foodName)
                            }
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            disabled={busyId === item._id}
                            onClick={() =>
                              handleDonationAction(item._id, 'request', item.foodName)
                            }
                          >
                            Request
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={busyId === item._id}
                            onClick={() =>
                              handleDonationAction(item._id, 'reject', item.foodName)
                            }
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    </article>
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
          aria-labelledby="confirm-modal-title"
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
            <h3 id="confirm-modal-title" style={{ marginBottom: '0.6rem' }}>
              {confirmModal.action === 'confirm-received' ||
              confirmModal.action === 'collect'
                ? 'Confirm Food Received'
                : 'Confirm Food Distribution'}
            </h3>
            <p style={{ marginBottom: '1.25rem' }}>
              {confirmModal.action === 'confirm-received' ||
              confirmModal.action === 'collect'
                ? `Have you physically received "${confirmModal.foodName}"?`
                : `Have you physically distributed "${confirmModal.foodName}" to people in need?`}
            </p>
            <div className="form-actions-row" style={{ marginTop: 0 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={busyId === confirmModal.id}
                onClick={() => setConfirmModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busyId === confirmModal.id}
                onClick={() =>
                  handleDonationAction(
                    confirmModal.id,
                    confirmModal.action,
                    confirmModal.foodName
                  )
                }
              >
                {busyId === confirmModal.id
                  ? 'Updating...'
                  : confirmModal.action === 'confirm-received' ||
                      confirmModal.action === 'collect'
                    ? 'Yes, Confirm Received'
                    : 'Yes, Mark as Distributed'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default OrganisationDashboardPage;
