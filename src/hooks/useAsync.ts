import { useCallback, useEffect, useRef, useState } from 'react';

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  reload: () => void;
  /** Reload in the background: the current data stays on screen and `loading` stays false. */
  refresh: () => void;
  refreshing: boolean;
}

export function useAsync<T>(
  loader: (signal: AbortSignal) => Promise<T>,
  dependencies: unknown[],
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const quiet = useRef(false);
  const reload = useCallback(() => {
    quiet.current = false;
    setAttempt((value) => value + 1);
  }, []);
  const refresh = useCallback(() => {
    quiet.current = true;
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const background = quiet.current;
    setRefreshing(background);
    if (!background) {
      setLoading(true);
      setError(null);
    }
    quiet.current = false;
    loader(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          setData(value);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        // One failed background reload does not take good data off the screen.
        if (!controller.signal.aborted && !background) {
          setError(reason instanceof Error ? reason : new Error('Request failed.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => controller.abort();
    // Callers control reload dependencies just like useEffect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencies, attempt]);

  return { data, loading, error, reload, refresh, refreshing };
}
