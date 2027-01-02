import { useEffect, useRef } from 'react';
import { WaitProgress } from '../components/Progress';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { afterSignIn } from '../auth/pendingApproval';
import { ProductVisual } from '../components/ProductVisual';

export default function AuthCallbackPage() {
  const { profile, error, completeCallback } = useAuth();
  const started = useRef(false);
  useEffect(() => {
    if (!profile && !started.current) {
      started.current = true;
      void completeCallback();
    }
  }, [completeCallback, profile]);
  if (profile) return <Navigate to={afterSignIn()} replace />;
  return (
    <main className="auth-page">
      <section className="auth-card">
        <ProductVisual kind="connections" compact />
        <p className="eyebrow">Identity callback</p>
        <h1>{error ? 'Sign-in could not be completed.' : 'Completing secure sign-in…'}</h1>
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          <WaitProgress active page label="Verifying identity and workspace access…" />
        )}
        {error ? (
          <a className="button button-secondary" href="/login">
            Return to sign in
          </a>
        ) : null}
      </section>
    </main>
  );
}
