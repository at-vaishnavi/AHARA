import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import { Leaf, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Navbar.css';

const NAV_ITEMS = [
  { to: '/', sectionId: 'hero', label: 'Home', end: true },
  { to: '/about', sectionId: 'about-ahara', label: 'About' },
  { to: '/how-it-works', sectionId: 'how-ahara-works', label: 'How It Works' },
  { to: '/food-safety', sectionId: 'food-safety', label: 'Food Safety' },
  { to: '/donations', label: 'Find Food' },
  { to: '/contact', label: 'Contact' },
];

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeHomeSection, setActiveHomeSection] = useState('/');
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30 });

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (pathname !== '/') return undefined;

    const tracked = [
      { id: 'hero', nav: '/' },
      { id: 'about-ahara', nav: '/about' },
      { id: 'how-ahara-works', nav: '/how-it-works' },
      { id: 'food-safety', nav: '/food-safety' },
    ];

    const onScrollSpy = () => {
      const pos = window.scrollY + 160;
      let current = '/';
      for (const entry of tracked) {
        const el = document.getElementById(entry.id);
        if (el && el.offsetTop <= pos) {
          current = entry.nav;
        }
      }
      setActiveHomeSection(current);
    };

    onScrollSpy();
    window.addEventListener('scroll', onScrollSpy, { passive: true });
    return () => window.removeEventListener('scroll', onScrollSpy);
  }, [pathname]);

  const closeMenu = () => setMenuOpen(false);

  const handleNavClick = (e, item) => {
    closeMenu();
    if (pathname === '/' && item.sectionId) {
      const target = document.getElementById(item.sectionId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      navigate(item.to);
    }
  };

  return (
    <header className={`navbar ${scrolled ? 'is-scrolled' : ''}`}>
      <motion.div className="navbar-scroll-progress" style={{ scaleX }} aria-hidden="true" />
      <div className="container navbar-inner">
        <Link to="/" className="navbar-brand" onClick={closeMenu}>
          <span className="navbar-logo" aria-hidden="true">
            <Leaf size={18} strokeWidth={2.2} />
          </span>
          <span className="navbar-brand-text">
            <strong>AHARA</strong>
            <small>Every Meal Finds Its Way.</small>
          </span>
        </Link>

        <button
          type="button"
          className="navbar-toggle"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        {/* Desktop Navigation */}
        <nav className="navbar-nav-desktop" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === '/'
                ? activeHomeSection === item.to
                : item.end
                  ? pathname === item.to
                  : pathname.startsWith(item.to);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={(e) => handleNavClick(e, item)}
                className={`nav-link ${isActive ? 'is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            );
          })}

          <div className="navbar-actions">
            {isAuthenticated ? (
              <>
                {user?.role === 'donor' && (
                  <NavLink
                    to="/donor/dashboard"
                    className={({ isActive }) =>
                      `nav-link ${isActive ? 'is-active' : ''}`
                    }
                  >
                    Dashboard
                  </NavLink>
                )}
                {user?.role === 'organisation' && (
                  <NavLink
                    to="/organisation/dashboard"
                    className={({ isActive }) =>
                      `nav-link ${isActive ? 'is-active' : ''}`
                    }
                  >
                    Org Dashboard
                  </NavLink>
                )}
                {user?.role === 'volunteer' && (
                  <NavLink
                    to="/volunteer/dashboard"
                    className={({ isActive }) =>
                      `nav-link ${isActive ? 'is-active' : ''}`
                    }
                  >
                    Volunteer Dashboard
                  </NavLink>
                )}
                <button
                  type="button"
                  className="nav-login-link"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                  onClick={logout}
                  title={`Signed in as ${user?.email}`}
                >
                  <span>{user?.name}</span>
                  <LogOut size={15} />
                </button>
              </>
            ) : (
              <Link to="/login" className="nav-login-link">
                Login
              </Link>
            )}
            <Link to="/donate" className="btn btn-primary btn-sm">
              Donate Food
            </Link>
          </div>
        </nav>
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <nav className="navbar-nav-mobile" aria-label="Mobile navigation">
          <div className="container navbar-mobile-inner">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className="nav-link nav-link-mobile"
                onClick={(e) => handleNavClick(e, item)}
              >
                {item.label}
              </NavLink>
            ))}

            <div className="navbar-mobile-actions">
              {isAuthenticated ? (
                <button
                  type="button"
                  className="btn btn-outline btn-full"
                  onClick={() => {
                    logout();
                    closeMenu();
                  }}
                >
                  Logout ({user?.name})
                </button>
              ) : (
                <>
                  <Link to="/login" className="btn btn-outline btn-full" onClick={closeMenu}>
                    Login
                  </Link>
                  <Link to="/register" className="btn btn-secondary btn-full" onClick={closeMenu}>
                    Register
                  </Link>
                </>
              )}
              <Link to="/donate" className="btn btn-primary btn-full" onClick={closeMenu}>
                Donate Food
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

export default Navbar;
