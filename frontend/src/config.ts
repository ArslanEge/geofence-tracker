// The backend's base URL. In docker-compose it is published on localhost:8080;
// override with a VITE_API_URL env var if you run it elsewhere.
export const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';
