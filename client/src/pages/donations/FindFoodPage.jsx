import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Info,
  MapPin,
  Package,
  ShieldAlert,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import './DonationPages.css';

function formatDateTime(val) {
  if (!val) return '—';
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toLocaleString();
}

function FindFoodPage() {
  const { user } = useAuth();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [dietaryFilter, setDietaryFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [selectedItem, setSelectedItem] = useState(null);

  const isPendingOrganisation =
    user?.role === 'organisation' && user?.status === 'pending_verification';

  const fetchDonations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/donations', {
        params: {
          page,
          limit: 9,
          category: categoryFilter,
          dietaryType: dietaryFilter,
          search: search.trim() || undefined,
        },
      });
      setDonations(data.donations || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load available donations.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, categoryFilter, dietaryFilter, search]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get('/donations', {
          params: {
            page,
            limit: 9,
            category: categoryFilter,
            dietaryType: dietaryFilter,
            search: search.trim() || undefined,
          },
        });
        if (active) {
          setDonations(data.donations || []);
          setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
        }
      } catch (err) {
        if (active) {
          setError(
            err.response?.data?.message || 'Unable to load available donations.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [page, categoryFilter, dietaryFilter, search]);

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setDietaryFilter('All');
    setPage(1);
  };

  return (
    <section className="journey-page">
      <div className="container">
        <div className="journey-header">
          <span className="section-tag">Find Available Food</span>
          <h1>Available Surplus Donations</h1>
          <p>
            Browse non-expired, untouched surplus food shared for free by donors.
            Exact private pickup addresses remain hidden until a verified
            organisation claims a listing.
          </p>
        </div>

        {isPendingOrganisation && (
          <div className="alert alert-warning" role="status">
            <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Account Pending Verification:</strong> Your organisation
              registration is awaiting admin approval. You can browse available
              listings, and claim/request actions will unlock once verified.
            </div>
          </div>
        )}

        <div className="alert alert-warning" role="note">
          <Info size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Food Safety Notice:</strong> AHARA coordinates free surplus
            food logistics and does not automatically certify food safety.
            Recipient organisations must inspect every delivery upon arrival.
          </div>
        </div>

        <div className="filters-bar">
          <div>
            <label className="form-label" htmlFor="find-search">
              Search Food or Area
            </label>
            <input
              id="find-search"
              type="search"
              className="form-input"
              placeholder="e.g. Biryani, Indiranagar"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div>
            <label className="form-label" htmlFor="find-category">
              Category
            </label>
            <select
              id="find-category"
              className="form-select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Categories</option>
              <option value="Cooked Meal">Cooked Meal</option>
              <option value="Fresh Produce">Fresh Produce</option>
              <option value="Packaged Dry Food">Packaged Dry Food</option>
              <option value="Baked Goods">Baked Goods</option>
              <option value="Dairy & Beverages">Dairy &amp; Beverages</option>
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="find-dietary">
              Dietary Type
            </label>
            <select
              id="find-dietary"
              className="form-select"
              value={dietaryFilter}
              onChange={(e) => {
                setDietaryFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="All">All Types</option>
              <option value="Vegetarian">Vegetarian</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
              <option value="Vegan">Vegan</option>
            </select>
          </div>

          <div>
            <button
              type="button"
              className="btn btn-outline btn-full"
              onClick={clearFilters}
            >
              Reset Filters
            </button>
          </div>
        </div>

        {loading && (
          <div className="donate-card" role="status">
            <p style={{ margin: 0 }}>Loading available donations...</p>
          </div>
        )}

        {!loading && error && (
          <div className="alert alert-danger" role="alert">
            <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <p style={{ margin: '0 0 0.5rem' }}>{error}</p>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={fetchDonations}
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {!loading && !error && donations.length === 0 && (
          <div className="empty-state">
            <h3>No available donations match your filters</h3>
            <p>
              Check back shortly or clear your filters to see other active
              listings.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={clearFilters}
            >
              Show All Available
            </button>
          </div>
        )}

        {!loading && !error && donations.length > 0 && (
          <>
            <div className="donation-cards-grid">
              {donations.map((item) => (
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
                    <span className="status-badge status-available">
                      {item.status}
                    </span>
                    <span className="status-badge status-available">FREE</span>
                  </div>

                  <h3>{item.foodName}</h3>
                  {item.description && (
                    <p style={{ fontSize: '0.9rem', margin: 0 }}>
                      {item.description}
                    </p>
                  )}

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
                        {item.areaName} (exact address shared on claim)
                      </span>
                    </div>
                    <div>
                      <Clock size={15} />
                      <span>
                        Collect before: {formatDateTime(item.pickupDeadline)}
                      </span>
                    </div>
                  </div>

                  <div className="donation-card-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        setSelectedItem(
                          selectedItem?._id === item._id ? null : item
                        )
                      }
                    >
                      {selectedItem?._id === item._id
                        ? 'Hide Details'
                        : 'View Details'}
                    </button>
                  </div>

                  {selectedItem?._id === item._id && (
                    <div className="review-block" style={{ marginTop: '0.5rem' }}>
                      <dl className="review-dl">
                        <dt>Category</dt>
                        <dd>{item.category}</dd>
                        <dt>Prepared At</dt>
                        <dd>{formatDateTime(item.preparedAt)}</dd>
                        <dt>Storage &amp; Handling</dt>
                        <dd>{item.storageNeeds}</dd>
                        <dt>Allergens</dt>
                        <dd>{(item.allergens || []).join(', ')}</dd>
                        <dt>Pickup Window</dt>
                        <dd>
                          {formatDateTime(item.pickupStart)} →{' '}
                          {formatDateTime(item.pickupDeadline)}
                        </dd>
                      </dl>
                    </div>
                  )}
                </article>
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div
                className="form-actions-row"
                style={{ justifyContent: 'center', marginTop: '2rem' }}
              >
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </button>
                <span style={{ alignSelf: 'center', fontSize: '0.9rem' }}>
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.total} listings)
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default FindFoodPage;
