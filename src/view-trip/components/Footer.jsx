import { ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import BrandLogo from '@/components/custom/BrandLogo';

function Footer() {
  return (
    <footer className="site-footer ts-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <div className="brand footer-brand-mark">
            <BrandLogo size={36} darkText />
          </div>
          <p>
            Interactive 3D atlas, non-repeating day-by-day itineraries, multi-modal transport
            comparison, weather forecasting, and verified travel guides in one workspace.
          </p>
          <span className="footer-trust">
            <ShieldCheck size={16} aria-hidden="true" /> Built for intentional travel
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
            <Link to="/create-trip">Destination travel guide</Link>
          </div>
          <div>
            <b>Craft</b>
            <a href="#features">Studio comparison</a>
            <a href="#destinations">Featured corridors</a>
            <a href="#reviews">Traveller notes</a>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© 2026 TripSphere · Atlas &amp; Journey Studio</span>
        <span>Verified data separated cleanly from AI guidance</span>
      </div>
    </footer>
  );
}

export default Footer;
