import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone } from 'lucide-react';
import { FadeIn } from '../../components/common/MotionPrimitives';
import './PublicPages.css';

function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const nextErrors = {};
    if (!formData.name.trim()) nextErrors.name = 'Please enter your name.';
    if (!formData.email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!formData.subject.trim()) nextErrors.subject = 'Please enter a subject.';
    if (formData.message.trim().length < 10) {
      nextErrors.message = 'Message must be at least 10 characters.';
    }
    return nextErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    // Frontend-only confirmation for Phase 1
    setSubmitted(true);
    setFormData({ name: '', email: '', subject: '', message: '' });
  };

  return (
    <>
      <section className="page-banner">
        <div className="container">
          <FadeIn>
            <span className="section-tag">Contact AHARA</span>
            <h1>Get in Touch With Us</h1>
            <p>
              Have questions about donating food, registering an organisation, or
              volunteering? Send us a message.
            </p>
          </FadeIn>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container contact-layout">
          <FadeIn>
            <div className="card">
              <h3>Platform Support</h3>
              <p>
                Reach out to the AHARA team for onboarding help, verification
                queries, or general feedback.
              </p>

              <div className="contact-info-item">
                <div className="icon-box" style={{ marginBottom: 0 }}>
                  <Mail size={20} />
                </div>
                <div>
                  <h4>Email</h4>
                  <p>support@ahara-platform.org</p>
                </div>
              </div>

              <div className="contact-info-item">
                <div className="icon-box" style={{ marginBottom: 0 }}>
                  <Phone size={20} />
                </div>
                <div>
                  <h4>Community Helpline</h4>
                  <p>Available Monday – Saturday, 9:00 AM – 6:00 PM</p>
                </div>
              </div>

              <div className="contact-info-item">
                <div className="icon-box" style={{ marginBottom: 0 }}>
                  <MapPin size={20} />
                </div>
                <div>
                  <h4>Coverage</h4>
                  <p>Connecting local donors, verified NGOs, and volunteers.</p>
                </div>
              </div>
            </div>
          </FadeIn>

          <FadeIn delay={0.1}>
            <div className="card">
              <h3>Send a Message</h3>
              {submitted && (
                <div className="alert alert-success" role="status">
                  <CheckCircle2 size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    Thank you! Your inquiry has been validated in the UI. Backend
                    message delivery will be connected in a later phase.
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate>
                <div className="form-group">
                  <label className="form-label" htmlFor="contact-name">
                    Full Name
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    className={`form-input ${errors.name ? 'form-input-error' : ''}`}
                    placeholder="Enter your full name"
                    value={formData.name}
                    onChange={handleChange}
                  />
                  {errors.name && <span className="form-error">{errors.name}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="contact-email">
                    Email Address
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    className={`form-input ${errors.email ? 'form-input-error' : ''}`}
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                  />
                  {errors.email && <span className="form-error">{errors.email}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="contact-subject">
                    Subject
                  </label>
                  <input
                    id="contact-subject"
                    name="subject"
                    type="text"
                    className={`form-input ${errors.subject ? 'form-input-error' : ''}`}
                    placeholder="How can we help?"
                    value={formData.subject}
                    onChange={handleChange}
                  />
                  {errors.subject && <span className="form-error">{errors.subject}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="contact-message">
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={4}
                    className={`form-textarea ${errors.message ? 'form-input-error' : ''}`}
                    placeholder="Write your message here..."
                    value={formData.message}
                    onChange={handleChange}
                  />
                  {errors.message && <span className="form-error">{errors.message}</span>}
                </div>

                <button type="submit" className="btn btn-primary btn-full">
                  Send Message
                </button>
              </form>
            </div>
          </FadeIn>
        </div>
      </section>
    </>
  );
}

export default ContactPage;
