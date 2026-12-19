import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Crosshair,
  MapPin,
  Package,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  DIETARY_PREFERENCES,
  ORGANISATION_TYPES,
} from '../../utils/constants';
import DiscoveryMap from '../../components/donations/DiscoveryMap';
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

  const handleUseCurrentCoords = () => {
    if (!navigator.geolocation) {
      toast.warning('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setProfileForm((prev) => ({
          ...prev,
          lat: String(Number(pos.coords.latitude.toFixed(5))),
          lng: String(Number(pos.coords.longitude.toFixed(5))),
        }));
        toast.info('Updated form with your current coordinates.');
      },
      () => {
        toast.warning('Location permission denied. Enter coordinates manually if desired.');
      }
    );
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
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
      } else if (action === 'reject') {
        setAvailableDonations((prev) => prev.filter((d) => d._id !== id));
        setMyDonations((prev) => prev.filter((d) => d._id !== id));
      }

      toast.success(data.message || `${action} succeeded for "${foodName}".`);
    } catch (err) {
      toast.error(err.response?.data?.message || `Unable to ${action} donation.`);
    } finally {
      setBusyId('');
    }
  };

  return (
    <section className="journey-page">
      <div className="container">
        <div className="journey-header">
          <span className="section-tag">Organisation Dashboard</span>
          <h1>
            {profileForm.organisationName || user?.name || 'Organisation Portal'}
          </h1>
          <p>
            Manage your organisation profile, capacity, food requirements, and
            surplus food collection requests.
          </p>
        </div>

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

              <div className="form-actions-row">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleUseCurrentCoords}
                >
                  <Crosshair size={14} /> Use Current Coordinates
                </button>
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

            <h2 style={{ marginBottom: '1rem' }}>
              Requested &amp; Accepted Donations
            </h2>
            {loadingFeeds ? (
              <p>Loading your claimed donations...</p>
            ) : myDonations.length === 0 ? (
              <div className="empty-state" style={{ marginBottom: '2rem' }}>
                <p style={{ marginBottom: 0 }}>
                  You have not requested or accepted any donations yet.
                </p>
              </div>
            ) : (
              <div className="donation-cards-grid" style={{ marginBottom: '2.5rem' }}>
                {myDonations.map((item) => (
                  <article key={item._id} className="donation-card">
                    <div className="donation-card-top">
                      <span className="status-badge status-available">
                        {item.status}
                      </span>
                      <span className="status-badge status-available">FREE</span>
                    </div>
                    <h3>{item.foodName}</h3>
                    <div className="donation-meta-list">
                      <div>
                        <Package size={15} />
                        <span>
                          {item.quantity} ({item.portions} portions) •{' '}
                          {item.dietaryType}
                        </span>
                      </div>
                      <div>
                        <MapPin size={15} />
                        <span>
                          {item.status === 'Accepted' && item.fullAddress
                            ? `${item.areaName} — ${item.fullAddress}`
                            : `${item.areaName} (address unlocks on acceptance)`}
                        </span>
                      </div>
                      <div>
                        <Clock size={15} />
                        <span>Deadline: {formatDateTime(item.pickupDeadline)}</span>
                      </div>
                    </div>
                    {item.status === 'Requested' && (
                      <div className="donation-card-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busyId === item._id}
                          onClick={() =>
                            handleDonationAction(item._id, 'accept', item.foodName)
                          }
                        >
                          Accept &amp; Unlock Address
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busyId === item._id}
                          onClick={() =>
                            handleDonationAction(item._id, 'reject', item.foodName)
                          }
                        >
                          <XCircle size={14} /> Reject
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginBottom: '1rem',
              }}
            >
              <h2 style={{ margin: 0 }}>Available Surplus Donations Nearby</h2>
              <Link to="/donations" className="btn btn-outline btn-sm">
                Open Full Discovery Page
              </Link>
            </div>

            <DiscoveryMap
              donations={availableDonations}
              organisations={orgLocations}
            />

            {!loadingFeeds && availableDonations.length === 0 ? (
              <div className="empty-state">
                <p style={{ marginBottom: 0 }}>
                  No available surplus donations right now.
                </p>
              </div>
            ) : (
              <div className="donation-cards-grid">
                {availableDonations.map((item) => (
                  <article key={item._id} className="donation-card">
                    <div className="donation-card-top">
                      <span className="status-badge status-available">
                        {item.status}
                      </span>
                      <span className="status-badge status-available">FREE</span>
                    </div>
                    <h3>{item.foodName}</h3>
                    <div className="donation-meta-list">
                      <div>
                        <Package size={15} />
                        <span>
                          {item.quantity} ({item.portions} portions) •{' '}
                          {item.dietaryType}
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
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default OrganisationDashboardPage;
