import { Link } from 'react-router-dom';
import { ArrowRight, Clock, MapPin, MessageSquare, Truck } from 'lucide-react';
import { FadeIn, StaggerContainer, StaggerItem } from '../../components/common/MotionPrimitives';
import './PublicPages.css';

function HowItWorksPage() {
  return (
    <>
      <section className="page-banner">
        <div className="container">
          <FadeIn>
            <span className="section-tag">How It Works</span>
            <h1>From Surplus to Shared Meal</h1>
            <p>Clear, accountable coordination from listing to delivery.</p>
          </FadeIn>
        </div>
      </section>

      <section className="section" style={{ backgroundColor: 'var(--color-cream)' }}>
        <div className="container">
          <StaggerContainer className="grid grid-3">
            <StaggerItem>
              <div className="card">
                <span className="step-number">01</span>
                <h3>List Surplus Food</h3>
                <p style={{ marginBottom: 0 }}>
                  Donor shares portions, prep time, storage, allergens, and
                  collection deadline.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card">
                <span className="step-number">02</span>
                <h3>Select Organisation</h3>
                <p style={{ marginBottom: 0 }}>
                  Donor chooses a nearby admin-verified recipient organisation.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card">
                <span className="step-number">03</span>
                <h3>Organisation Accepts</h3>
                <p style={{ marginBottom: 0 }}>
                  Recipient reviews handling details and accepts or declines.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card">
                <span className="step-number">04</span>
                <h3>30-Min Volunteer Window</h3>
                <p style={{ marginBottom: 0 }}>
                  Volunteers have 30 minutes to claim the pickup assignment.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card">
                <span className="step-number">05</span>
                <h3>Self-Delivery Fallback</h3>
                <p style={{ marginBottom: 0 }}>
                  If no volunteer accepts within 30 minutes, the donor can
                  self-deliver.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card">
                <span className="step-number">06</span>
                <h3>Confirm Delivery</h3>
                <p style={{ marginBottom: 0 }}>
                  Organisation inspects the food and confirms completion.
                </p>
              </div>
            </StaggerItem>
          </StaggerContainer>
        </div>
      </section>

      <section className="section" style={{ backgroundColor: 'var(--color-mint)' }}>
        <div className="container grid grid-2">
          <div className="card">
            <div className="icon-box">
              <Clock size={22} />
            </div>
            <h4>Safe Collection Deadline First</h4>
            <p style={{ marginBottom: 0 }}>
              The 30-minute volunteer window is a timer, not a safety guarantee.
              Expired listings cannot be assigned.
            </p>
          </div>

          <div className="card">
            <div className="icon-box">
              <MessageSquare size={22} />
            </div>
            <h4>Direct Messaging &amp; Alerts</h4>
            <p style={{ marginBottom: 0 }}>
              Participants receive updates and can coordinate pickup directly.
            </p>
          </div>

          <div className="card">
            <div className="icon-box">
              <MapPin size={22} />
            </div>
            <h4>Verified Locations Only</h4>
            <p style={{ marginBottom: 0 }}>
              Displays only registered, verified recipient organisations.
            </p>
          </div>

          <div className="card">
            <div className="icon-box">
              <Truck size={22} />
            </div>
            <h4>Missed Pickup Recovery</h4>
            <p style={{ marginBottom: 0 }}>
              Missed pickups can be reported and re-queued if still within the
              safe deadline.
            </p>
          </div>
        </div>

        <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
          <Link to="/register" className="btn btn-primary btn-cta-arrow">
            Get Started <ArrowRight size={17} className="cta-arrow-icon" />
          </Link>
        </div>
      </section>
    </>
  );
}

export default HowItWorksPage;
