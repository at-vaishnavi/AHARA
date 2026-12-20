import { useState } from 'react';
import { Camera, Check, ChevronLeft, ChevronRight, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getDonationImages, resolveMediaUrl } from '../../services/api';
import './DashboardComponents.css';

function formatShortDateTime(val) {
  if (!val) return '';
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardSummaryGrid({ items }) {
  return (
    <div className="dash-summary-grid" role="region" aria-label="Dashboard summary">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.label} className="dash-stat-card">
            <div className="dash-stat-icon" aria-hidden="true">
              <Icon size={22} />
            </div>
            <div>
              <span className="dash-stat-label">{item.label}</span>
              <span className="dash-stat-value">{item.value}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DonationImageGallery({ item, height = '100%' }) {
  const images = getDonationImages(item);
  const [activeIndex, setActiveIndex] = useState(0);

  if (images.length === 0) {
    return (
      <div className="dash-card-placeholder" style={{ height }}>
        <UtensilsCrossed size={28} />
        <span>{item?.category || 'Surplus Food'}</span>
      </div>
    );
  }

  const safeIndex = activeIndex >= images.length ? 0 : activeIndex;

  return (
    <div className="dash-gallery" style={{ height }}>
      <img
        src={images[safeIndex]}
        alt={`${item?.foodName || 'Food donation'} (${safeIndex + 1} of ${images.length})`}
        className="dash-gallery-img"
      />
      {images.length > 1 && (
        <>
          <button
            type="button"
            className="dash-gallery-nav dash-gallery-prev"
            aria-label="Previous food photo"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="dash-gallery-nav dash-gallery-next"
            aria-label="Next food photo"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex((prev) => (prev + 1) % images.length);
            }}
          >
            <ChevronRight size={16} />
          </button>
          <div className="dash-gallery-dots" role="tablist" aria-label="Food photos">
            {images.map((url, idx) => (
              <button
                key={`${url}-${idx}`}
                type="button"
                className={`dash-gallery-dot ${idx === safeIndex ? 'is-active' : ''}`}
                aria-label={`View photo ${idx + 1}`}
                aria-selected={idx === safeIndex}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex(idx);
                }}
              />
            ))}
          </div>
          <span className="dash-gallery-count">
            {safeIndex + 1}/{images.length}
          </span>
        </>
      )}
    </div>
  );
}

export function DonationMediaHeader({ item, badgeText }) {
  const isNonVeg = item.dietaryType === 'Non-Vegetarian';
  const statusLabel =
    badgeText || (item.status === 'Reviewed' ? 'Review Submitted' : item.status);

  return (
    <div className="dash-card-media">
      <DonationImageGallery item={item} />
      <div className="dash-card-badges">
        <span className="dash-badge-pill">{statusLabel}</span>
        <span className="dash-badge-diet">
          <span
            className={`dash-diet-dot ${
              isNonVeg ? 'dash-diet-nonveg' : 'dash-diet-veg'
            }`}
          />
          {item.dietaryType} • FREE
        </span>
      </div>
    </div>
  );
}

export function DeliveryProgressTracker({ item }) {
  if (!item || ['Available', 'Cancelled', 'Expired'].includes(item.status)) {
    return null;
  }

  const delivStatus = item.delivery?.status || 'Unassigned';
  const isSelf = delivStatus === 'SelfDelivery';

  const stages = [
    {
      key: 'accepted',
      label: 'Accepted',
      done: Boolean(
        item.acceptedAt ||
          ['Accepted', 'Collected', 'Distributed', 'Reviewed', 'Completed'].includes(
            item.status
          )
      ),
      time: item.acceptedAt,
    },
    {
      key: 'assigned',
      label: isSelf ? 'Self-Delivery' : 'Assigned',
      done: Boolean(
        isSelf ||
          ['Assigned', 'PickedUp', 'Delivered'].includes(delivStatus) ||
          ['Collected', 'Distributed', 'Reviewed', 'Completed'].includes(item.status)
      ),
      time: isSelf ? item.delivery?.selfDeliveryAt : item.delivery?.assignedAt,
    },
    {
      key: 'pickedUp',
      label: 'Picked Up',
      done: Boolean(
        ['PickedUp', 'Delivered'].includes(delivStatus) ||
          ['Collected', 'Distributed', 'Reviewed', 'Completed'].includes(item.status)
      ),
      time: item.delivery?.pickedUpAt,
    },
    {
      key: 'delivered',
      label: 'Delivered',
      done: Boolean(
        delivStatus === 'Delivered' ||
          ['Collected', 'Distributed', 'Reviewed', 'Completed'].includes(item.status)
      ),
      time: item.delivery?.deliveredAt,
    },
    {
      key: 'collected',
      label: 'Collected',
      done: ['Collected', 'Distributed', 'Reviewed', 'Completed'].includes(
        item.status
      ),
      time: item.collectedAt,
    },
    {
      key: 'distributed',
      label: 'Distributed',
      done: ['Distributed', 'Reviewed', 'Completed'].includes(item.status),
      time: item.distributedAt,
    },
    {
      key: 'reviewed',
      label: 'Reviewed',
      done: ['Reviewed', 'Completed'].includes(item.status) || Boolean(item.review),
      time: item.reviewedAt || item.review?.createdAt,
    },
  ];

  // Determine current active step (first not-done step after at least one done step)
  let currentIndex = stages.findIndex((s) => !s.done);
  if (currentIndex === -1) currentIndex = stages.length - 1;

  return (
    <div className="dash-tracker" aria-label="Donation delivery progress">
      <div className="dash-tracker-title">Workflow Progress</div>
      <div className="dash-tracker-steps">
        {stages.map((stage, idx) => {
          const isDone = stage.done;
          const isCurrent = !isDone && idx === currentIndex;
          return (
            <div
              key={stage.key}
              className={`dash-tracker-step ${
                isDone ? 'is-done' : isCurrent ? 'is-current' : ''
              }`}
            >
              <span className="dash-tracker-node" aria-hidden="true">
                {isDone ? <Check size={12} strokeWidth={3} /> : idx + 1}
              </span>
              <div className="dash-tracker-info">
                <span className="dash-tracker-label">{stage.label}</span>
                {isDone && stage.time && (
                  <span className="dash-tracker-time">
                    {formatShortDateTime(stage.time)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DashboardEmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
}) {
  return (
    <div className="dash-empty-card">
      {Icon && (
        <div className="dash-empty-icon" aria-hidden="true">
          <Icon size={24} />
        </div>
      )}
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="btn btn-primary btn-sm">
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && !actionTo && (
        <button type="button" className="btn btn-outline btn-sm" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function DeliveryProofGallery({ images = [], uploadedAt = null }) {
  if (!Array.isArray(images) || images.length === 0) return null;

  return (
    <div className="dash-proof-box" aria-label="Delivery proof photographs">
      <div className="dash-proof-head">
        <span className="dash-proof-title">
          <Camera size={14} /> Delivery Proof ({images.length})
        </span>
        {uploadedAt && (
          <span className="dash-proof-time">
            Uploaded {formatShortDateTime(uploadedAt)}
          </span>
        )}
      </div>
      <div className="dash-proof-grid">
        {images.map((imgPath, idx) => {
          const resolved = resolveMediaUrl(imgPath);
          return (
            <a
              key={`${imgPath}-${idx}`}
              href={resolved}
              target="_blank"
              rel="noreferrer"
              className="dash-proof-thumb-link"
              title={`Open delivery proof photo ${idx + 1}`}
            >
              <img src={resolved} alt={`Delivery proof ${idx + 1}`} />
            </a>
          );
        })}
      </div>
    </div>
  );
}
