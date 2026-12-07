# TÀI LIỆU KIẾN TRÚC & ĐẶC TẢ HỆ THỐNG (ĐỒNG BỘ THEO MÃ NGUỒN HIỆN TẠI)

# NỀN TẢNG QUẢN LÝ PHÒNG TRỌ, THUÊ PHÒNG & Ở GHÉP ĐA NỀN TẢNG (ROOMILY MICROSERVICES)

---

## 📖 I. MÔ TẢ TỔNG QUAN DỰ ÁN

### 1. Mục tiêu hệ thống
**Roomily** là hệ sinh thái đa nền tảng (**Web SPA React/Vite** + **Mobile App React Native Expo**) kết nối giữa **Chủ trọ** và **Người thuê phòng / Tìm bạn ở ghép**, vận hành trên kiến trúc **Microservices hướng dịch vụ (SOA / Event-Driven / Database-per-Service)**.

Hệ thống giải quyết trọn vẹn 3 bài toán thực tế:
1. **Tìm kiếm & minh bạch hóa thông tin trọ:** Lọc phòng theo khu vực, giá cả, diện tích, tiện ích; định vị bản đồ tương tác **OpenStreetMap / Leaflet** và bảng **So sánh phòng trọ & Ước tính chi phí**.
2. **Tìm người ở ghép & chống tranh chấp chỗ ở (Concurrency Control):** Chủ trọ mở chế độ tìm người ở ghép cho phòng đã có cư dân, kiểm soát sức chứa tuyệt đối bằng **Redis Distributed Lock (Redisson)**.
3. **Quản lý hợp đồng, hóa đơn linh hoạt & đối soát thanh toán:** Chủ trọ xuất hóa đơn bóc tách chi phí (tiền phòng, điện, nước, rác, wifi, phụ phí, ngày xuất/hạn nộp), tự đính kèm **ảnh mã QR cá nhân / thông tin ngân hàng** hoặc dùng **VietQR SePay Webhook**, kết nối nhanh **Zalo Chủ trọ**, kèm **Biên lai in A4**.

---

### 2. Ba Nhóm Người Dùng (3 Actors / Roles)

#### 🛡️ 1. ADMIN – Quản trị viên hệ thống
- Truy cập bảng điều khiển **Admin Dashboard** (biểu đồ thống kê Recharts).
- Duyệt/từ chối đơn đăng ký nâng cấp Chủ trọ (`landlord_registration_requests`), hoặc tạo tài khoản Chủ trọ trực tiếp.
- Kiểm duyệt bài đăng diễn đàn (`PENDING` / `APPROVED` / `REJECTED`), quản lý khu trọ & phòng, danh mục tiện ích (`amenities`), xử lý báo cáo vi phạm (`reports`), khóa/mở khóa tài khoản (`ACTIVE` / `SUSPENDED`) và theo dõi nhật ký kiểm toán (`audit_logs`).

#### 🏠 2. LANDLORD – Chủ trọ
- Đăng ký / nâng cấp tài khoản Chủ trọ (qua VietQR SePay tự động hoặc duyệt thủ công).
- Quản lý khu trọ & phòng trọ (`LandlordHub`), tạo mã phòng tự động, upload nhiều ảnh phòng, đăng bài diễn đàn cho thuê.
- Xét duyệt yêu cầu thuê phòng & ở ghép -> tự động sinh Hợp đồng (`Contract`) và ghi nhận cư dân (`Tenant`).
- Lập hóa đơn định kỳ linh hoạt (tick chọn từng khoản mục, tải ảnh mã QR cá nhân, thông tin ngân hàng STK) và xác nhận trạng thái đã thanh toán (`PAID` / `UNPAID`).
- Tiếp nhận & cập nhật tiến độ phiếu báo hỏng thiết bị (`MaintenanceTickets`).

