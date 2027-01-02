import { useEffect, useState, type ButtonHTMLAttributes, type SelectHTMLAttributes } from 'react';
import {
  FINISH_MS,
  onLoadFinished,
  usePageFinish,
  useOwnProgress,
  useProgress,
  type Progress,
  type ProgressOptions,
} from '../hooks/useProgress';

const SLOW_HINT =
  'Still working. After a quiet spell the workspace takes up to 30 seconds to wake up.';

/** A labelled 0-100% bar. The percentage is silent for screen readers, which read the bar itself. */
export function ProgressBar({
  label,
  progress,
  hint = SLOW_HINT,
}: {
  label: string;
  progress: Progress;
  /** Shown once the wait is longer than usual. */
  hint?: string | null;
}) {
  const name = label.replace(/…$/, '');
  return (
    <div className="progress">
      <div className="progress-text">
        <span role="status" aria-label={name}>
          {label}
        </span>
        <span className="progress-percent" aria-hidden="true">
          {progress.percent}%
        </span>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress.percent}
      >
        <span style={{ width: `${progress.percent}%` }} />
      </div>
      {progress.slow && hint ? <small className="progress-hint">{hint}</small> : null}
    </div>
  );
}

/** A progress bar that is there only while `active`. */
export function WaitProgress({
  active,
  label,
  hint,
  ...options
}: { active: boolean; label: string; hint?: string | null } & ProgressOptions) {
  const progress = useProgress(active, options);
  return progress ? <ProgressBar label={label} progress={progress} hint={hint} /> : null;
}

/** The wait before a whole page can be shown. */
export function PageLoading({
  label = 'Loading workspace…',
  inline = false,
}: {
  label?: string;
  inline?: boolean;
}) {
  const progress = useProgress(true, { page: true });
  usePageFinish();
  return (
    <div className={inline ? 'route-loading route-loading-inline' : 'route-loading'}>
      {progress ? <ProgressBar label={label} progress={progress} /> : null}
    </div>
  );
}

/** Shows 100% over new content for a moment, so a wait is seen to end and nothing is held back. */
export function FinishedProgress() {
  const [shown, setShown] = useState(0);
  useEffect(() => onLoadFinished(() => setShown((count) => count + 1)), []);
  useEffect(() => {
    if (!shown) return undefined;
    const timer = window.setTimeout(() => setShown(0), FINISH_MS * 2);
    return () => window.clearTimeout(timer);
  }, [shown]);
  return shown ? (
    <div className="progress-finished" aria-hidden="true">
      <span>100%</span>
    </div>
  ) : null;
}

/** What a screen reader or an agent reads for a control that is working. */
function ControlProgress({ label, progress }: { label: string; progress: Progress }) {
  return (
    <span
      className="progress-unseen"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress.percent}
    />
  );
}

/**
 * A button that starts a wait. While `busy` it is disabled; if it is the one that was pressed, it
 * also fills from 0 to 100%.
 */
export function ActionButton({
  busy,
  halfLife,
  disabled,
  className = '',
  onClick,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { busy: boolean; halfLife?: number }) {
  const { progress, mark } = useOwnProgress(busy, { halfLife });
  return (
    <>
      <button
        {...rest}
        className={progress ? `${className} is-working` : className}
        disabled={busy || disabled}
        aria-busy={progress ? true : undefined}
        onClick={(event) => {
          // Pressing Enter in a form also clicks its submit button, so this covers both.
          mark();
          onClick?.(event);
        }}
      >
        {children}
        {progress ? (
          <span className="button-progress" aria-hidden="true">
            <span className="button-progress-fill" style={{ width: `${progress.percent}%` }} />
            <span className="progress-percent">{progress.percent}%</span>
          </span>
        ) : null}
      </button>
      {progress ? <ControlProgress label="Working" progress={progress} /> : null}
    </>
  );
}

/** A select whose change is saved at once, with progress under it while that happens. */
export function ActionSelect({
  busy,
  label = 'Saving…',
  onChange,
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { busy: boolean; label?: string }) {
  const { progress, mark } = useOwnProgress(busy);
  return (
    <>
      <select
        {...rest}
        disabled={busy}
        onChange={(event) => {
          mark();
          onChange?.(event);
        }}
      >
        {children}
      </select>
      {progress ? <ProgressBar label={label} progress={progress} /> : null}
    </>
  );
}
