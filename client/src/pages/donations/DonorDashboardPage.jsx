import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Edit3,
  HeartHandshake,
  MapPin,
  Package,
  Plus,
  Sparkles,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  DashboardEmptyState,
  DashboardSummaryGrid,
  DeliveryProgressTracker,
  DeliveryProofGallery,
  DonationMediaHeader,
} from '../../components/dashboard/DashboardWidgets';
import './DonationPages.css';

const FILTER_TABS = [
  { id: 'all', label: 'All Donations' },
  { id: 'available', label: 'Available' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'collected', label: 'Collected' },
  { id: 'distributed', label: 'Distributed' },
  { id: 'reviewed', label: 'Review Submitted' },
  { id: 'closed', label: 'Cancelled / Expired' },
];

function formatDateTime(val) {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString();
}

function DonorDashboardPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [cancellingId, setCancellingId] = useState('');

  const loadDonations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/donations/mine');
      setDonations(data.donations || []);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load your donations.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get('/donations/mine');
        if (active) setDonations(data.donations || []);
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message || 'Unable to load your donations.'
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

  const handleCancel = async (id, foodName) => {
    setCancellingId(id);
    try {
      await api.patch(`/donations/${id}/cancel`);
      setDonations((prev) =>
        prev.map((d) => (d._id === id ? { ...d, status: 'Cancelled' } : d))
      );
      toast.success(`Donation "${foodName}" has been cancelled.`);
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Failed to cancel this donation.'
      );
    } finally {
      setCancellingId('');
    }
  };

  const handleSelfDelivery = async (id, foodName) => {
    setCancellingId(id);
    try {
      const { data } = await api.post(`/donations/${id}/self-delivery`);
      if (data.donation) {
        setDonations((prev) =>
          prev.map((d) => (d._id === id ? data.donation : d))
        );
      }
      toast.success(
        data.message || `Self-delivery selected for "${foodName}".`
      );
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Unable to switch to self-delivery.'
      );
    } finally {
      setCancellingId('');
    }
  };

  const counts = {
    total: donations.length,
    available: donations.filter((d) => d.status === 'Available').length,
    accepted: donations.filter((d) =>
      ['Requested', 'Accepted', 'Collected'].includes(d.status)
    ).length,
    distributed: donations.filter((d) =>
      ['Distributed', 'Reviewed', 'Completed'].includes(d.status)
    ).length,
  };

  const summaryItems = [
    { label: 'Total Donations', value: counts.total, icon: Package },
    { label: 'Available', value: counts.available, icon: Sparkles },
    { label: 'Accepted', value: counts.accepted, icon: HeartHandshake },
    { label: 'Distributed', value: counts.distributed, icon: CheckCircle2 },
  ];

  const filtered = donations.filter((item) => {
    if (activeTab === 'available') return item.status === 'Available';
    if (activeTab === 'accepted') {
      return ['Requested', 'Accepted'].includes(item.status);
    }
    if (activeTab === 'collected') return item.status === 'Collected';
    if (activeTab === 'distributed') return item.status === 'Distributed';
    if (activeTab === 'reviewed') {
      return ['Reviewed', 'Completed'].includes(item.status);
    }
    if (activeTab === 'closed') {
      return ['Cancelled', 'Expired'].includes(item.status);
    }
    return true;
  });

  return (
    <section className="dash-page">
      <div className="container">
        <div className="dash-hero-bar">
          <div>
            <span className="section-tag">Donor Dashboard</span>
            <h1>Welcome, {user?.name || 'Donor'}</h1>
            <p>
              Track your surplus food donations from listing through volunteer
              delivery, organisation distribution, and community feedback.
            </p>
          </div>
          <Link to="/donate" className="btn btn-primary">
            <Plus size={17} /> Donate Surplus Food
          </Link>
        </div>

        <DashboardSummaryGrid items={summaryItems} />

        <div className="alert alert-warning" role="note">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Food Safety Reminder:</strong> Only untouched, unserved
            surplus food may be listed. Edit or cancel listings promptly if food
            is no longer suitable for safe collection.
          </div>
        </div>

        <div
          className="composer-chips"
          role="tablist"
          aria-label="Filter your donations"
        >
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`composer-chip ${activeTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading && (
          <div className="donate-card" role="status">
            <p style={{ margin: 0 }}>Loading your donations...</p>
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
                onClick={loadDonations}
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <DashboardEmptyState
            icon={Package}
            title={
              donations.length === 0
                ? 'No surplus donations yet'
                : 'No donations in this filter'
            }
            description={
              donations.length === 0
                ? 'Share untouched extra meals with verified organisations in your community.'
                : 'Switch filter tabs above or create a new free surplus food listing.'
            }
            actionLabel={
              donations.length === 0 ? 'Create Your First Donation' : 'Show All Donations'
            }
            actionTo={donations.length === 0 ? '/donate' : undefined}
            onAction={donations.length === 0 ? undefined : () => setActiveTab('all')}
          />
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="donation-cards-grid">
            {filtered.map((item) => {
              const canEdit = item.status === 'Available';
              const canCancel = ['Available', 'Requested'].includes(item.status);
              const orgName =
                item.claimedBy?.organisationDetails?.organisationName ||
                item.claimedBy?.name;

              return (
                <article key={item._id} className="dash-card">
                  <DonationMediaHeader item={item} />

                  <div className="dash-card-body">
                    <div className="dash-card-title-row">
                      <h3>{item.foodName}</h3>
                    </div>

                    {item.description && (
                      <p style={{ fontSize: '0.9rem', margin: 0 }}>
                        {item.description}
                      </p>
                    )}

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
                          {item.areaName} — {item.fullAddress}
                        </span>
                      </div>
                      <div>
                        <CalendarClock size={15} />
                        <span>Deadline: {formatDateTime(item.pickupDeadline)}</span>
                      </div>
                      {orgName && (
                        <div>
                          <Building2 size={15} />
                          <span>Accepted by: {orgName}</span>
                        </div>
                      )}
                      {item.delivery?.status && item.status !== 'Available' && (
                        <div>
                          <Truck size={15} />
                          <span>
                            Delivery: {item.delivery.status}
                            {item.delivery.volunteer?.name
                              ? ` (${item.delivery.volunteer.name})`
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

                    {item.status === 'Accepted' &&
                      item.delivery?.status === 'Unassigned' && (
                        <div
                          className="alert alert-warning"
                          style={{ margin: 0 }}
                        >
                          <AlertCircle
                            size={17}
                            style={{ flexShrink: 0, marginTop: '2px' }}
                          />
                          <div style={{ fontSize: '0.86rem' }}>
                            {item.delivery.windowExpiresAt &&
                            new Date(item.delivery.windowExpiresAt) <= new Date() ? (
                              <strong>30-minute volunteer window elapsed:</strong>
                            ) : (
                              <strong>Awaiting volunteer (30-min window):</strong>
                            )}{' '}
                            You can choose self-delivery anytime if you prefer to
                            deliver directly.
                            <div style={{ marginTop: '0.5rem' }}>
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                disabled={cancellingId === item._id}
                                onClick={() =>
                                  handleSelfDelivery(item._id, item.foodName)
                                }
                              >
                                Choose Self-Delivery
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                    {item.review && (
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
                          <span>
                            {item.review.rating} / 5 Stars —{' '}
                            {orgName || 'Organisation'}
                          </span>
                        </div>
                        <p style={{ margin: '0 0 0.25rem', fontSize: '0.9rem' }}>
                          {item.review.feedback}
                        </p>
                        <small style={{ color: 'var(--color-text-secondary)' }}>
                          Reviewed: {formatDateTime(item.review.createdAt)}
                        </small>
                      </div>
                    )}

                    {(canEdit || canCancel) && (
                      <div className="donation-card-actions">
                        {canEdit && (
                          <Link
                            to={`/donate?edit=${item._id}`}
                            className="btn btn-outline btn-sm"
                          >
                            <Edit3 size={14} /> Edit
                          </Link>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={cancellingId === item._id}
                            onClick={() => handleCancel(item._id, item.foodName)}
                          >
                            <XCircle size={14} />{' '}
                            {cancellingId === item._id ? 'Cancelling...' : 'Cancel'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default DonorDashboardPage;
