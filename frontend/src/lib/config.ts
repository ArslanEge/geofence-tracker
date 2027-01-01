// Base URL for backend calls. By default requests go to /api on the same
// origin, which the Vite dev server proxies to the backend on
// localhost:8080 (see vite.config.ts). Set VITE_API_URL to override.
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? '/api';
