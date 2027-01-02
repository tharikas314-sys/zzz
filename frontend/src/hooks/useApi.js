import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';

// Loads data, reloads when the data changes, and offers a manual refresh.
export function useApi(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => api.subscribe(reload), [reload]);

  useEffect(() => {
    let active = true;
    loader()
      .then((data) => active && setState({ data, error: '', loading: false }))
      .catch((error) => active && setState({ data: null, error: error.message, loading: false }));
    return () => {
      active = false;
    };
  }, [...deps, tick]);

  return { ...state, reload };
}

// Runs a button action and keeps track of errors and success messages.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  const run = async (action, success) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      if (success) setMessage({ type: 'success', text: success });
      return true;
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, message, run };
}
