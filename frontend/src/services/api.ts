import axios from 'axios';

const rawApiUrl = import.meta.env.VITE_API_URL || '/api';
const isRemoteLanClient =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1';
const API_BASE = isRemoteLanClient && rawApiUrl.includes('localhost') ? '/api' : rawApiUrl;

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('safeher_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.startsWith('/login')) {
      localStorage.removeItem('safeher_token');
      localStorage.removeItem('safeher_user');
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; details?: Array<{ message: string }> } | undefined;
    if (data?.details?.length) {
      return `${data.message || 'Validation error'}: ${data.details.map((d) => d.message).join(', ')}`;
    }
    if (data?.message) return data.message;
    if (!err.response) return 'Network unavailable. You appear to be offline.';
  }
  return err instanceof Error ? err.message : fallback;
}
