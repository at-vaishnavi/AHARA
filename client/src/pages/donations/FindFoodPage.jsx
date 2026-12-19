import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Package,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './DonationPages.css';

// Clearly labelled demo data until Phase 2 backend API is connected
const DEMO_DONATIONS = [
  {
    id: 'demo-1',
    foodName: 'Vegetable Pulao & Dal Tadka',
    category: 'Cooked Meal',
    dietaryType: 'Vegetarian',
    quantity: '25 portions',
    area: 'Indiranagar',
    approximateLocation: 'Indiranagar Area (exact address shared on claim)',
    pickupDeadline: 'Today, 9:30 PM',
    storage: 'Hot / Insulated Container',
    allergens: 'Dairy (ghee)',
    status: 'Available',
  },
  {
    id: 'demo-2',
    foodName: 'Packed Chapati & Paneer Curry Boxes',
    category: 'Cooked Meal',
    dietaryType: 'Vegetarian',
    quantity: '12 meal boxes',
    area: 'Jayanagar',
    approximateLocation: 'Jayanagar 4th Block Area',
    pickupDeadline: 'Today, 8:45 PM',
    storage: 'Room Temperature (Covered)',
    allergens: 'Gluten, Dairy',
    status: 'Available',
  },
  {
    id: 'demo-3',
    foodName: 'Chicken Biryani Catering Tray (Unserved)',
    category: 'Cooked Meal',
    dietaryType: 'Non-Vegetarian',
    quantity: '30 portions',
    area: 'Koramangala',
    approximateLocation: 'Koramangala Area',
    pickupDeadline: 'Today, 8:00 PM',
    storage: 'Hot / Insulated Container',
    allergens: 'Not sure / May contain traces',
    status: 'Already Claimed',
  },
  {
    id: 'demo-4',
    foodName: 'Whole Wheat Bread Loaves (Unopened)',
    category: 'Baked Goods',
    dietaryType: 'Vegetarian',
    quantity: '10 loaves',
    area: 'Malleswaram',
    approximateLocation: 'Malleswaram Area',
    pickupDeadline: 'Ended at 11:00 AM',
    storage: 'Room Temperature (Covered)',
    allergens: 'Gluten / Wheat',
    status: 'Expired',
  },
];

