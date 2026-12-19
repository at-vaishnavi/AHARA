import { Link } from 'react-router-dom';
import { HeartHandshake, Leaf } from 'lucide-react';
import './Footer.css';

function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand-col">
          <Link to="/" className="footer-brand">
            <span className="footer-logo">
              <Leaf size={18} />
            </span>
            <strong>AHARA</strong>
          </Link>
          <p className="footer-tagline">Every Meal Finds Its Way.</p>
          <p className="footer-desc">
            Free community surplus food redistribution connecting donors,
            verified organisations, and volunteers.
          </p>
        </div>

        <div>
          <h4>Explore</h4>
          <ul className="footer-links">
            <li><Link to="/">Home</Link></li>
            <li><Link to="/about">About</Link></li>
            <li><Link to="/how-it-works">How It Works</Link></li>
            <li><Link to="/food-safety">Food Safety</Link></li>
          </ul>
        </div>

        <div>
          <h4>Get Started</h4>
          <ul className="footer-links">
            <li><Link to="/donate">Donate Food</Link></li>
            <li><Link to="/donations">Find Food</Link></li>
            <li><Link to="/register">Volunteer</Link></li>
            <li><Link to="/contact">Contact</Link></li>
          </ul>
        </div>

        <div>
          <h4>Free Pledge</h4>
          <div className="footer-pledge">
            <HeartHandshake size={20} />
            <p>
              100% free. Untouched, unserved surplus food only.
            </p>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <span>&copy; {currentYear} AHARA.</span>
          <span>Every Meal Finds Its Way.</span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