#### 👤 3. USER – Người thuê phòng / Sinh viên
- Đăng ký / đăng nhập qua Email + BCrypt hoặc **Google OAuth2**, hỗ trợ quên/đặt lại mật khẩu qua mã OTP email.
- Sử dụng **Web hoặc Mobile App (React Native Expo)** để tìm phòng, lưu phòng yêu thích (Wishlist), nhắn tin trao đổi trực tiếp với chủ trọ trên diễn đàn, gửi yêu cầu thuê/ở ghép.
- Theo dõi hợp đồng tại cổng **"Trọ của tôi"**, xem hóa đơn chi tiết, quét mã QR / VietQR SePay, bấm **"Báo tiền qua Zalo"** tới đúng SĐT chủ trọ, in biên lai A4, gửi phiếu báo hỏng và đánh giá 5 sao sau khi đã thuê.

---

### 3. Điểm Nhấn Kỹ Thuật Hướng Dịch Vụ (SOA / Microservices)

1. **API Gateway & Service Discovery:** Toàn bộ truy vấn từ Web và Mobile đi qua cổng duy nhất **Spring Cloud Gateway (`8080`)**, phân giải định tuyến động (`lb://...`) qua **Netflix Eureka (`8761`)**, kiểm tra chữ ký JWT tại `AuthenticationFilter`, gắn header nội bộ (`X-User-Id`, `X-User-Role`, `X-User-Email`) và chặn truy cập trực tiếp các endpoint `/internal/**`.
2. **Đa giao thức dịch vụ (RESTful JSON + SOAP/WSDL):**
   - REST API chuẩn hóa theo `ApiResponse<T> { success, message, data, timestamp }`.
   - Web Service chuẩn **SOAP / WSDL XML** tại `/ws/transactions.wsdl` (`TransactionSoapEndpoint`, `WebServiceConfig`, `transactions.xsd` trong `billing-payment-service`) phục vụ tra cứu trạng thái giao dịch chuẩn hướng dịch vụ.
3. **Giao tiếp đồng bộ (OpenFeign) & bất đồng bộ (RabbitMQ):**
   - Đồng bộ giữa các service qua `@FeignClient` (`PropertyRentalClient`, `AuthClient`).
   - Bất đồng bộ qua Topic Exchange & Queue **`roomily.notifications.queue`** (`NotificationConsumer` lắng nghe các sự kiện hóa đơn, duyệt thuê, ở ghép, tin nhắn, bảo trì, hành động admin).
4. **Khóa phân tán Redisson Lock & Idempotency Webhook:**
   - Sử dụng `RLock` (`redissonClient.getLock(...)`) trong `RentalRequestService` và `JoinRequestService` chống Overbooking khi nhiều yêu cầu được duyệt đồng thời.
   - Kiểm tra chống trùng lặp giao dịch (`vnp_txn_ref`) khi nhận Webhook SePay.

---

## 🏛️ II. THIẾT KẾ KIẾN TRÚC & ĐỊNH TUYẾN HỆ THỐNG

### 1. Sơ Đồ Kiến Trúc Tổng Thể (Web + Mobile + Microservices)

```mermaid
graph TD
    subgraph Client_Layer ["Tầng Khách (Multi-Platform Clients)"]
        WEB["Web SPA (React + Vite)
Vercel / Port 5173"]
        MOB["Mobile App (React Native Expo)
Android / iOS / Web"]
    end

    subgraph Edge_Layer ["Tầng Kết Nối & Gateway"]
        CF["Cloudflare Enterprise Tunnel
(HTTPS Edge Public Endpoint)"]
        GW["Spring Cloud Gateway - Port: 8080
(JWT Auth Filter, RBAC, CORS, Routing)"]
        Discovery["Eureka Discovery Server - Port: 8761"]
    end

    subgraph Services_Layer ["Tầng Microservices (Database-per-Service)"]
        AuthSvc["Auth Service
Port: 8081 | DB: db_auth"]
        PRService["Property & Rental Service
Port: 8082 | DB: db_property_rental"]
        BPService["Billing & Payment Service
Port: 8083 | DB: db_billing_payment
(REST + SOAP /ws)"]
        NotifSvc["Notification Service
Port: 8084 | DB: db_notification"]
    end

    subgraph Infra_Layer ["Hạ Tầng Phân Tán"]
        Redis[("Redis :6379
Redisson Distributed Lock")]
        MQ[["RabbitMQ :5672
roomily.notifications.queue"]]
        SePay["SePay VietQR & Webhook"]
    end

    WEB -->|HTTPS REST| CF
    MOB -->|HTTP/HTTPS REST| CF
    CF --> GW
    GW -.-|Service Discovery| Discovery
    AuthSvc -.- Discovery
    PRService -.- Discovery
    BPService -.- Discovery
    NotifSvc -.- Discovery

    GW -->|/api/v1/auth/**| AuthSvc
    GW -->|/api/v1/properties/**, /rooms/**, /rental/**, /contracts/**, /maintenance-tickets/**, /admin/**, /amenities/**, /reports/**| PRService
    GW -->|/api/v1/bills/**, /payments/**, /ws/**| BPService
    GW -->|/api/v1/notifications/**| NotifSvc

    AuthSvc <-->|OpenFeign| PRService
    BPService -->|OpenFeign| AuthSvc
    PRService -->|OpenFeign| AuthSvc
    PRService <-->|Redisson RLock| Redis
    PRService ==>|Publish Events| MQ
    BPService ==>|Publish Events| MQ
    MQ -.->|@RabbitListener| NotifSvc
    BPService <-->|VietQR & Webhook| SePay
```

