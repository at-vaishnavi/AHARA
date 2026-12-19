import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import heroFeastImg from '../../assets/hero-feast.jpg';
import foodPackingImg from '../../assets/food-packing.jpg';
import freshHarvestImg from '../../assets/fresh-harvest.jpg';
import communitySharingImg from '../../assets/community-sharing.jpg';

const CATEGORIES = [
  {
    id: 'Cooked Meal',
    label: 'Cooked Meals',
    image: heroFeastImg,
    alt: 'Freshly prepared untouched cooked meals in serving bowls',
    storage: 'Insulated / Covered Containers',
    windowNote: 'Collect within 2–4 hours of preparation',
    detail: 'Untouched dishes from households, restaurants, or events packed cleanly before service ends.',
  },
  {
    id: 'Baked Goods',
    label: 'Baked Goods',
    image: foodPackingImg,
    alt: 'Neatly packed sealed food containers ready for collection',
    storage: 'Dry Sealed Packaging',
    windowNote: 'Best collected same day',
    detail: 'Unopened loaves, rolls, and bakery items with allergen and preparation details.',
  },
  {
    id: 'Packaged Dry Food',
    label: 'Packaged Dry Food',
    image: communitySharingImg,
    alt: 'Community kitchen receiving and serving donated food',
    storage: 'Cool, Dry Storage',
    windowNote: 'Verify best-before date',
    detail: 'Sealed, unopened dry staples and packaged goods suitable for community kitchens.',
  },
  {
    id: 'Fruits & Produce',
    label: 'Fruits & Vegetables',
    image: freshHarvestImg,
    alt: 'Fresh vegetables, leafy greens, and ripe produce in wooden crates',
    storage: 'Ventilated Crates',
    windowNote: 'Collect within 24 hours',
    detail: 'Fresh surplus vegetables, fruits, and greens ready for immediate kitchen use.',
  },
];

export function InteractiveFoodComposer() {
  const prefersReduced = useReducedMotion();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const active = CATEGORIES[selectedIndex];

  return (
    <div className="composer-grid">
      <div>
        <span className="eyebrow-tag eyebrow-forest">Interactive Food Explorer</span>
        <h2>Different Surplus Foods, One Safe Standard</h2>
        <p>
          Select a food category to preview how untouched surplus food is
          prepared, stored, and listed for verified organisations.
        </p>

        <div className="composer-chips" role="tablist" aria-label="Food categories">
          {CATEGORIES.map((cat, idx) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedIndex === idx}
              className={`composer-chip ${selectedIndex === idx ? 'is-active' : ''}`}
              onClick={() => setSelectedIndex(idx)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="composer-detail-note">
          <strong>{active.storage}</strong> • {active.windowNote}
          <p style={{ marginTop: '0.4rem', marginBottom: '1rem' }}>{active.detail}</p>
        </div>

        <Link to="/donate" className="btn btn-primary btn-cta-arrow">
          Donate {active.label} <ArrowRight size={16} className="cta-arrow-icon" />
        </Link>
      </div>

      <div className="composer-visual-stage" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            className="composer-photo-card"
            initial={
              prefersReduced
                ? false
                : { opacity: 0, scale: 0.96, clipPath: 'inset(6% 0% 6% 0% round 16px)' }
            }
            animate={{
              opacity: 1,
              scale: 1,
              clipPath: 'inset(0% 0% 0% 0% round 16px)',
            }}
            exit={prefersReduced ? undefined : { opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <img src={active.image} alt={active.alt} />
            <div className="composer-photo-overlay">
              <span>{active.label}</span>
              <small>{active.windowNote}</small>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
