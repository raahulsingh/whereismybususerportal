import { useState, useEffect } from 'react';
import { getApiUrl } from '../apiConfig';

/**
 * Persists the authenticated user across page refreshes via localStorage.
 * @returns {{ user: object|null, setUser: Function, loading: boolean }}
 */
export function useAuth() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('bus_token')));

  useEffect(() => {
    const token = localStorage.getItem('bus_token');
    if (!token) return;

    let active = true;
    fetch(getApiUrl('/api/auth/me'), {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (active && d && !d.error) setUser(d); })
      .catch(() => { })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, []);

  return { user, setUser, loading };
}
