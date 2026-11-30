import { useCallback, useEffect, useState } from 'react';
import { listAllAnnouncements } from '../api/announcements.api';

/**
 * Loads all announcements visible to the current user for the given query
 * (e.g. { scope: 'mine' }). Returns loading / success / error state, a
 * `reload()` function and `setData()` for optimistic local updates.
 */
export function useAnnouncements(query = {}) {
  const queryKey = JSON.stringify(query);
  const [state, setState] = useState({ status: 'loading', data: [], error: null });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((s) => ({ ...s, status: 'loading', error: null }));
    listAllAnnouncements(JSON.parse(queryKey), controller.signal)
      .then((data) => setState({ status: 'success', data, error: null }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState((s) => ({ ...s, status: 'error', error }));
      });
    return () => controller.abort();
  }, [queryKey, reloadToken]);

  const reload = useCallback(() => setReloadToken((n) => n + 1), []);
  const setData = useCallback(
    (updater) => setState((s) => ({ ...s, data: typeof updater === 'function' ? updater(s.data) : updater })),
    [],
  );

  return { ...state, reload, setData };
}