### 2. Bảng Định Tuyến Thực Tế Tại API Gateway (`api-gateway/src/main/resources/application.yml`)

| Route ID | URI Đích | Path Predicates Thực Tế | Bảo Mật tại `AuthenticationFilter` |
| :--- | :--- | :--- | :--- |
| `auth-service` | `lb://AUTH-SERVICE` | `/api/v1/auth/**` | Public: login, register, google, forgot/reset-password, landlord-request, sepay-webhook; Role `ADMIN` cho `/api/v1/auth/admin/**` |
| `property-rental-service` | `lb://PROPERTY-RENTAL-SERVICE` | `/api/v1/properties/**`, `/api/v1/rooms/**`, `/api/v1/rental/**`, `/api/v1/contracts/**`, `/api/v1/maintenance-tickets/**`, `/api/v1/admin/**`, `/api/v1/amenities/**`, `/api/v1/reports/**`, `/uploads/**` | Public `GET` cho `/rooms`, `/properties`, `/rental/forum`, `/rental/posts`, `/amenities` (trừ `/my-*`, `/requests`, `/messages`, `/conversation`); Role `ADMIN` cho `/api/v1/admin/**` |
| `billing-payment-service` | `lb://BILLING-PAYMENT-SERVICE` | `/api/v1/bills/**`, `/api/v1/payments/**`, `/ws/**` | Public cho `/api/v1/payments/sepay-webhook` và `/ws/**` (SOAP/WSDL); Private JWT cho `/api/v1/bills/**` |
| `notification-service` | `lb://NOTIFICATION-SERVICE` | `/api/v1/notifications/**` | Bắt buộc JWT Token |

---

### 3. Thiết Kế Cơ Sở Dữ Liệu Thực Tế (Database-per-Service)

#### 🗄️ 3.1. `db_auth` (`auth-service`)
- **`users`**: `id`, `email`, `password` (BCrypt, nullable với Google OAuth), `full_name`, `phone_number`, `role` (`ADMIN | LANDLORD | USER`), `status` (`ACTIVE | SUSPENDED`), `id_card_number`, `avatar_url`, `provider` (`LOCAL | GOOGLE`), `provider_id`, `email_verified`, `created_at`, `updated_at`.
- **`verification_codes`**: `id`, `user_id`, `code`, `type` (`PASSWORD_RESET`), `used`, `expires_at`, `created_at`.
- **`landlord_registration_requests`**: `id`, `full_name`, `email`, `phone_number`, `id_card_number`, `desired_password`, `amount`, `payment_code`, `payment_status` (`PENDING | PAID | CANCELLED`), `status` (`PENDING | APPROVED | REJECTED`), `admin_note`, `rejection_reason`, `channel` (`ONLINE_QR | OFFLINE_DIRECT`), `created_at`, `updated_at`.
- **`audit_logs`**: Nhật ký kiểm toán hành động (người thực hiện, action, IP, chi tiết, thời gian).

