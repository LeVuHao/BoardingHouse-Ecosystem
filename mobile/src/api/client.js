import axios from 'axios';
import { CONFIG, getApiBaseUrl, setApiBaseUrl } from '../constants/config';
import storage from '../utils/storage';

const client = axios.create({
  baseURL: CONFIG.API_BASE_URL,
  timeout: CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

export const initApiUrlFromStorage = async () => {
  const saved = await storage.getApiUrl();
  if (saved) {
    const resolved = setApiBaseUrl(saved);
    client.defaults.baseURL = resolved;
  }
};

export const updateClientBaseUrl = async (url) => {
  const resolved = setApiBaseUrl(url);
  client.defaults.baseURL = resolved;
  if (url && url.trim()) {
    await storage.setApiUrl(resolved);
  } else {
    await storage.removeApiUrl();
  }
  return resolved;
};

// Tự động gán JWT Token và baseURL động vào mọi request
client.interceptors.request.use(
  async (config) => {
    config.baseURL = getApiBaseUrl();
    const token = await storage.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let unauthorizedHandler = null;

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
};

// Chuẩn hóa phản hồi từ API Gateway
client.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    if (error.response && error.response.status === 401) {
      await storage.clearAll();
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }
    const message =
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED' ? 'Quá thời gian kết nối máy chủ' : error.message) ||
      'Không thể kết nối máy chủ Backend';
    return Promise.reject({
      ...(error.response?.data || {}),
      message,
      status: error.response?.status,
    });
  }
);

export default client;
