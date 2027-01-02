import { Link } from 'react-router-dom';
import { ProductVisual } from '../components/ProductVisual';

export default function NotFoundPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <ProductVisual kind="history" compact />

        <h1>Page not found</h1>
        <p>It may have moved, or you may not have access.</p>
        <Link className="button button-primary" to="/">
          Return home
        </Link>
      </section>
    </main>
  );
}