#### 🗄️ 3.2. `db_property_rental` (`property-rental-service`)
- **`properties`**, **`rooms`** (`status`, `capacity`, `current_occupants`, `@Version` optimistic lock), **`room_images`**.
- **`amenities`**: Danh mục tiện ích phòng trọ do Admin quản lý.
- **`rental_requests`**: Yêu cầu thuê phòng (`PENDING | APPROVED | REJECTED`).
- **`tenants`**: Danh sách cư dân đang cư trú (`is_staying`).
- **`contracts`**: Hợp đồng thuê trọ (`landlord_id`, `tenant_id`, `room_id`, `start_date`, `end_date`, `rental_price`, `deposit`, `status`).
- **`roommate_posts`**, **`join_requests`**: Tin tìm bạn ở ghép và đơn xin ghép phòng.
- **`forum_posts`**, **`forum_post_images`** (`image_url` kiểu `LONGTEXT`), **`forum_messages`**: Diễn đàn cho thuê trọ & hộp thư nhắn tin 2 chiều.
- **`reviews`**: Đánh giá 5 sao kèm bình luận và phản hồi của chủ trọ.
- **`maintenance_tickets`**: Phiếu báo hỏng thiết bị (`OPEN | IN_PROGRESS | RESOLVED | CLOSED`).
- **`reports`**: Báo cáo vi phạm gửi về Quản trị viên.

#### 🗄️ 3.3. `db_billing_payment` (`billing-payment-service`)
- **`bills`**: `id`, `contract_id`, `room_id`, `landlord_id`, `tenant_id`, `month_year` (`YYYY-MM`), `room_amount`, `electricity_amount`, `water_amount`, `garbage_amount`, `wifi_amount`, `other_amount`, `other_description`, `total_amount`, `status` (`UNPAID | PAID | OVERDUE`), `issue_date`, `due_date`, `bank_name`, `bank_account`, `bank_owner`, `qr_image_url` (`LONGTEXT` - ảnh QR cá nhân chủ trọ), `note`, `created_at`, `updated_at`.
- **`payment_transactions`**: Lịch sử giao dịch SePay VietQR (`vnp_txn_ref`, `user_id`, `amount`, `transaction_type`, `status`, `payment_method`), đồng thời phục vụ truy vấn qua **SOAP Endpoint `/ws/transactions.wsdl`**.

#### 🗄️ 3.4. `db_notification` (`notification-service`)
- **`notifications`**: `id`, `user_id`, `title`, `content`, `type`, `reference_id`, `is_read`, `created_at` (Frontend Web polling mỗi 20 giây qua `/api/v1/notifications/unread-count`).

---

## 👥 III. PHÂN CÔNG THÀNH VIÊN THỰC TẾ TRONG NHÓM (4 THÀNH VIÊN)

> **Lưu ý:** Nhóm thực hiện gồm **4 thành viên** (`lvh`, `vgh203`, `sxhung`, `Hoang358` theo lịch sử commit nhánh `test` của `BoardingHouse-Ecosystem`) phối hợp xuyên suốt trên 2 nền tảng Web + Mobile (Giảng viên hướng dẫn theo dõi tiến độ trên Trello).

