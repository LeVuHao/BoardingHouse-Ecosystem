import client from './client';
import { API_ENDPOINTS } from '../constants/config';

/**
 * 1. AUTH SERVICE API (Port 8081 via Gateway 8080)
 */
export const authApi = {
  login: (data) => client.post(API_ENDPOINTS.LOGIN, data),
  register: (data) => client.post(API_ENDPOINTS.REGISTER, data),
  getProfile: () => client.get(API_ENDPOINTS.PROFILE),
  updateProfile: (data) => client.put(API_ENDPOINTS.PROFILE, data),
  changePassword: (data) => client.post(API_ENDPOINTS.CHANGE_PASSWORD, data),
  forgotPassword: (data) => client.post('/auth/forgot-password', data),
  resetPassword: (data) => client.post('/auth/reset-password', data),
};

/**
 * 2. PROPERTY & RENTAL SERVICE API (Port 8082 via Gateway 8080)
 */
export const propertyApi = {
  searchRooms: (params) => client.get(API_ENDPOINTS.ROOMS_SEARCH, { params }),
  getRoomDetail: (id) => client.get(API_ENDPOINTS.ROOM_DETAIL(id)),
  createRentalRequest: (data) => client.post(API_ENDPOINTS.RENTAL_REQUEST, data),
  getMyRentalRequests: () => client.get(API_ENDPOINTS.MY_RENTAL_REQUESTS),
  getMyContracts: () => client.get(API_ENDPOINTS.MY_CONTRACTS),
  getContractDetail: (id) => client.get(`/contracts/${id}`),
  getForumPosts: (params) => client.get(API_ENDPOINTS.FORUM_POSTS, { params }),
  getPostReviews: (postId) => client.get(`/rental/forum/reviews/post/${postId}`),
};

/**
 * 3. FORUM & ROOMMATE SERVICE API (Port 8082 via Gateway 8080)
 */
export const forumApi = {
  getAllPosts: (params) => client.get('/rental/forum', { params }),
  getPostDetail: (id) => client.get(`/rental/forum/${id}`),
  createPost: (data) => client.post('/rental/forum', data),
  getConversation: (postId, otherUserId) =>
    client.get(`/rental/forum/${postId}/conversation`, { params: { otherUserId } }),
  sendMessage: (postId, data) => client.post(`/rental/forum/${postId}/messages`, data),
  replyMessage: (postId, receiverId, data) =>
    client.post(`/rental/forum/${postId}/reply`, data, { params: { receiverId } }),
  getMyAllMessages: () => client.get('/rental/forum/messages/my-all'),
  getUnreadCount: () => client.get('/rental/forum/messages/unread-count'),
  markMessageRead: (msgId) => client.put(`/rental/forum/messages/${msgId}/read`),
};

/**
 * 4. BILLING & PAYMENT SERVICE API (Port 8083 via Gateway 8080)
 */
export const billingApi = {
  getMyBills: () => client.get(API_ENDPOINTS.MY_BILLS),
  getBillPaymentQr: (billId) => client.get(API_ENDPOINTS.BILL_QR(billId)),
  updateBillStatus: (billId, status) =>
    client.patch(`/bills/${billId}/status`, null, { params: { status } }),
};

/**
 * 5. MAINTENANCE TICKETS API (Port 8082 via Gateway 8080)
 */
export const maintenanceApi = {
  getMyTickets: () => client.get(API_ENDPOINTS.MY_MAINTENANCE_TICKETS),
  createTicket: (data) => client.post(API_ENDPOINTS.MAINTENANCE_TICKETS, data),
  confirmResolved: (id) => client.put(API_ENDPOINTS.MAINTENANCE_CONFIRM(id)),
};

/**
 * 6. NOTIFICATION SERVICE API (Port 8084 via Gateway 8080)
 */
export const notificationApi = {
  getMyNotifications: () => client.get(API_ENDPOINTS.NOTIFICATIONS),
  getUnreadCount: () => client.get(API_ENDPOINTS.NOTIFICATIONS_UNREAD),
  markAsRead: (id) => client.put(API_ENDPOINTS.NOTIFICATION_READ(id)),
};
