import apiClient from './client';

// apiClient đã trả về ApiResponse body ({ success, message, data }) từ interceptor,
// nên chỉ cần giữ nguyên envelope này cho RoommateScreen / CreatePostScreen / ChatScreen.
const passthrough = (promise) =>
  promise.catch((e) => {
    throw e?.response?.data || e || { message: 'Lỗi kết nối máy chủ' };
  });

// Bảng tin ở ghép (roommate posts)
export const rentalApi = {
  getRoommatePosts: (params) => passthrough(apiClient.get('/rental/posts', { params })),
  createRoommatePost: (data) => passthrough(apiClient.post('/rental/posts', data)),
  sendJoinRequest: (postId, data) =>
    passthrough(apiClient.post(`/rental/posts/${postId}/join`, data)),
};

// Hợp đồng của tôi (để chọn phòng khi đăng tin tìm bạn)
export const contractApi = {
  getMyContracts: () => passthrough(apiClient.get('/contracts/my')),
};

// Bài đăng diễn đàn + chat
export const forumApi = {
  getAllPosts: (params) => passthrough(apiClient.get('/rental/forum', { params })),
  sendMessage: (postId, data) => passthrough(apiClient.post(`/rental/forum/${postId}/messages`, data)),
  replyMessage: (postId, receiverId, data) =>
    passthrough(apiClient.post(`/rental/forum/${postId}/reply`, data, { params: { receiverId } })),
  getConversation: (postId, otherUserId) =>
    passthrough(apiClient.get(`/rental/forum/${postId}/conversation`, { params: { otherUserId } })),
  getMyAllMessages: () => passthrough(apiClient.get('/rental/forum/messages/my-all')),
  markMessageRead: (msgId) => passthrough(apiClient.put(`/rental/forum/messages/${msgId}/read`)),
};