| Thành viên (Git) | Vai trò chính | Phân hệ phụ trách chính |
| :--- | :--- | :--- |
| **Lê Vũ Hảo** (`lvh` — *Nhóm trưởng*) | Kiến trúc Microservices, Hạ tầng, Billing/SePay & Tích hợp | Eureka, API Gateway (`AuthenticationFilter`), Docker Compose, Redisson Lock & Ở ghép, RabbitMQ Exchange/Producer, SePay VietQR Webhook (Nâng cấp Chủ trọ + Gạch nợ Hóa đơn từng phần), Hóa đơn QR cá nhân & A4, SOAP/WSDL, Cổng Cư dân `MyContracts` & Đánh giá 5 sao, Bản đồ Leaflet & So sánh phòng, Deploy Vercel & Cloudflare Tunnel |
| **Võ Gia Huy** (`vgh203`) | Property/Room CRUD, Theme System & Mobile Core | Property & Room CRUD, Hợp đồng thuê phòng (`ContractController`/`Service`), Tự động sinh mã phòng, Soft delete validation, Đồng bộ GMT+7, Dockerfiles 7 services, `LandlordHub` & `LandlordBills` nền tảng, `AddressAutocomplete`, `ImageGalleryGrid` & `LightboxViewer`, Hệ thống Dark/Light Mode (49 files), Khởi tạo Mobile App Expo (`RoomListScreen`, `RoomDetailScreen`, `MyContractsScreen`) |
| **Hùng** (`sxhung`) | Auth Mở rộng, Notification, Report Moderation & Mobile Auth | Google OAuth2 & Quên/Đặt lại mật khẩu (`MailService`, `VerificationCode`), Admin Stats/User Status & `NotificationBell` (RabbitMQ listener), Cập nhật `RentalRequestService` & `LandlordRequests`, Hệ thống Báo cáo vi phạm (`ReportController`, `ReportModal`, `AdminReports`), Mobile Auth & Profile (`AuthContext`, `Login/Register`, `Profile`, `Notifications`, `MaintenanceTickets`) |
| **Hoàng** (`Hoang358`) | Admin Content, Smart Room Search & Mobile Roommate | Gateway Admin Guard & `AuditLogService`/`AdminGuard`, Admin Quản lý khu trọ (`AdminProperties`), Duyệt bài diễn đàn (`AdminForumPosts`), Quản lý Danh mục Tiện ích (`AdminAmenities` + `AmenityPicker`), Thiết kế `AdminAuditLogs`, Bộ lọc tìm phòng thông minh (`Rooms.jsx`), Mobile Ở ghép & Chat 1-1 (`RoommateScreen`, `CreatePostScreen`, `ChatScreen`) |

---

## 🧭 IV. HƯỚNG DẪN VẬN HÀNH & KỊCH BẢN DEMO MÔN HỌC

### 1. Khởi chạy hệ thống
- **Backend + Database + Tunnel:** Chạy `docker compose up -d` tại thư mục gốc (`d:\microservice`). Kiểm tra trạng thái container bằng `docker ps`, lấy link Cloudflare công khai qua `docker logs boardinghouse_tunnel`.
- **Web Frontend:** Truy cập bản production Vercel hoặc chạy `npm --prefix frontend run dev` tại `http://localhost:5173`.
- **Mobile App (React Native Expo):** Chạy `npm --prefix mobile start` rồi mở qua **Expo Go** trên điện thoại hoặc trình duyệt web (`w`). Trên màn hình Đăng nhập của Mobile có nút **Cấu hình Server API** cho phép dán nhanh link Cloudflare Tunnel hoặc IP LAN cổng `8080`.

### 2. Luồng Demo Chuẩn Hướng Dịch Vụ (End-to-End)
1. **Chứng minh Kiến trúc & Gateway (`8761` / `8080`):** Mở Eureka Dashboard (`http://localhost:8761`) cho thấy 4 services + Gateway đăng ký thành công; thử gọi endpoint `/internal/...` qua cổng `8080` để chứng minh Gateway chặn truy cập trái phép (`403 Forbidden`).
2. **Demo SOAP/WSDL Service:** Truy cập `http://localhost:8080/ws/transactions.wsdl` hiển thị XML Schema & WSDL chuẩn của `billing-payment-service`.
3. **Demo Concurrency Lock (Redisson) & Event-Driven (RabbitMQ):** Chủ trọ duyệt đơn thuê / ở ghép $\rightarrow$ kiểm soát sức chứa nguyên tử qua Redis Lock và bắn event sang `notification-service`.
4. **Demo Quy trình Hóa đơn Chủ trọ $\leftrightarrow$ Người thuê (Web + Mobile):**
   - Chủ trọ trên Web lập hóa đơn tùy chọn mục (tiền nhà, điện, nước, rác, wifi, phụ phí), tải lên ảnh QR cá nhân và gửi.
   - Người thuê mở **Web** (`/my-bills`) và **Mobile App** (tab *Hóa đơn*): Thấy ngay hóa đơn chi tiết, ảnh QR của chủ trọ, bấm **"Báo tiền qua Zalo"** tới đúng SĐT chủ trọ, và sau khi Chủ trọ bấm xác nhận **"Đã thanh toán"** trên Web, trạng thái đồng bộ tức thì sang **`PAID`** trên cả Web lẫn Mobile.
