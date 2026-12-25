
const BASE_URL = 'http://13.201.137.211:8080';

export const getApiUrl = (path) => {
  // Ensure path starts with /
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  // Capacitor/Android needs absolute URLs
  return `${BASE_URL}${cleanPath}`;
};
