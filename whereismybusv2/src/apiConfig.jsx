
const BASE_URL = '';

export const getApiUrl = (path) => {
  // Ensure path starts with /
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  // Capacitor/Android needs absolute URLs
  return `${BASE_URL}${cleanPath}`;
};
