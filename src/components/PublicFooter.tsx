import { Link } from 'react-router-dom';
import BrandMark from './BrandMark';

export default function PublicFooter() {
  return (
    <footer className="ac3-footer" aria-label="Public site navigation">
      <Link className="ac3-brand" to="/" aria-label="DavDeploy home">
        <BrandMark />
        <span>DavDeploy</span>
      </Link>
      <div className="ac3-footer-links">
        <nav className="ac3-footer-nav" aria-labelledby="footer-product">
          <p id="footer-product">Product</p>
          <Link to="/pricing">Pricing</Link>
          <Link to="/security">Security</Link>
          <Link to="/status">Status</Link>
          <Link to="/faq">FAQ</Link>
        </nav>
        <nav className="ac3-footer-nav" aria-labelledby="footer-company">
          <p id="footer-company">Company</p>
          <Link to="/about">About Us</Link>
          <Link to="/team">Team</Link>
          <Link to="/blog">Blog</Link>
          <a href="mailto:support@davdeploy.tech">Contact Us</a>
        </nav>
        <nav className="ac3-footer-nav" aria-labelledby="footer-help">
          <p id="footer-help">Help</p>
          <Link to="/support">Support</Link>
          <Link to="/disconnect">Disconnect</Link>
        </nav>
        <nav className="ac3-footer-nav" aria-labelledby="footer-legal">
          <p id="footer-legal">Legal</p>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/acceptable-use">Acceptable use</Link>
          <Link to="/subprocessors">Subprocessors</Link>
        </nav>
      </div>
      <Link className="ac3-footer-sign-in" to="/overview">
        Workspace sign in
      </Link>
    </footer>
  );
}
