import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

function NotFoundPage() {
  return (
    <section className="section">
      <div className="container" style={{ textAlign: 'center', maxWidth: '520px' }}>
        <span className="section-tag">404</span>
        <h1>Page Not Found</h1>
        <p>
          The page you are looking for does not exist or may have been moved.
        </p>
        <Link to="/" className="btn btn-primary">
          <ArrowLeft size={18} /> Back to Home
        </Link>
      </div>
    </section>
  );
}

export default NotFoundPage;
