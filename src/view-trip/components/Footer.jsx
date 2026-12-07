import { Compass, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

function Footer() {
  return (
    <footer className="site-footer ts-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <div className="brand footer-brand-mark">
            <span className="brand-mark">
              <Compass size={20} strokeWidth={1.8} />
            </span>
            <span>
              Trip<span>Sphere</span>
            </span>
          </div>
          <p>
            Interactive 3D atlas, non-repeating day-by-day itineraries, multi-modal transport
            comparison, weather forecasting, and local discovery in one workspace.
          </p>
          <span className="footer-trust">
            <ShieldCheck size={16} /> Built for intentional travel
          </span>
        </div>

        <div className="footer-links">
          <div>
            <b>Workspace</b>
            <Link to="/create-trip">Plan a trip</Link>
            <Link to="/my-trips">My saved trips</Link>
            <Link to="/">3D World Atlas</Link>
          </div>
          <div>
            <b>Capabilities</b>
            <Link to="/create-trip">Day-by-day routes</Link>
            <Link to="/create-trip">Flight &amp; rail compare</Link>
            <Link to="/create-trip">Neighborhood explore</Link>
          </div>
          <div>
            <b>Craft</b>
            <a href="#features">Bento workspace</a>
            <a href="#destinations">Featured corridors</a>
            <a href="#reviews">Traveller notes</a>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© 2026 TripSphere · Atlas &amp; Journey Studio</span>
        <span>All routes, fares &amp; weather fetched with live fallbacks</span>
      </div>
    </footer>
  );
}

export default Footer;
