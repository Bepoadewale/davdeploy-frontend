import type { ReactNode } from 'react';
import { useProgress, useRegionFinish } from '../hooks/useProgress';
import { ProgressBar } from './Progress';

interface AsyncRegionProps {
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  children: ReactNode;
  label?: string;
}

export function AsyncRegion({
  loading,
  error,
  onRetry,
  children,
  label = 'content',
}: AsyncRegionProps) {
  const progress = useProgress(loading, { finish: false });
  useRegionFinish(loading, Boolean(error));
  if (loading) {
    return (
      <div className="skeleton">
        {progress ? <ProgressBar label={`Loading ${label}…`} progress={progress} /> : null}
        <span />
        <span />
        <span />
      </div>
    );
  }
  if (error) {
    return (
      <div className="notice notice-error" role="alert">
        <div>
          <strong>We could not load {label}.</strong>
          <p>{error.message}</p>
        </div>
        <button className="button button-secondary" type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  return children;
}
