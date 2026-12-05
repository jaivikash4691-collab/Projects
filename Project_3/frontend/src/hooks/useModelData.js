import { useCallback, useEffect, useState } from 'react';
import { checkHealth, extractApiError, fetchModelInfo, fetchModelMetrics } from '@/services/api';

export function useModelData() {
  const [health, setHealth] = useState(null);
  const [metrics, setMetrics] = useState(null);
  const [modelInfo, setModelInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [h, m, info] = await Promise.all([
        checkHealth(),
        fetchModelMetrics(),
        fetchModelInfo(),
      ]);
      setHealth(h);
      setMetrics(m);
      setModelInfo(info);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([checkHealth(), fetchModelMetrics(), fetchModelInfo()])
      .then(([h, m, info]) => {
        if (!active) return;
        setHealth(h);
        setMetrics(m);
        setModelInfo(info);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { health, metrics, modelInfo, loading, error, refresh };
}
