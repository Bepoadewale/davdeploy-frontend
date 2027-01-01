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
        <nav className="ac3-footer-nav" aria-label="Company">
          <Link to="/team">Team</Link>
          <Link to="/about">About Us</Link>
          <Link to="/blog">Blog</Link>
          <a href="mailto:support@davdeploy.tech">Contact Us</a>
        </nav>
        <nav className="ac3-footer-nav ac3-footer-info-nav" aria-label="Customer information">
          <Link to="/security">Security</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/acceptable-use">Acceptable use</Link>
          <Link to="/subprocessors">Subprocessors</Link>
          <Link to="/pricing">Pricing</Link>
          <Link to="/disconnect">Disconnect</Link>
          <Link to="/faq">FAQ</Link>
          <Link to="/support">Support</Link>
          <Link to="/status">Status</Link>
        </nav>
      </div>
      <Link className="ac3-footer-sign-in" to="/overview">
        Workspace sign in
      </Link>
    </footer>
  );
}
