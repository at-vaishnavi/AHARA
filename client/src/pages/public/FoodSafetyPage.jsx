import { AlertTriangle, CheckCircle2, ShieldAlert, Thermometer } from 'lucide-react';
import { FadeIn, StaggerContainer, StaggerItem } from '../../components/common/MotionPrimitives';
import './PublicPages.css';

function FoodSafetyPage() {
  return (
    <>
      <section className="page-banner">
        <div className="container">
          <FadeIn>
            <span className="section-tag">Food Safety</span>
            <h1>Untouched, Unserved Surplus Only</h1>
            <p>Safe redistribution depends on honest handling by every participant.</p>
          </FadeIn>
        </div>
      </section>

      <section className="section" style={{ backgroundColor: 'var(--color-cream)' }}>
        <div className="container">
          <FadeIn>
            <div className="alert alert-warning">
              <AlertTriangle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Notice:</strong> AHARA coordinates logistics and{' '}
                <strong>does not certify food safety</strong>. Organisations may
                inspect and reject any unsuitable donation.
              </div>
            </div>
          </FadeIn>

          <StaggerContainer className="grid grid-3">
            <StaggerItem>
              <div className="card">
                <div className="icon-box">
                  <Thermometer size={22} />
                </div>
                <h3>Donors</h3>
                <ul className="check-list">
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Only untouched, unserved surplus food.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Accurate prep time, storage &amp; allergens.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Clean, sealed food-grade containers.</span>
                  </li>
                </ul>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card">
                <div className="icon-box">
                  <ShieldAlert size={22} />
                </div>
                <h3>Organisations</h3>
                <ul className="check-list">
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Review handling details before accepting.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Inspect packaging and temperature on arrival.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Reject any spoiled or questionable items.</span>
                  </li>
                </ul>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card">
                <div className="icon-box">
                  <CheckCircle2 size={22} />
                </div>
                <h3>Volunteers</h3>
                <ul className="check-list">
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Deliver before the safe collection deadline.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Keep sealed containers upright and covered.</span>
                  </li>
                  <li>
                    <CheckCircle2 size={17} />
                    <span>Report any delay immediately.</span>
                  </li>
                </ul>
              </div>
            </StaggerItem>
          </StaggerContainer>
        </div>
      </section>
    </>
  );
}

export default FoodSafetyPage;
