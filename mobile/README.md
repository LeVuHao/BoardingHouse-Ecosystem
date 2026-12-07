# 📱 Roomily Mobile App (React Native & Expo)

Ứng dụng di động dành cho hệ sinh thái **Roomily - Nền tảng Tìm kiếm Phòng trọ & Kết nối Bạn ở ghép**.

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Thử Nhanh

### 1. Yêu cầu môi trường
- Đã cài đặt **Node.js 18+**
- Cài sẵn ứng dụng **Expo Go** trên điện thoại (Tải miễn phí trên CH Play hoặc App Store)

### 2. Cài đặt Dependencies
Mở Terminal tại thư mục `mobile`:
```bash
cd mobile
npm install
```

### 3. Cấu hình IP Máy Chủ (RẤT QUAN TRỌNG)
Vì Mobile App chạy trên điện thoại hoặc máy ảo, `localhost` chính là cái điện thoại của bạn, không phải máy tính chạy backend. Do đó cần trỏ về IP mạng LAN của máy tính:
1. Mở PowerShell / CMD trên máy tính, gõ:
   ```cmd
   ipconfig
   ```
2. Tìm dòng **IPv4 Address** (ví dụ: `192.168.1.15`).
3. Mở file [src/constants/config.js](file:///d:/microservice/mobile/src/constants/config.js), đổi giá trị `DEV_LAN_IP` thành IP vừa tìm được.
4. Đảm bảo điện thoại và máy tính đang bắt **chung một mạng Wi-Fi**.

### 4. Khởi chạy Ứng dụng
```bash
npm start
```
Terminal sẽ hiện ra một **Mã QR**:
- **Android:** Mở ứng dụng **Expo Go**, bấm *"Scan QR code"* và quét mã.
- **iOS:** Mở ứng dụng **Camera** mặc định, quét mã và bấm mở trên Expo Go.

---

## 📂 Cấu Trúc Thư Mục `mobile/src`
```
src/
├── api/             # Gọi API Spring Cloud Gateway (8080)
│   ├── client.js    # Axios instance tự gắn Bearer Token
│   └── index.js     # Auth, Property, Rental, Forum, Billing APIs
├── context/         # AuthContext quản lý đăng nhập & Token
├── navigation/      # React Navigation (Auth Stack & Bottom Tabs)
├── screens/         # Màn hình ứng dụng
│   ├── auth/        # Đăng nhập, Đăng ký [Phụ trách: Hảo]
│   ├── rooms/       # Danh sách & Chi tiết phòng trọ [Phụ trách: Huy]
│   ├── forum/       # Bài đăng tìm bạn ở ghép [Phụ trách: Hoàng]
│   ├── billing/     # Quản lý hóa đơn & VietQR [Phụ trách: Hùng]
│   └── profile/     # Hồ sơ cá nhân & Đăng xuất [Phụ trách: Hảo]
├── components/      # UI components tái sử dụng (Button, Input, RoomCard)
├── constants/       # Config IP, Theme màu sắc chuẩn
└── utils/           # AsyncStorage helper
```
