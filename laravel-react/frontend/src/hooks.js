import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './api/client.js';

/** Memuat data dari API. fn harus mengembalikan Promise. */
export function useAsync(fn, deps = []) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const run = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await fn();
      setState({ loading: false, data, error: null });
    } catch (e) {
      setState({ loading: false, data: null, error: e });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    run();
  }, [run]);
  return { ...state, reload: run, setData: (data) => setState((s) => ({ ...s, data })) };
}

export function errorText(e) {
  if (e instanceof ApiError) return e.message;
  return 'Terjadi kesalahan. Coba lagi.';
}
