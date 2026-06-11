import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      try {
        localStorage.removeItem('accessToken');
        delete apiClient.defaults.headers.common['Authorization'];
        window.dispatchEvent(new CustomEvent('auth:logout'));
      } catch (e) {}
    }
    return Promise.reject(error);
  }
);

export default apiClient;
