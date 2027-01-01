# 🏠 Roomily - Nền Tảng Kết Nối Thuê Phòng Trọ, Tìm Người Ở Ghép & Quản Lý Cư Dân (SOA / Microservices)

[![Java](https://img.shields.io/badge/Java-17%2B-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.2.3-6DB33F?style=for-the-badge&logo=spring-boot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Spring Cloud](https://img.shields.io/badge/Spring_Cloud-2023.0.0-6DB33F?style=for-the-badge&logo=spring&logoColor=white)](https://spring.io/projects/spring-cloud)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8.2-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=for-the-badge&logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Redis](https://img.shields.io/badge/Redis-7.0-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![RabbitMQ](https://img.shields.io/badge/RabbitMQ-3.12-FF6600?style=for-the-badge&logo=rabbitmq&logoColor=white)](https://www.rabbitmq.com/)
[![Docker](https://img.shields.io/badge/Docker-Enabled-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Deployed-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)

> **Roomily (`BoardingHouse-Ecosystem`)** là nền tảng kết nối thuê phòng trọ, quản lý cư dân và tìm người ở ghép đa nền tảng (Web & Mobile) xây dựng theo **Kiến trúc hướng dịch vụ (SOA)** và **Microservices (Database-per-Service)**. Hệ thống kết hợp đồng bộ ba phong cách tích hợp dịch vụ gồm **RESTful API** qua **Spring Cloud Gateway**, **Web Service chuẩn SOAP/WSDL (`/ws/transactions.wsdl`)**, và **Event-Driven Architecture** qua **RabbitMQ (`roomily.events`)**; hỗ trợ đầy đủ 3 định dạng trao đổi dữ liệu (**JSON**, **XML**, **`text/plain`**), chuẩn hóa **`MessageCode` & HTTP Status Code (`200/201/400/401/403/404/409/500`)**; đồng thời giải quyết bài toán tương tranh chống Overbooking bằng **Redisson Distributed Lock** kết hợp `@Version` và đối soát thanh toán **VietQR SePay Webhook** bảo đảm tính **Idempotency**.

---

## 📑 Mục Lục

1. [Tổng Quan Nghiệp Vụ & Vai Trò Người Dùng](#-1-tổng-quan-nghiệp-vụ--vai-trò-người-dùng)
2. [Kiến Trúc Hệ Thống (SOA / Microservices)](#-2-kiến-trúc-hệ-thống-soa--microservices)
3. [Danh Sách Microservices & Hạ Tầng](#-3-danh-sách-microservices--hạ-tầng)
4. [Chi Tiết Nghiệp Vụ & Thiết Kế Phân Tán](#-4-chi-tiết-nghiệp-vụ--thiết-kế-phân-tán)
   - [4.1. Xác thực & Phân quyền (Auth, JWT, OAuth2 & Audit Log)](#41-xác-thực--phân-quyền-auth-jwt-oauth2--audit-log)
   - [4.2. Quản lý Khu trọ, Tìm kiếm & Bản đồ Leaflet](#42-quản-lý-khu-trọ-tìm-kiếm--bản-đồ-leaflet)
   - [4.3. Tìm Người Ở Ghép & Khóa Phân Tán Redisson](#43-tìm-người-ở-ghép--khóa-phân-tán-redisson)
   - [4.4. Diễn đàn Kiểm duyệt, Nhắn tin, Báo cáo & Báo hỏng](#44-diễn-đàn-kiểm-duyệt-nhắn-tin-báo-cáo--báo-hỏng)
   - [4.5. Hóa Đơn, Thanh Toán SePay Webhook & Dịch Vụ SOAP/WSDL](#45-hóa-đơn-thanh-toán-sepay-webhook--dịch-vụ-soapwsdl)
   - [4.6. Kiến Trúc Hướng Sự Kiện (RabbitMQ)](#46-kiến-trúc-hướng-sự-kiện-rabbitmq)
5. [Thiết Kế Cơ Sở Dữ Liệu (Database-per-Service)](#-5-thiết-kế-cơ-sở-dữ-liệu-database-per-service)
6. [API Gateway Routing & Bảo Mật Tập Trung](#-6-api-gateway-routing--bảo-mật-tập-trung)
7. [Hướng Dẫn Khởi Chạy & Kiểm Thử Hệ Thống](#-7-hướng-dẫn-khởi-chạy--kiểm-thử-hệ-thống)
8. [Cấu Trúc Thư Mục Dự Án](#-8-cấu-trúc-thư-mục-dự-án)
9. [Nhóm Phát Triển (4 Thành Viên)](#-9-nhóm-phát-triển-4-thành-viên)

---

## 🎯 1. Tổng Quan Nghiệp Vụ & Vai Trò Người Dùng

Hệ thống số hóa trọn vẹn vòng đời thuê trọ dài hạn: tìm kiếm minh bạch → gửi và duyệt yêu cầu thuê/ở ghép → sinh hợp đồng điện tử → lập hóa đơn bóc tách và đối soát thanh toán → báo hỏng bảo trì và đánh giá.

### Ba Nhóm Vai Trò (RBAC):
* **Người thuê / Cư dân (`USER`):** Tìm phòng theo quận/huyện, bán kính bản đồ và ước tính chi phí; lưu Wishlist, so sánh nhiều phòng; gửi yêu cầu thuê hoặc xin ở ghép; theo dõi hợp đồng, thanh toán hóa đơn qua VietQR/SePay hoặc gửi biên lai xác nhận thủ công, tạo phiếu báo hỏng thiết bị, đánh giá 5 sao và gửi báo cáo vi phạm.
* **Chủ trọ (`LANDLORD`):** Đăng ký nâng cấp tài khoản qua VietQR SePay (phí kích hoạt 5.000đ) hoặc Admin duyệt; quản lý khu trọ & phòng trọ (`LandlordHub`), tự động sinh mã phòng; đăng tin diễn đàn, bật/tắt nhu cầu tìm bạn ở ghép, duyệt đơn và thanh lý hợp đồng; lập hóa đơn bóc tách chi tiết (upload QR cá nhân hoặc chọn SePay tự động, in biên lai khổ A4) và xử lý phiếu báo hỏng.
* **Quản trị viên (`ADMIN`):** Theo dõi Dashboard thống kê thực; quản lý khóa/mở khóa tài khoản; phê duyệt đơn nâng cấp Chủ trọ; kiểm duyệt bài đăng diễn đàn (`PENDING` / `APPROVED` / `REJECTED`); ẩn/xóa mềm khu trọ; quản lý danh mục tiện ích chuẩn; xử lý báo cáo vi phạm và tra cứu nhật ký kiểm toán (`Audit Logs`).

---

## 🏛️ 2. Kiến Trúc Hệ Thống (SOA / Microservices)

Dự án áp dụng các nguyên lý **SOA / Microservices** gồm:
* **Database-per-Service:** 4 schema MySQL độc lập (`db_auth`, `db_property_rental`, `db_billing_payment`, `db_notification`), không dùng khóa ngoại liên dịch vụ; tổng hợp dữ liệu qua OpenFeign (`API Composition`).
* **API Gateway & Service Discovery:** Cổng truy cập duy nhất **Spring Cloud Gateway (:8080)** kết hợp **Netflix Eureka (:8761)** định tuyến động `lb://`, xác thực **Stateless JWT** và chặn truy cập trực tiếp vào `/internal/**`.
* **Đa giao thức tích hợp:** **RESTful API** (JSON cho Web/Mobile & OpenFeign nội bộ), **SOAP 1.1 / WSDL 1.1 Contract-First** (`/ws/transactions.wsdl`), và **Event-Driven** bất đồng bộ qua **RabbitMQ**.
* **Distributed Concurrency & Idempotency:** Khóa phân tán **Redisson** (`lock:room:<roomId>`) kết hợp `@Version` chống Overbooking; Webhook SePay kiểm tra trùng giao dịch qua `vnp_txn_ref`.

```
                      +---------------------------------------------+
                      |   Web Frontend (React 19 + Vite) :5173      |
                      |   Mobile App (React Native + Expo SDK 52)   |
                      +----------------------+----------------------+
                                             | HTTP / HTTPS (REST API & SOAP)
                                             v
                      +---------------------------------------------+
                      |   Spring Cloud API Gateway (:8080)          |
                      |   - AuthenticationFilter (Stateless JWT)    |
                      |   - Admin Role Guard & /internal/** Block   |
                      |   - Eureka Dynamic Routing (lb://)          |
                      +----------------------+----------------------+
                                             |
        +--------------------+---------------+---------------+--------------------+
        |                    |                               |                    |
        v                    v                               v                    v
+---------------+   +--------------------+         +--------------------+  +--------------------+
| Auth Service  |   | Property & Rental  |         | Billing & Payment  |  | Notification       |
|    (:8081)    |   |      (:8082)       |         |      (:8083)       |  |     (:8084)        |
| - JWT/OAuth2  |   | - Properties/Rooms |         | - Bills & VietQR   |  | - RabbitMQ Consumer|
| - OTP & Audit |   | - Redisson Lock    |         | - SePay Webhook    |  | - Notifications API|
| - LandlordReg |   | - Forum/Maint/Rep  |         | - SOAP/WSDL (/ws)  |  |                    |
+-------+-------+   +---------+----------+         +---------+----------+  +---------+----------+
        |                     |                              |                       |
        v                     v                              v                       v
  [(db_auth)]       [(db_property_rental)]        [(db_billing_payment)]    [(db_notification)]
                              |                              |                       ^
                              |    Publish Events            | Publish Events        | Subscribe (*.#)
                              +--------------+---------------+-----------------------+
                                             |
                       +---------------------+---------------------+
                       |                                           |
                       v                                           v
            +---------------------+                     +----------------------+
            |   Redis (:6379)     |                     |   RabbitMQ (:5672)   |
            | - Redisson RLock    |                     | - Topic Exchange:    |
            +---------------------+                     |   roomily.events     |
                                                        | - Queue: roomily.    |
                                                        |   notifications.queue|
                                                        +----------------------+
```

---

## 📦 3. Danh Sách Microservices & Hạ Tầng

Tất cả **11 container** được điều phối đồng bộ trong `docker-compose.yml` (`boardinghouse_net`):

| Thành phần / Dịch vụ | Thư mục / Image | Cổng | Cơ Sở Dữ Liệu | Công Nghệ Chính |
| :--- | :--- | :---: | :--- | :--- |
| **Eureka Discovery Server** | `/eureka-server` | `8761` | *N/A* | Spring Cloud Netflix Eureka Server |
| **API Gateway** | `/api-gateway` | `8080` | *N/A* | Spring Cloud Gateway (WebFlux), JJWT 0.11.5 |
| **Auth Service** | `/auth-service` | `8081` | `db_auth` | Spring Boot 3.2.3, Security, BCrypt, Google OAuth2, AOP Audit |
| **Property & Rental Service** | `/property-rental-service` | `8082` | `db_property_rental` | Spring Boot 3.2.3, JPA (`@Version`), Redisson 3.24.3, RabbitMQ |
| **Billing & Payment Service** | `/billing-payment-service` | `8083` | `db_billing_payment` | Spring Boot 3.2.3, Spring-WS (SOAP/WSDL), SePay Webhook |
| **Notification Service** | `/notification-service` | `8084` | `db_notification` | Spring Boot 3.2.3, Spring AMQP Consumer |
| **Common Library** | `/common` | *JAR nội bộ* | *N/A* | `MessageCode`, `ApiResponse<T>`, `GlobalExceptionHandler`, `400/401/403/404/409 Exceptions` |
| **MySQL / Redis / RabbitMQ** | Infrastructure containers | `3307`, `6379`, `5672/15672` | 4 schemas | MySQL 8.0, Redis 7 Alpine, RabbitMQ 3 Management |
| **Web Frontend** | `/frontend` (`nginx:alpine`) | `5173` | *Browser Storage* | React 19.2.8, Vite 8.2.2, Leaflet 1.9.4, Recharts, Pure CSS Tokens |
| **Public Tunnel** | `ngrok/ngrok:latest` | `4040` | *N/A* | Static HTTPS Tunnel trỏ tới `api-gateway:8080` |
| **Mobile App** | `/mobile` *(chạy qua Expo CLI)* | `Expo Go` | *AsyncStorage* | React Native 0.76.6, Expo SDK 52, React Navigation, Axios |

---

## 🔍 4. Chi Tiết Nghiệp Vụ & Thiết Kế Phân Tán

### 4.1. Xác thực & Phân quyền (Auth, JWT, OAuth2 & Audit Log)
* **Đăng nhập truyền thống & Google OAuth2:** Mật khẩu băm một chiều bằng BCrypt; hỗ trợ xác thực Google ID Token qua `GoogleTokenVerifier`; hỗ trợ quên/đặt lại mật khẩu qua mã OTP 6 chữ số (hiệu lực 10 phút trong `verification_codes`).
* **Stateless JWT & Context Propagation:** JWT HMAC-SHA256 thời hạn 24 giờ. Tại API Gateway, `AuthenticationFilter` xác thực token và tiêm `X-User-Id`, `X-User-Role`, `X-User-Email` vào request chuyển tiếp.
* **Nâng cấp Chủ trọ (VietQR SePay & Admin):** Tạo đơn đăng ký với mã định danh `SEPAYLL...` (phí kích hoạt mặc định 5.000đ); hỗ trợ kích hoạt tự động qua SePay Webhook hoặc duyệt thủ công bởi Admin.
* **Audit Logs (Spring AOP):** `AuditLogAspect` ghi vết thao tác quản trị vào `db_auth.audit_logs` (kèm endpoint nội bộ tiếp nhận log từ `property-rental-service`).

### 4.2. Quản lý Khu trọ, Tìm kiếm & Bản đồ Leaflet
* Quản lý Khu trọ (`Property`), Phòng trọ (`Room`, tự sinh mã phòng, ảnh `LONGTEXT`, kiểm tra ràng buộc xóa mềm khi còn hợp đồng `ACTIVE`) và Danh mục tiện ích chuẩn (`Amenity`).
* Tìm kiếm thông minh theo 24 quận/huyện TP.HCM, từ khóa `"Tất cả khu vực"`, bộ lọc giá/diện tích/tiện ích, định vị bản đồ tương tác **Leaflet** (tìm bán kính quanh trường đại học), **So sánh phòng** (`CompareModal`) và **Ước tính chi phí hàng tháng**.
* Giao diện Web hỗ trợ đầy đủ **Dark Mode / Light Mode** đồng nhất trên 3 vai trò.

### 4.3. Tìm Người Ở Ghép & Khóa Phân Tán Redisson
* Chỉ phòng đang có hợp đồng hoặc chủ trọ sở hữu bài đăng mới được phép mở nhu cầu tìm người ở ghép; tự động chia đều tiền phòng theo số người thực tế và đồng bộ trạng thái `FULL` / tắt cờ tìm ở ghép khi hết chỗ trống.
* Ngăn chặn triệt để **Race Condition (Overbooking)** bằng cơ chế bảo vệ hai lớp: **Redisson Distributed Lock** (`lock:room:<roomId>`) ở tầng Service kết hợp **Optimistic Locking (`@Version`)** trên thực thể `Room`:

```java
String lockKey = "lock:room:" + roomId;
RLock lock = redissonClient.getLock(lockKey);
boolean isLocked = false;
try {
    isLocked = lock.tryLock(5, 10, TimeUnit.SECONDS);
    if (!isLocked) {
        throw new BadRequestException("Hệ thống đang bận xử lý yêu cầu khác cho phòng này.");
    }
    return executeRentalApprovalUnderLock(requestId, landlordUserId);
} finally {
    if (isLocked && lock.isHeldByCurrentThread()) {
        lock.unlock();
    }
}
```

### 4.4. Diễn đàn Kiểm duyệt, Nhắn tin, Báo cáo & Báo hỏng
* **Kiểm duyệt & Xếp hạng 3 tầng:** Bài đăng diễn đàn mặc định ở trạng thái `PENDING` chờ Admin duyệt (`APPROVED`/`REJECTED`), hiển thị ưu tiên theo 3 tầng (còn trống → đang tìm ở ghép → đã cho thuê).
* **Nhắn tin 1-1 & Đánh giá 5 sao:** Hỗ trợ trao đổi trực tiếp qua `ForumMessage`; chỉ cư dân đủ điều kiện cư trú mới được gửi đánh giá 5 sao.
* **Báo cáo vi phạm & Phiếu báo hỏng:** Người dùng gửi tố cáo (`ReportModal`) để Admin xử lý; cư dân gửi phiếu báo hỏng thiết bị (`MaintenanceTicket`) kèm ảnh minh chứng và mức độ ưu tiên để chủ trọ tiếp nhận xử lý.

### 4.5. Hóa Đơn, Thanh Toán SePay Webhook, Biên Lai `text/plain` & Dịch Vụ SOAP/WSDL
* **Lập hóa đơn bóc tách, điều chỉnh phí & Đa chế độ thu tiền:** Bóc tách tiền phòng, điện, nước, rác, Wi-Fi, phụ phí; cho phép Chủ trọ điều chỉnh số tiền các khoản phí trước khi thanh toán (`PUT /api/v1/bills/{billId}`). Hỗ trợ **2 chế độ**: `PERSONAL_QR` (chủ trọ tải ảnh QR cá nhân, người thuê gửi ảnh minh chứng chuyển khoản sang `PENDING_CONFIRM` trước khi chủ trọ chốt `PAID`, kèm liên hệ Zalo và in biên lai khổ A4) và `SEPAY_AUTO` (sinh VietQR chuẩn `BILL<id>` tự động gạch nợ qua Webhook).
* **Xuất biên lai văn bản thuần (`text/plain`) & Đa định dạng dữ liệu:** Endpoint `GET /api/v1/bills/{billId}/receipt-text` (`Content-Type: text/plain; charset=UTF-8`) kết xuất biên lai bóc tách dạng text thuần phục vụ lưu trữ/in nhanh, hoàn thiện bộ ba định dạng dữ liệu **JSON + XML + Text**.
* **Idempotency & Thanh toán từng phần (`PARTIALLY_PAID`):** Webhook `/api/v1/payments/sepay-webhook` bóc tách `BILL(\d+)` bằng Regex, chống ghi nhận lặp qua `vnp_txn_ref` (`SEPAY_<id>`) và cộng dồn nhiều lần chuyển khoản trong `payment_transactions`.
* **Dịch vụ Web chuẩn SOAP/WSDL (Contract-First):** Công bố hợp đồng WSDL 1.1 tại `/ws/transactions.wsdl` (`TransactionSoapEndpoint` gọi qua `BillingService`, `transactions.xsd`, namespace `http://roomily.com/billing/soap`) phục vụ tra cứu trạng thái giao dịch chuẩn XML (`GetTransactionStatusRequest` / `GetTransactionStatusResponse`).
* **Chuẩn hóa Message Code & HTTP Status Code:** Mọi REST API (và phản hồi lỗi ở API Gateway) đều trả về JSON thống nhất gồm `status`, `code` (`MessageCode`: `SUCCESS`, `CREATED`, `ERR_BAD_REQUEST`, `ERR_VALIDATION`, `ERR_UNAUTHORIZED`, `ERR_FORBIDDEN`, `ERR_NOT_FOUND`, `ERR_CONFLICT`, `ERR_INTERNAL_SERVER`), `success`, `message`, `data`, `timestamp` gắn với đúng mã HTTP tương ứng.

### 4.6. Kiến Trúc Hướng Sự Kiện (RabbitMQ)
* **Topic Exchange:** `roomily.events` → **Queue:** `roomily.notifications.queue` (binding `*.#`).
* **Các nhóm sự kiện đang vận hành:**
  - *Billing:* `invoice.created`, `bill.paid`, `bill.partial_paid`, `bill.confirm_requested`, `bill.confirm_rejected`
  - *Property & Rental:* `rental.request`, `rental.approved`, `join.approved`, `join.rejected`, `forum.message`, `ticket.created`, `ticket.updated`, `ticket.closed`, `admin.action`

---

## 🗄️ 5. Thiết Kế Cơ Sở Dữ Liệu (Database-per-Service)

1. **`db_auth` (`auth-service`):** `users`, `verification_codes`, `landlord_registration_requests`, `audit_logs`, `system_settings`.
2. **`db_property_rental` (`property-rental-service`):** `properties`, `rooms` (có `@Version`), `room_images`, `amenities`, `rental_requests`, `contracts`, `tenants`, `roommate_posts`, `join_requests`, `forum_posts`, `forum_post_images`, `forum_messages`, `reviews`, `reports`, `maintenance_tickets`, `ticket_images`.
3. **`db_billing_payment` (`billing-payment-service`):** `bills` (hỗ trợ `PERSONAL_QR` / `SEPAY_AUTO`, `PENDING_CONFIRM`, `PARTIALLY_PAID`), `payment_transactions` (`vnp_txn_ref` làm Idempotency Key & khóa tra cứu SOAP).
4. **`db_notification` (`notification-service`):** `notifications` (`user_id`, `title`, `content`, `type`, `reference_id`, `is_read`).

---

## 🚦 6. API Gateway Routing & Bảo Mật Tập Trung

Mọi truy vấn đi qua cổng **`8080`** (`api-gateway/src/main/resources/application.yml`):

| Tuyến Đường (Predicates) | Đích Đến (Eureka) | Quy Tắc Bảo Mật (`AuthenticationFilter`) |
| :--- | :--- | :--- |
| `/api/v1/auth/**` | `lb://AUTH-SERVICE` | Public cho `login`, `register`, `google`, `forgot-password`, `reset-password`, `landlord-request`, `payment/sepay-webhook`; Private cho `profile`, `change-password`; Admin Guard cho `/auth/admin/**` |
| `/api/v1/properties/**`, `/api/v1/rooms/**`, `/api/v1/rental/**`, `/api/v1/contracts/**`, `/api/v1/maintenance-tickets/**`, `/api/v1/admin/**`, `/api/v1/amenities/**`, `/api/v1/reports/**`, `/uploads/**` | `lb://PROPERTY-RENTAL-SERVICE` | Public `GET` cho tìm kiếm/chi tiết phòng, diễn đàn, tiện ích; bắt buộc JWT cho nghiệp vụ tạo/duyệt; Admin Guard cho `/api/v1/admin/**`; chặn tuyệt đối `/internal/**` (`403`) |
| `/api/v1/bills/**`, `/api/v1/payments/**`, `/ws/**` | `lb://BILLING-PAYMENT-SERVICE` | Public cho `/api/v1/payments/sepay-webhook` và `/ws/**` (SOAP/WSDL); bắt buộc JWT cho hóa đơn |
| `/api/v1/notifications/**` | `lb://NOTIFICATION-SERVICE` | Bắt buộc JWT |

---

## 🛠️ 7. Hướng Dẫn Khởi Chạy & Kiểm Thử Hệ Thống

### 7.1. Khởi chạy toàn bộ 11 container bằng Docker Compose
```bash
git clone https://github.com/LeVuHao/BoardingHouse-Ecosystem.git
cd BoardingHouse-Ecosystem

# Tùy chọn 1: Chạy đầy đủ 11 container kèm Ngrok static tunnel (cấu hình .env: NGROK_AUTHTOKEN, NGROK_DOMAIN, SEPAY_API_KEY)
docker compose up -d --build

# Tùy chọn 2: Máy test dự phòng không cần Ngrok token
docker compose -f docker-compose.yml -f docker-compose.backup.yml up -d --build

docker compose ps
```
* **Web Frontend:** `http://localhost:5173`
* **API Gateway:** `http://localhost:8080`
* **SOAP WSDL:** `http://localhost:8080/ws/transactions.wsdl`
* **Eureka Dashboard:** `http://localhost:8761`
* **RabbitMQ Management:** `http://localhost:15672` (`guest` / `guest`)
* **ngrok Inspect UI:** `http://localhost:4040`

### 7.2. Triển khai Frontend lên Vercel & Mobile App (Expo SDK 52)
* **Web trên Vercel:** Thiết lập Root Directory là `frontend`, Build Command `npm run build`, Output Directory `dist` (đã có `frontend/vercel.json` rewrite SPA), và biến môi trường `VITE_API_URL` trỏ về URL HTTPS của ngrok (`https://<NGROK_DOMAIN>/api/v1`).
* **Mobile App (`mobile/`):**
  ```bash
  cd mobile
  npm install
  npx expo start
  ```
  Cập nhật IP LAN (`DEV_LAN_IP`) hoặc URL ngrok trong `mobile/src/constants/config.js` (hoặc chỉnh trực tiếp trên màn hình đăng nhập Expo Go).

### 7.3. Kiểm thử hệ thống (Unit Tests, Smoke Test, Postman & Concurrency)
```powershell
# 1. Chạy toàn bộ Maven Unit Tests (20 test cases JUnit 5 trên auth, billing, notification)
mvn test -B

# 2. Kiểm tra trạng thái container và endpoint chính
.\scripts\verify-stack.ps1

# 3. Kiểm thử tranh chấp đồng thời (Redisson Distributed Lock)
$env:GATEWAY_URL = "http://localhost:8080"
$env:REQUEST_IDS = "1,2,3"
$env:EXPECTED_APPROVED = "1"
node scripts/demo-race-condition.js
```
* Bộ Postman kiểm thử đầy đủ REST (JSON), `receipt-text` (`text/plain`), SePay Webhook và SOAP/WSDL nằm tại [postman/Roomily.postman_collection.json](postman/Roomily.postman_collection.json) (cùng định nghĩa chi tiết trong `postman/collections/` và `postman/environments/Roomily Local.environment.yaml`).

---

## 📂 8. Cấu Trúc Thư Mục Dự Án

```
BoardingHouse-Ecosystem/
├── pom.xml                      # Root POM quản lý 7 module Java (Java 17, Spring Boot 3.2.3)
├── docker-compose.yml           # Điều phối 11 containers (MySQL, Redis, RabbitMQ, 6 Java, Nginx, ngrok)
├── docker-compose.backup.yml    # Override tắt profile ngrok cho máy test dự phòng
├── common/                      # Thư viện dùng chung (MessageCode, ApiResponse, 400/401/403/404/409 Exceptions, GlobalExceptionHandler)
├── eureka-server/               # Netflix Eureka Service Discovery (:8761)
├── api-gateway/                 # Spring Cloud Gateway WebFlux (:8080) & AuthenticationFilter
├── auth-service/                # Định danh, JWT, OAuth2, OTP, Nâng cấp Chủ trọ, AuditLog (:8081)
├── property-rental-service/     # Khu trọ/Phòng, Hợp đồng, Ở ghép (Redisson), Diễn đàn, Báo hỏng (:8082)
├── billing-payment-service/     # Hóa đơn bóc tách, SePay Webhook, SOAP/WSDL (/ws) (:8083)
├── notification-service/        # RabbitMQ Consumer & API thông báo (:8084)
├── frontend/                    # React 19 + Vite 8 Web SPA (vercel.json, nginx.conf)
├── mobile/                      # React Native + Expo SDK 52 Mobile App
├── database/                    # Script SQL khởi tạo 4 schema (db_auth..db_notification)
├── postman/                     # Bộ sưu tập Postman kiểm thử API & Environment
└── scripts/                     # verify-stack.ps1 & demo-race-condition.js
```

---

## 👥 9. Nhóm Phát Triển (4 Thành Viên)

Đồ án được thực hiện cho học phần **Phát triển phần mềm hướng dịch vụ** (Khoa CNTT 2 – PTIT):

| STT | Thành viên | Tài khoản Git | Vai trò & Phân hệ phụ trách |
| :---: | :--- | :---: | :--- |
| 1 | **Lê Vũ Hảo** *(Nhóm trưởng)* | `lvh` | Kiến trúc Microservices (Gateway, Eureka, RabbitMQ), Docker/ngrok/Vercel; Thuê phòng & Ở ghép (`Redisson Lock`); Nâng cấp Chủ trọ & Hóa đơn (`SePay Webhook`, `SOAP/WSDL`); Bản đồ Leaflet, So sánh, Wishlist, Đánh giá 5 sao & Cổng Cư dân. |
| 2 | **Võ Gia Huy** | `vgh203` | CRUD Khu trọ/Phòng trọ/Hợp đồng, `LandlordHub` & `LandlordBills`, đồng bộ `GMT+7`; `Dark/Light Mode` (49 files), `LightboxViewer`, `AddressAutocomplete`; Dockerfiles; Mobile Core (`RoomListScreen`, `RoomDetailScreen`, `MyContractsScreen`). |
| 3 | **Sang Xuân Hùng** | `sxhung` | Google OAuth2, Quên/Đặt lại mật khẩu OTP, thống kê & khóa người dùng; RabbitMQ Consumer & `NotificationBell`; phối hợp luồng duyệt yêu cầu thuê; Hệ thống Báo cáo vi phạm (`ReportModal`, `AdminReports`); Mobile Auth, Hồ sơ, Thông báo & Báo hỏng. |
| 4 | **Đặng Huy Hoàng** | `Hoang358` | Gateway Admin Guard & `AuditLogService`; Admin Quản lý khu trọ, Kiểm duyệt bài đăng, Danh mục Tiện ích & Nhật ký hệ thống; Bộ lọc tìm phòng thông minh Web (`Rooms.jsx`); Mobile Ở ghép (`RoommateScreen`, `CreatePostScreen`, `ChatScreen`). |
