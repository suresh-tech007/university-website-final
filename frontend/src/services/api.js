import axios from 'axios';

export const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 60000,
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    if (!config || !response || response.status !== 401 || config._retry) return Promise.reject(error);
    const url = config.url || '';

    // Student portal requests have their own cookie and no refresh flow.
    if (url.startsWith('/student/')) {
      if (url !== '/student/login') window.dispatchEvent(new Event('wbbvet:student-expired'));
      return Promise.reject(error);
    }
    // Auth endpoints (login, refresh, me) must not trigger refresh loops.
    if (url.startsWith('/auth/') || url.startsWith('/public/')) {
      return Promise.reject(error);
    }

    config._retry = true;
    try {
      await axios.post(`${API_BASE}/auth/refresh`, {}, { withCredentials: true });
      return api(config);
    } catch {
      window.dispatchEvent(new Event('wbbvet:admin-expired'));
      return Promise.reject(error);
    }
  }
);

export default api;
