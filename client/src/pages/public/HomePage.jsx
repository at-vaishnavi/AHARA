import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
} from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Pause,
  Play,
} from 'lucide-react';
import { FadeIn, SplitHeadline } from '../../components/common/MotionPrimitives';
import { ThreeHeroScene } from '../../components/home/ThreeHeroScene';
import { InteractiveFoodComposer } from '../../components/home/InteractiveFoodComposer';
import { PinnedSixScenes } from '../../components/home/PinnedSixScenes';
import './HomePage.css';

const HOW_STEPS = [
  {
    id: 'share',
    title: '1. Share Food',
    short: 'A donor lists untouched surplus food.',
    detail:
      'Enter food name, portions, category, preparation time, allergens, storage needs, and a safe pickup window.',
    badge: 'Donor Action',
  },
  {
    id: 'connect',
    title: '2. Connect',
    short: 'A nearby organisation discovers and accepts the donation.',
    detail:
      'Verified NGOs, shelters, and care homes filter nearby listings and claim what matches their capacity.',
    badge: 'Organisation Claim',
  },
  {
    id: 'deliver',
    title: '3. Deliver',
    short: 'A volunteer collects and delivers, or the donor self-delivers.',
    detail:
      'Volunteers have a 30-minute response window to accept pickup. If unavailable, donors can choose self-delivery.',
    badge: 'Coordinated Handover',
  },
];

const VOLUNTEER_STEPS = [
  {
    id: 'discover',
    label: 'Discover',
    title: 'Discover a pickup opportunity',
    desc: 'View available pickup assignments near your locality with pickup deadline and portion size.',
    status: 'Available Assignment',
  },
  {
    id: 'accept',
    label: 'Accept',
    title: 'Accept within the 30-minute window',
    desc: 'Claim the assignment to unlock donor pickup details and recipient organisation address.',
    status: 'Volunteer Assigned',
  },
  {
    id: 'collect',
    label: 'Collect',
    title: 'Collect sealed containers',
    desc: 'Pick up the untouched, sealed surplus food from the donor and confirm pickup in AHARA.',
    status: 'Picked Up',
  },
  {
    id: 'deliver',
    label: 'Deliver',
    title: 'Deliver to the organisation',
    desc: 'Hand over the food to the recipient organisation so they can inspect and confirm delivery.',
    status: 'Delivered',
  },
];

const HOME_SECTION_IDS = [
  'hero',
  'biryani-story',
  'about-ahara',
  'food-composition',
  'how-ahara-works',
  'donate-food',
  'find-food',
  'become-volunteer',
  'verified-organisations',
  'food-safety',
  'community-impact',
  'final-cta',
];

