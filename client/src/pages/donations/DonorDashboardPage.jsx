import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Edit3,
  MapPin,
  Package,
  Plus,
  XCircle,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import './DonationPages.css';

const FILTER_TABS = [
  { id: 'all', label: 'All Donations' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'closed', label: 'Cancelled / Expired' },
];

function formatDateTime(val) {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString();
}

function getStatusClass(status) {
  if (status === 'Available') return 'status-available';
  if (status === 'Completed' || status === 'Accepted') return 'status-available';
  if (status === 'Expired' || status === 'Cancelled') return 'status-expired';
  return 'status-claimed';
}

function DonorDashboardPage() {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);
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
    setFeedback(null);
    try {
      await api.patch(`/donations/${id}/cancel`);
      setDonations((prev) =>
        prev.map((d) => (d._id === id ? { ...d, status: 'Cancelled' } : d))
      );
      setFeedback({
        type: 'success',
        message: `Donation "${foodName}" has been cancelled.`,
      });
    } catch (err) {
      setFeedback({
        type: 'danger',
        message:
          err.response?.data?.message || 'Failed to cancel this donation.',
      });
    } finally {
      setCancellingId('');
    }
  };

  const filtered = donations.filter((item) => {
    if (activeTab === 'active') {
      return ['Available', 'Requested', 'Accepted'].includes(item.status);
    }
    if (activeTab === 'completed') {
      return item.status === 'Completed';
    }
    if (activeTab === 'closed') {
      return ['Cancelled', 'Expired'].includes(item.status);
    }
    return true;
  });

  return (
    <section className="journey-page">
      <div className="container">
        <div
          className="journey-header"
          style={{
            maxWidth: '100%',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: '1rem',
          }}
        >
          <div>
            <span className="section-tag">Donor Dashboard</span>
            <h1>Welcome, {user?.name || 'Donor'}</h1>
            <p style={{ marginBottom: 0 }}>
              Manage your active, completed, and cancelled surplus food
              donations. Every listing on AHARA is 100% free.
            </p>
          </div>
          <Link to="/donate" className="btn btn-primary">
            <Plus size={17} /> Donate Surplus Food
          </Link>
        </div>

        <div className="alert alert-warning" role="note">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Food Safety Reminder:</strong> Only untouched, unserved
            surplus food may be listed. Edit or cancel listings promptly if food
            is no longer suitable for safe collection.
          </div>
        </div>

        {feedback && (
          <div className={`alert alert-${feedback.type}`} role="status">
            <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>{feedback.message}</span>
          </div>
        )}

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
          <div className="empty-state">
            <Package size={32} color="#173F32" style={{ marginBottom: '0.5rem' }} />
            <h3>No donations in this view</h3>
            <p>
              {donations.length === 0
                ? 'You have not created any surplus food donations yet.'
                : 'Try switching tabs above to view other donations.'}
            </p>
            <Link to="/donate" className="btn btn-primary">
              Create Your First Donation
            </Link>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="donation-cards-grid">
            {filtered.map((item) => {
              const canEdit = item.status === 'Available';
              const canCancel = ['Available', 'Requested'].includes(item.status);

              return (
                <article key={item._id} className="donation-card">
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.foodName}
                      style={{
                        width: '100%',
                        height: '160px',
                        objectFit: 'cover',
                        borderRadius: 'var(--radius-md)',
                        marginBottom: '0.5rem',
                      }}
                    />
                  )}

                  <div className="donation-card-top">
                    <span className={`status-badge ${getStatusClass(item.status)}`}>
                      {item.status}
                    </span>
                    <span className="status-badge status-available">FREE</span>
                  </div>

                  <h3>{item.foodName}</h3>
                  {item.description && (
                    <p style={{ fontSize: '0.9rem', margin: 0 }}>{item.description}</p>
                  )}

                  <div className="donation-meta-list">
                    <div>
                      <Package size={15} />
                      <span>
                        {item.quantity} ({item.portions} portions) • {item.dietaryType}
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
                  </div>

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
