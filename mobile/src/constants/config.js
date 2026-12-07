import { NativeModules, Platform } from 'react-native';

/**
 * CẤU HÌNH KẾT NỐI MẠNG CHO ROOMILY MOBILE
 * 1) Nếu đang bật Cloudflare Tunnel / Backend Public, dán link vào PUBLIC_API_URL (vd: 'https://xxx.trycloudflare.com/api/v1').
 * 2) Nếu để trống PUBLIC_API_URL, App sẽ tự nhận diện IP máy tính đang chạy Metro / Expo Go hoặc dùng localhost (Web) / 10.0.2.2 (Android Emulator).
 */
export const PUBLIC_API_URL = '';
export const DEV_LAN_IP = '192.168.1.2';
export const API_PORT = 8080;

function detectDevHostIp() {
  try {
    const scriptURL = NativeModules?.SourceCode?.scriptURL;
    if (scriptURL && typeof scriptURL === 'string') {
      const match = scriptURL.match(/^https?:\/\/([^/:]+)(?::\d+)?/);
      if (match && match[1]) {
        return match[1];
      }
    }
  } catch {
    // Bỏ qua nếu môi trường không có SourceCode
  }

  if (Platform.OS === 'web') return 'localhost';
  if (Platform.OS === 'android') return DEV_LAN_IP || '10.0.2.2';
  return DEV_LAN_IP || 'localhost';
}

const detectedHost = detectDevHostIp();

export const DEFAULT_BASE_URL = PUBLIC_API_URL
  ? PUBLIC_API_URL.replace(/\/+$/, '')
  : `http://${detectedHost}:${API_PORT}/api/v1`;

let runtimeBaseUrl = DEFAULT_BASE_URL;

export const getApiBaseUrl = () => runtimeBaseUrl;

export const setApiBaseUrl = (nextUrl) => {
  if (!nextUrl || !nextUrl.trim()) {
    runtimeBaseUrl = DEFAULT_BASE_URL;
    return runtimeBaseUrl;
  }
  const clean = nextUrl.trim().replace(/\/+$/, '');
  runtimeBaseUrl = clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`;
  return runtimeBaseUrl;
};

export const HOST = `http://${detectedHost}:${API_PORT}`;
export const BASE_URL = DEFAULT_BASE_URL;

export const CONFIG = {
  API_BASE_URL: DEFAULT_BASE_URL,
  TIMEOUT: 12000,
};

export const API_ENDPOINTS = {
  ROOMS: '/rooms',
  ROOMS_SEARCH: '/rooms/search',
  ROOM_DETAIL: (id) => `/rooms/${id}`,
  RENTAL_REQUEST: '/rental/requests',
  MY_RENTAL_REQUESTS: '/rental/requests/my-requests',
  MY_CONTRACTS: '/contracts/my',

  MY_BILLS: '/bills/my-bills',
  BILL_QR: (billId) => `/bills/${billId}/qr`,

  FORUM_POSTS: '/rental/forum',
  FORUM_MESSAGES: (postId) => `/rental/forum/${postId}/messages`,

  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  PROFILE: '/auth/profile',
  CHANGE_PASSWORD: '/auth/change-password',

  NOTIFICATIONS: '/notifications',
  NOTIFICATIONS_UNREAD: '/notifications/unread-count',
  NOTIFICATION_READ: (id) => `/notifications/${id}/read`,

  MAINTENANCE_TICKETS: '/maintenance-tickets',
  MY_MAINTENANCE_TICKETS: '/maintenance-tickets/my-tickets',
  MAINTENANCE_DETAIL: (id) => `/maintenance-tickets/${id}`,
  MAINTENANCE_CONFIRM: (id) => `/maintenance-tickets/${id}/confirm`,
};
