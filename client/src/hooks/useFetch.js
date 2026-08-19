import { useEffect, useState, useCallback } from 'react';

export default function useFetch(url, options = null) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState(null);

  const fetcher = useCallback(async (overrideUrl) => {
    const u = overrideUrl || url;
    if (!u) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(u, options || {});
      if (!res.ok) throw new Error(`Fetch error ${res.status}`);
      const json = await res.json();
      setData(json);
      return json;
    } catch (err) {
      setError(err);
      return null;
    } finally {
      setLoading(false);
    }
  }, [url, options]);

  useEffect(() => {
    if (!url) return;
    fetcher();
  }, [url, fetcher]);

  return { data, loading, error, refetch: fetcher };
}