function FindFoodPage() {
  const [donations, setDonations] = useState(DEMO_DONATIONS);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('Available');
  const [selectedId, setSelectedId] = useState(null);
  const [viewMode, setViewMode] = useState('normal');
  const [claimFeedback, setClaimFeedback] = useState(null);

  const filtered = donations.filter((item) => {
    const matchesSearch =
      item.foodName.toLowerCase().includes(search.toLowerCase()) ||
      item.approximateLocation.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      categoryFilter === 'All' || item.category === categoryFilter;
    const matchesLocation =
      locationFilter === 'All' || item.area === locationFilter;
    const matchesStatus =
      statusFilter === 'All' || item.status === statusFilter;
    return matchesSearch && matchesCategory && matchesLocation && matchesStatus;
  });

  const { isAuthenticated } = useAuth();

  const handleClaim = (item) => {
    if (item.status === 'Already Claimed') {
      setClaimFeedback({
        type: 'warning',
        message: `Another organisation claimed "${item.foodName}" first.`,
      });
      return;
    }
    if (item.status === 'Expired') {
      setClaimFeedback({
        type: 'danger',
        message: `"${item.foodName}" is past its safe collection deadline and cannot be claimed.`,
      });
      return;
    }
    if (!isAuthenticated) {
      setClaimFeedback({
        type: 'warning',
        needsAuth: true,
        message: `Please log in or register as a verified recipient organisation to claim "${item.foodName}".`,
      });
      return;
    }

    setDonations((prev) =>
      prev.map((d) =>
        d.id === item.id ? { ...d, status: 'Already Claimed' } : d
      )
    );
    setClaimFeedback({
      type: 'success',
      message: `Demo claim recorded for "${item.foodName}". In production, the donor's exact pickup address and messaging will unlock.`,
    });
  };

  const resetToAvailable = () => {
    setSearch('');
    setCategoryFilter('All');
    setLocationFilter('All');
    setStatusFilter('Available');
    setViewMode('normal');
    setClaimFeedback(null);
  };

  const selectedItem = donations.find((d) => d.id === selectedId);

  return (
    <section className="journey-page">
      <div className="container">
        <div className="journey-header">
          <span className="section-tag">Find Available Food</span>
          <h1>Available Surplus Donations</h1>
          <p>
            Verified recipient organisations can filter nearby donations by
            category, area, and availability. Private street addresses remain
            hidden on public listings.
          </p>
        </div>

        <div className="alert alert-warning">
          <Info size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Demo Data Preview:</strong> These sample listings
            demonstrate filtering, detail inspection, and claim states until
            Phase 2 backend persistence is connected.
          </div>
        </div>

        {claimFeedback && (
          <div className={`alert alert-${claimFeedback.type}`} role="status">
            <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div style={{ flex: 1 }}>
              <p style={{ margin: '0 0 0.5rem', color: 'inherit' }}>
                {claimFeedback.message}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                {claimFeedback.needsAuth && (
                  <Link
                    to="/login"
                    state={{
                      from: '/donations',
                      reason: 'Please log in to claim an available food donation.',
                    }}
                    className="btn btn-primary btn-sm"
                  >
                    Log In to Claim
                  </Link>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={resetToAvailable}
                >
                  Return to Available Listings
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="filters-bar">
          <div>
            <label className="form-label" htmlFor="find-search">
              Search Food
            </label>
            <input
              id="find-search"
              type="search"
              className="form-input"
              placeholder="e.g. Pulao, Bread"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div>
            <label className="form-label" htmlFor="find-category">
              Food Category
            </label>
            <select
              id="find-category"
              className="form-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="Cooked Meal">Cooked Meal</option>
              <option value="Baked Goods">Baked Goods</option>
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="find-location">
              Location Area
            </label>
            <select
              id="find-location"
              className="form-select"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            >
              <option value="All">All Areas</option>
              <option value="Indiranagar">Indiranagar</option>
              <option value="Jayanagar">Jayanagar</option>
              <option value="Koramangala">Koramangala</option>
              <option value="Malleswaram">Malleswaram</option>
            </select>
          </div>

          <div>
            <label className="form-label" htmlFor="find-status">
              Availability
            </label>
            <select
              id="find-status"
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="Available">Available</option>
              <option value="All">All Statuses</option>
              <option value="Already Claimed">Already Claimed</option>
              <option value="Expired">Expired</option>
            </select>
          </div>
        </div>

        {selectedItem && (
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <div className="donation-card-top">
              <div>
                <span className="section-tag">{selectedItem.category}</span>
                <h3>{selectedItem.foodName}</h3>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSelectedId(null)}
              >
                Close Details
              </button>
            </div>
            <p style={{ marginBottom: '0.5rem' }}>
              <strong>Storage:</strong> {selectedItem.storage} •{' '}
              <strong>Allergens:</strong> {selectedItem.allergens}
            </p>
            <p style={{ marginBottom: 0 }}>
              <strong>Approximate Location:</strong>{' '}
              {selectedItem.approximateLocation}
            </p>
          </div>
        )}

        {viewMode === 'normal' && filtered.length === 0 ? (
          <div className="state-panel">
            <h3>No Matching Donations Found</h3>
            <p>Try clearing your filters or viewing all available listings.</p>
            <button
              type="button"
              className="btn btn-outline"
              onClick={resetToAvailable}
            >
              Show Available Listings
            </button>
          </div>
        ) : (
          <div className="donation-cards-grid">
            {filtered.map((item) => {
              const badgeClass =
                item.status === 'Available'
                  ? 'status-available'
                  : item.status === 'Already Claimed'
                    ? 'status-claimed'
                    : 'status-expired';

              return (
                <article key={item.id} className="donation-card">
                  <div className="donation-card-top">
                    <span className={`status-badge ${badgeClass}`}>
                      {item.status === 'Available' ? (
                        <CheckCircle2 size={14} />
                      ) : (
                        <Clock size={14} />
                      )}
                      {item.status}
                    </span>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                      {item.dietaryType}
                    </span>
                  </div>

                  <h3>{item.foodName}</h3>

                  <ul className="donation-meta-list">
                    <li>
                      <Package size={16} />
                      <span>
                        {item.quantity} • {item.category}
                      </span>
                    </li>
                    <li>
                      <MapPin size={16} />
                      <span>{item.approximateLocation}</span>
                    </li>
                    <li>
                      <Clock size={16} />
                      <span>Deadline: {item.pickupDeadline}</span>
                    </li>
                  </ul>

                  <div style={{ display: 'flex', gap: '0.6rem' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setSelectedId(item.id)}
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        item.status === 'Available' ? 'btn-primary' : 'btn-outline'
                      }`}
                      style={{ flex: 1 }}
                      onClick={() => handleClaim(item)}
                    >
                      {item.status === 'Available' ? 'Claim Donation' : item.status}
                    </button>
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

export default FindFoodPage;
