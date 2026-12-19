import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, HeartHandshake, Leaf, ShieldCheck } from 'lucide-react';
import { FadeIn } from '../../components/common/MotionPrimitives';
import './PublicPages.css';

function AboutPage() {
  return (
    <>
      <section className="page-banner">
        <div className="container">
          <FadeIn>
            <span className="section-tag">About AHARA</span>
            <h1>Every Meal Finds Its Way.</h1>
            <p>
              A free community platform connecting untouched surplus food with
              verified organisations.
            </p>
          </FadeIn>
        </div>
      </section>

      <section className="section" style={{ backgroundColor: 'var(--color-cream)' }}>
        <div className="container grid grid-3">
          <FadeIn delay={0}>
            <div className="card">
              <div className="icon-box">
                <Leaf size={22} />
              </div>
              <h3>Untouched Surplus Only</h3>
              <p style={{ marginBottom: 0 }}>
                For clean, unserved food from households, restaurants, caterers,
                and events.
              </p>
            </div>
          </FadeIn>

          <FadeIn delay={0.06}>
            <div className="card">
              <div className="icon-box">
                <HeartHandshake size={22} />
              </div>
              <h3>100% Free</h3>
              <p style={{ marginBottom: 0 }}>
                No selling, bidding, or payment collection is permitted.
              </p>
            </div>
          </FadeIn>

          <FadeIn delay={0.12}>
            <div className="card">
              <div className="icon-box">
                <ShieldCheck size={22} />
              </div>
              <h3>Verified Recipients</h3>
              <p style={{ marginBottom: 0 }}>
                Organisations are admin-verified and inspect every delivery.
              </p>
            </div>
          </FadeIn>
        </div>

        <div className="container" style={{ marginTop: '2.5rem', textAlign: 'center' }}>
          <ul
            className="check-list"
            style={{ maxWidth: '540px', margin: '0 auto 1.75rem', textAlign: 'left' }}
          >
            <li>
              <CheckCircle2 size={18} />
              <span>Real-time coordination between donors, organisations, and volunteers.</span>
            </li>
            <li>
              <CheckCircle2 size={18} />
              <span>AHARA coordinates logistics and does not certify food safety.</span>
            </li>
          </ul>
          <Link to="/how-it-works" className="btn btn-primary btn-cta-arrow">
            How It Works <ArrowRight size={17} className="cta-arrow-icon" />
          </Link>
        </div>
      </section>
    </>
  );
}

export default AboutPage;
