import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { subscribeToRefresh } from '../db/client';

export interface UseLiveQueryResult<T> {
  data: T | undefined;
  /** True only until the first fetch settles — never set back to true on refocus/refresh, so the UI doesn't flash a spinner every time. */
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

// Centralizes the fetch-on-mount + fetch-on-focus + fetch-on-global-refresh +
// loading/error state boilerplate that used to be duplicated in Dashboard,
// MemberList, ExpenseList, and ReportsView (each reimplementing its own
// useState + useFocusEffect + subscribeToRefresh trio).
//
// `fetcher` should be wrapped in useCallback by the caller with whatever
// dependencies it actually reads (e.g. a memberId route param) — the same
// way you'd memoize a fetch function for a plain useEffect. Passing a new
// function identity every render re-subscribes but does not loop, since the
// effects below key off `fetcher` itself.
export function useLiveQuery<T>(fetcher: () => Promise<T>): UseLiveQueryResult<T> {
  const [data, setData] = useState<T>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const run = useCallback(async () => {
    try {
      const result = await fetcher();
      setData(result);
      setError(null);
    } catch (err) {
      console.error('useLiveQuery fetch failed:', err);
      setError(err instanceof Error ? err : new Error('Failed to load data'));
    } finally {
      setLoading(false);
    }
  }, [fetcher]);

  useFocusEffect(
    useCallback(() => {
      run();
    }, [run])
  );

  useEffect(() => {
    const unsubscribe = subscribeToRefresh(() => { run(); });
    return unsubscribe;
  }, [run]);

  return { data, loading, error, refetch: run };
}