function HomePage() {
  const prefersReduced = useReducedMotion();
  const [activeHowIndex, setActiveHowIndex] = useState(0);
  const [activeVolIndex, setActiveVolIndex] = useState(0);
  const [autoScrollEnabled, setAutoScrollEnabled] = useState(() => !prefersReduced);
  const [isUserPaused, setIsUserPaused] = useState(false);

  const isProgrammaticScrollRef = useRef(false);
  const lastAutoAdvanceRef = useRef(0);
  const resumeTimerRef = useRef(null);
  const programmaticTimerRef = useRef(null);

  const heroRef = useRef(null);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  // Detect manual user interaction to pause auto-scroll and resume from current section after inactivity
  useEffect(() => {
    if (!autoScrollEnabled || prefersReduced) return undefined;

    const pauseForInactivity = (delayMs = 7000) => {
      if (isProgrammaticScrollRef.current) return;
      setIsUserPaused(true);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);

      const activeTag = document.activeElement?.tagName;
      const inFormControl =
        activeTag === 'INPUT' ||
        activeTag === 'TEXTAREA' ||
        activeTag === 'SELECT';

      if (!inFormControl) {
        resumeTimerRef.current = setTimeout(() => {
          setIsUserPaused(false);
        }, delayMs);
      }
    };

    const onWheel = () => pauseForInactivity(7000);
    const onTouchStart = () => pauseForInactivity(7000);
    const onKeyDown = () => pauseForInactivity(7000);
    const onPointerDown = (e) => {
      if (e.target.closest?.('.auto-scroll-pill')) return;
      pauseForInactivity(7000);
    };
    const onFocusIn = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        setIsUserPaused(true);
        if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
      }
    };
    const onFocusOut = () => {
      pauseForInactivity(7000);
    };

    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, [autoScrollEnabled, prefersReduced]);

  const scrollToSectionId = useCallback((sectionId) => {
    const targetEl = document.getElementById(sectionId);
    if (!targetEl) return;

    const offset = sectionId === 'hero' || sectionId === 'biryani-story' ? 0 : 72;
    const targetTop = Math.max(0, targetEl.offsetTop - offset);

    isProgrammaticScrollRef.current = true;
    lastAutoAdvanceRef.current = performance.now();
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
    if (programmaticTimerRef.current) clearTimeout(programmaticTimerRef.current);
    programmaticTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 1400);
  }, []);

  const handleBiryaniComplete = useCallback(() => {
    if (!autoScrollEnabled || isUserPaused || prefersReduced) return;
    scrollToSectionId('about-ahara');
  }, [autoScrollEnabled, isUserPaused, prefersReduced, scrollToSectionId]);

  // Single coordinated ~3.2s timer advancing sequentially from the current section
  // (pauses on #biryani-story until all 6 stages finish and onSequenceComplete fires)
  useEffect(() => {
    if (!autoScrollEnabled || isUserPaused || prefersReduced) return undefined;

    const timer = setInterval(() => {
      if (
        isProgrammaticScrollRef.current ||
        performance.now() - lastAutoAdvanceRef.current < 2800
      ) {
        return;
      }

      const currentY = window.scrollY + 140;
      let currentIdx = 0;
      for (let i = 0; i < HOME_SECTION_IDS.length; i += 1) {
        const el = document.getElementById(HOME_SECTION_IDS[i]);
        if (el && el.offsetTop <= currentY) {
          currentIdx = i;
        }
      }

      if (HOME_SECTION_IDS[currentIdx] === 'biryani-story') {
        return;
      }

      const nextIdx = currentIdx + 1;
      if (nextIdx >= HOME_SECTION_IDS.length) {
        // Reached the final section; do not jump back to top unexpectedly
        setIsUserPaused(true);
        return;
      }

      scrollToSectionId(HOME_SECTION_IDS[nextIdx]);
    }, 3200);

    return () => {
      clearInterval(timer);
      if (programmaticTimerRef.current) clearTimeout(programmaticTimerRef.current);
    };
  }, [autoScrollEnabled, isUserPaused, prefersReduced, scrollToSectionId]);

  const activeHow = HOW_STEPS[activeHowIndex];
  const activeVol = VOLUNTEER_STEPS[activeVolIndex];

  const handleEnterBiryani = () => {
    const target = document.getElementById('biryani-story');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      {/* 1. Complete Introductory Hero Content FIRST (#173F32) */}
      <section id="hero" ref={heroRef} className="v-hero">
        <div className="container v-hero-grid">
          <div>
            <span className="eyebrow-tag eyebrow-sage">
              AHARA • Surplus Food Redistribution
            </span>
            <SplitHeadline
              as="h1"
              text="Every Meal Finds Its Way."
              highlightWords={['Finds', 'Its', 'Way.']}
            />
            <p className="v-hero-secondary-headline">Good Food. Another Table.</p>
            <p className="v-hero-lead">
              AHARA connects people with surplus, untouched, unserved food to
              verified organisations that need it — through donors and
              volunteers, completely free.
            </p>
            <div className="v-hero-actions">
              <Link to="/donate" className="btn btn-sage btn-cta-arrow">
                Donate Food <ArrowRight size={17} className="cta-arrow-icon" />
              </Link>
              <Link to="/donations" className="btn btn-outline-light">
                Find Food
              </Link>
            </div>
          </div>

          <ThreeHeroScene scrollProgress={heroScrollProgress} />
        </div>

        <div className="container v-hero-footer-bar">
          <button
            type="button"
            className="v-scroll-cue-btn"
            onClick={handleEnterBiryani}
          >
            <span>SEE THE 3D FOOD JOURNEY</span>
            <ChevronDown size={17} />
          </button>
        </div>
      </section>

      {/* 2. Interactive 3D Biryani Preparation & Surplus Transformation */}
      <PinnedSixScenes
        autoScrollActive={autoScrollEnabled && !isUserPaused}
        onSequenceComplete={handleBiryaniComplete}
      />

      {/* 3. About AHARA (#F5F0E3) */}
      <section id="about-ahara" className="section band-cream-beige">
        <div className="container v-split">
          <FadeIn>
            <span className="eyebrow-tag eyebrow-forest">About AHARA</span>
            <h2>Free surplus food redistribution, built for real communities.</h2>
          </FadeIn>
          <FadeIn delay={0.06}>
            <p>
              Households, restaurants, caterers, and events share untouched extra
              meals with verified NGOs, shelters, and care homes — zero fees.
            </p>
            <Link to="/about" className="btn btn-outline btn-sm">
              About Page
            </Link>
          </FadeIn>
        </div>
      </section>

      {/* 4. Interactive Food Composition (#D6EBDD) */}
      <section id="food-composition" className="section band-sage">
        <div className="container">
          <InteractiveFoodComposer />
        </div>
      </section>

      {/* 5. How AHARA Works (#FFFDF5) */}
      <section id="how-ahara-works" className="section band-warm-beige">
        <div className="container">
          <div className="section-header">
            <span className="section-tag">How AHARA Works</span>
            <SplitHeadline as="h2" text="Three steps from kitchen to table" />
          </div>

          <div className="interactive-how-grid">
            <div className="how-tab-list" role="tablist" aria-label="How AHARA works steps">
              {HOW_STEPS.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={activeHowIndex === index}
                  className={`how-tab-btn ${activeHowIndex === index ? 'is-selected' : ''}`}
                  onClick={() => setActiveHowIndex(index)}
                >
                  <strong>{step.title}</strong>
                  <span>{step.short}</span>
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeHow.id}
                className="how-preview-panel"
                role="tabpanel"
                initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                <span className="how-preview-meta">{activeHow.badge}</span>
                <h3 style={{ marginTop: '0.85rem' }}>{activeHow.title}</h3>
                <p>{activeHow.detail}</p>
                <Link to="/how-it-works" className="btn btn-sage btn-sm">
                  Full Workflow Guide
                </Link>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 6. Donate Food (#173F32) */}
      <section id="donate-food" className="section band-forest">
        <div className="container v-split">
          <FadeIn>
            <span className="eyebrow-tag eyebrow-sage">DONATE FOOD</span>
            <h2>Share untouched surplus meals for free.</h2>
          </FadeIn>
          <FadeIn delay={0.06}>
            <p>
              Guided 3-step listing with food details, allergens, storage needs,
              and safe pickup window.
            </p>
            <Link to="/donate" className="btn btn-sage btn-cta-arrow">
              Start a Donation <ArrowRight size={16} className="cta-arrow-icon" />
            </Link>
          </FadeIn>
        </div>
      </section>

      {/* 7. Find Available Food (#E8F5E9) */}
      <section id="find-food" className="section band-pale-green">
        <div className="container v-split">
          <FadeIn>
            <span className="eyebrow-tag eyebrow-forest">FIND FOOD</span>
            <h2>Discover available food near your organisation.</h2>
          </FadeIn>
          <FadeIn delay={0.06}>
            <p>
              Filter nearby listings by category, area, and availability. Exact
              street addresses stay hidden until claimed.
            </p>
            <Link to="/donations" className="btn btn-primary btn-cta-arrow">
              Browse Available Food{' '}
              <ArrowRight size={16} className="cta-arrow-icon" />
            </Link>
          </FadeIn>
        </div>
      </section>

      {/* 8. Become a Volunteer (#EDE5D3) */}
      <section id="become-volunteer" className="section band-light-beige">
        <div className="container v-split">
          <div>
            <span className="eyebrow-tag eyebrow-forest">VOLUNTEER</span>
            <h2>Help collect and deliver food.</h2>
            <div className="volunteer-tabs" role="tablist" aria-label="Volunteer steps">
              {VOLUNTEER_STEPS.map((step, idx) => (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={activeVolIndex === idx}
                  className={`volunteer-tab ${activeVolIndex === idx ? 'is-active' : ''}`}
                  onClick={() => setActiveVolIndex(idx)}
                >
                  {step.label}
                </button>
              ))}
            </div>
            <Link to="/register" className="btn btn-primary btn-sm">
              Register as Volunteer
            </Link>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeVol.id}
              className="volunteer-preview-box"
              role="tabpanel"
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReduced ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <span className="status-badge status-available">{activeVol.status}</span>
              <h3 style={{ marginTop: '0.75rem' }}>{activeVol.title}</h3>
              <p style={{ marginBottom: 0 }}>{activeVol.desc}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 9. Verified Organisations (#D6EBDD) */}
      <section id="verified-organisations" className="section band-sage">
        <div className="container v-split">
          <FadeIn>
            <span className="eyebrow-tag eyebrow-forest">Verified Organisations</span>
            <h2>Connect with trusted community organisations.</h2>
          </FadeIn>
          <FadeIn delay={0.06}>
            <p style={{ marginBottom: '1rem' }}>
              NGOs, orphanages, shelters, and care homes submit verification
              details for admin review before receiving full access.
            </p>
            <Link to="/register" className="btn btn-outline btn-sm">
              Register Organisation
            </Link>
          </FadeIn>
        </div>
      </section>

      {/* 10. Food Safety (#FFFDF5) */}
      <section id="food-safety" className="section band-warm-beige">
        <div className="container">
          <div className="section-header">
            <span className="section-tag">Food Safety</span>
            <h2>Only untouched, properly handled surplus food.</h2>
            <p>
              AHARA coordinates logistics and does not certify food safety.
              Recipients inspect every delivery.
            </p>
          </div>

          <div className="grid grid-2">
            <div className="card">
              <h3>Permitted</h3>
              <p style={{ marginBottom: 0 }}>
                <CheckCircle2
                  size={16}
                  color="#2E7D32"
                  style={{ verticalAlign: 'middle', marginRight: '6px' }}
                />
                Untouched, unserved food with prep time, storage, allergens, and
                deadline.
              </p>
            </div>
            <div className="card">
              <h3>Excluded</h3>
              <p style={{ marginBottom: 0 }}>
                <AlertTriangle
                  size={16}
                  color="#173F32"
                  style={{ verticalAlign: 'middle', marginRight: '6px' }}
                />
                No plate leftovers, partially eaten food, or spoiled items.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 11. Community Impact (#173F32) */}
      <section id="community-impact" className="section band-forest">
        <div className="container" style={{ textAlign: 'center', maxWidth: '680px' }}>
          <span className="eyebrow-tag eyebrow-sage">Community Impact</span>
          <h2>Donors, volunteers, and organisations sharing meals freely.</h2>
          <p style={{ marginBottom: 0 }}>
            Every meal redirected through AHARA reduces avoidable waste and
            supports local communities.
          </p>
        </div>
      </section>

      {/* 12. Final Call to Action (#F5F0E3) */}
      <section id="final-cta" className="section band-cream-beige">
        <div className="container" style={{ textAlign: 'center', maxWidth: '620px' }}>
          <h2>Ready to share or find food?</h2>
          <p>Start a donation listing or browse available demo listings.</p>
          <div className="v-hero-actions" style={{ justifyContent: 'center', marginBottom: 0 }}>
            <Link to="/donate" className="btn btn-primary btn-cta-arrow">
              Donate Food <ArrowRight size={17} className="cta-arrow-icon" />
            </Link>
            <Link to="/donations" className="btn btn-outline">
              Find Available Food
            </Link>
          </div>
        </div>
      </section>

      {!prefersReduced && (
        <button
          type="button"
          className={`auto-scroll-pill ${autoScrollEnabled && !isUserPaused ? 'is-active' : ''}`}
          aria-pressed={autoScrollEnabled && !isUserPaused}
          aria-label={
            autoScrollEnabled
              ? 'Pause automatic homepage scrolling'
              : 'Resume automatic homepage scrolling'
          }
          onClick={() => {
            setAutoScrollEnabled((prev) => {
              const next = !prev;
              if (next) setIsUserPaused(false);
              return next;
            });
          }}
        >
          {autoScrollEnabled && !isUserPaused ? (
            <>
              <Pause size={14} />
              <span>Auto-Scroll On</span>
            </>
          ) : (
            <>
              <Play size={14} />
              <span>{autoScrollEnabled ? 'Auto-Scroll Paused' : 'Auto-Scroll Off'}</span>
            </>
          )}
        </button>
      )}
    </>
  );
}

export default HomePage;
