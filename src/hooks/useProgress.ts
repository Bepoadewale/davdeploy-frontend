import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * How far along a wait probably is, from 0 to 99.
 *
 * The API does not say how long a request will take, so this is an estimate: it reads 50% after
 * `halfLife` seconds, keeps moving for as long as the wait lasts, and never claims to be done.
 * Only the real response makes it 100%.
 */
export function estimateProgress(elapsedMs: number, halfLife: number): number {
  const seconds = Math.max(0, elapsedMs) / 1000;
  return Math.min(99, Math.floor((100 * seconds) / (seconds + halfLife)));
}

export interface ProgressOptions {
  /** Seconds after which the estimate reads half way. Use the usual length of the wait. */
  halfLife?: number;
  /** When the work really started, for jobs that were running before this page opened. */
  startedAt?: number;
  /** The share of the whole that this step covers, when the work has known steps. */
  from?: number;
  to?: number;
  /** Carry on from the previous full-page wait, so sign-in reads as one wait and not several. */
  page?: boolean;
  /** Show 100% briefly once the wait ends. */
  finish?: boolean;
}

export interface Progress {
  percent: number;
  /** The wait is longer than usual. */
  slow: boolean;
}

const TICK_MS = 200;
const SLOW_MS = 5_000;
/** A shorter wait than this ends without showing 100%, which would only flash. */
const FINISH_AFTER_MS = 400;
export const FINISH_MS = 350;
const PAGE_GAP_MS = 1_000;

const pageWait = { startedAt: 0, lastSeen: Number.NEGATIVE_INFINITY };

function pageStart(now: number): number {
  if (now - pageWait.lastSeen > PAGE_GAP_MS) pageWait.startedAt = now;
  pageWait.lastSeen = now;
  return pageWait.startedAt;
}

/** The progress of a wait while `active`, and null when there is nothing to show. */
export function useProgress(
  active: boolean,
  {
    halfLife = 3,
    startedAt,
    from = 0,
    to = 100,
    page = false,
    finish = true,
  }: ProgressOptions = {},
): Progress | null {
  const [progress, setProgress] = useState<Progress | null>(null);

  useLayoutEffect(() => {
    if (!active) return undefined;
    const shownAt = Date.now();
    const start = startedAt ?? (page ? pageStart(shownAt) : shownAt);
    const tick = () => {
      const now = Date.now();
      if (page) pageWait.lastSeen = now;
      setProgress({
        percent: Math.floor(from + ((to - from) * estimateProgress(now - start, halfLife)) / 100),
        slow: now - shownAt >= SLOW_MS,
      });
    };
    tick();
    const timer = window.setInterval(tick, TICK_MS);
    return () => {
      window.clearInterval(timer);
      const now = Date.now();
      if (page) pageWait.lastSeen = now;
      setProgress(
        finish && now - shownAt >= FINISH_AFTER_MS ? { percent: 100, slow: false } : null,
      );
    };
  }, [active, finish, from, halfLife, page, startedAt, to]);

  const finished = !active && progress?.percent === 100;
  useLayoutEffect(() => {
    if (!finished) return undefined;
    const timer = window.setTimeout(() => setProgress(null), FINISH_MS);
    return () => window.clearTimeout(timer);
  }, [finished]);

  if (active) return progress ?? { percent: from, slow: false };
  return finished ? progress : null;
}

/**
 * The progress of a wait that this control started.
 *
 * Controls on a page often share one `busy` flag. Call `mark` when this one is used: only it then
 * shows progress, and the others are just disabled.
 */
export function useOwnProgress(
  busy: boolean,
  options?: ProgressOptions,
): { progress: Progress | null; mark: () => void } {
  const usedAt = useRef(Number.NEGATIVE_INFINITY);
  const [mine, setMine] = useState(false);
  const mark = useCallback(() => {
    usedAt.current = Date.now();
  }, []);
  useLayoutEffect(() => {
    setMine(busy && Date.now() - usedAt.current < 1_000);
  }, [busy]);
  return { progress: useProgress(busy && mine, options), mark };
}

type Listener = () => void;
const finishListeners = new Set<Listener>();
let pageFinish: number | undefined;

function announceFinish() {
  finishListeners.forEach((listener) => listener());
}

/** Call `listener` whenever a page or a region has finished loading. */
export function onLoadFinished(listener: Listener): () => void {
  finishListeners.add(listener);
  return () => finishListeners.delete(listener);
}

/** Report the end of this page wait, unless another page wait follows at once. */
export function usePageFinish() {
  useEffect(() => {
    window.clearTimeout(pageFinish);
    return () => {
      if (Date.now() - pageWait.startedAt < FINISH_AFTER_MS) return;
      window.clearTimeout(pageFinish);
      pageFinish = window.setTimeout(announceFinish, 100);
    };
  }, []);
}

/** Report the end of a region's loading, if it worked and took long enough to notice. */
export function useRegionFinish(loading: boolean, failed: boolean) {
  const loadingSince = useRef<number | null>(null);
  useEffect(() => {
    if (loading) {
      loadingSince.current ??= Date.now();
      return;
    }
    const since = loadingSince.current;
    loadingSince.current = null;
    if (since !== null && !failed && Date.now() - since >= FINISH_AFTER_MS) announceFinish();
  }, [failed, loading]);
}
