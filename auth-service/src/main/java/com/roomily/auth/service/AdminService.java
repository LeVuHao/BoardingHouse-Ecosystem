package com.roomily.auth.service;

import com.roomily.auth.client.PropertyRentalClient;
import com.roomily.auth.dto.response.UserResponse;
import com.roomily.auth.entity.LandlordRegistrationRequest;
import com.roomily.auth.entity.User;
import com.roomily.auth.repository.UserRepository;
import com.roomily.common.dto.ApiResponse;
import com.roomily.common.exception.BadRequestException;
import com.roomily.common.exception.ConflictException;
import com.roomily.common.exception.ForbiddenException;
import com.roomily.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Dịch vụ nghiệp vụ quản trị trong Auth Service: thống kê tăng trưởng đa dịch vụ qua Feign,
 * quản lý trạng thái tài khoản và xử lý phê duyệt/từ chối đơn nâng cấp Chủ trọ.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final com.roomily.auth.repository.LandlordRegistrationRequestRepository landlordRegistrationRequestRepository;
    private final org.springframework.security.crypto.password.PasswordEncoder passwordEncoder;
    private final PropertyRentalClient propertyRentalClient;

    public Map<String, Object> getStats() {
        Map<String, Object> stats = new LinkedHashMap<>();

        stats.put("totalUsers", userRepository.countByRole("USER"));
        stats.put("totalLandlords", userRepository.countByRole("LANDLORD"));
        stats.put("activeLandlords", userRepository.countByRoleAndStatus("LANDLORD", "ACTIVE"));
        stats.put("totalAdmins", userRepository.countByRole("ADMIN"));
        stats.put("suspendedAccounts", userRepository.countByStatus("SUSPENDED"));

        stats.put("pendingLandlordRequests", landlordRegistrationRequestRepository.countByStatus("PENDING"));
        stats.put("approvedLandlordRequests", landlordRegistrationRequestRepository.countByStatus("APPROVED"));
        stats.put("rejectedLandlordRequests", landlordRegistrationRequestRepository.countByStatus("REJECTED"));

        Map<String, Long> propertyTenantsByMonth = new LinkedHashMap<>();
        Map<String, Long> propertyPostsByMonth = new LinkedHashMap<>();

        try {
            ApiResponse<Map<String, Object>> analyticsRes = propertyRentalClient.getAdminPropertyAnalytics();
            if (analyticsRes != null && analyticsRes.getData() != null) {
                Map<String, Object> data = analyticsRes.getData();
                Object tenantsObj = data.get("tenantsByMonth");
                if (tenantsObj instanceof Map<?, ?> tm) {
                    tm.forEach((k, v) -> propertyTenantsByMonth.put(String.valueOf(k), toLong(v)));
                }
                Object postsObj = data.get("postsByMonth");
                if (postsObj instanceof Map<?, ?> pm) {
                    pm.forEach((k, v) -> propertyPostsByMonth.put(String.valueOf(k), toLong(v)));
                }
                data.forEach((k, v) -> {
                    if (!"tenantsByMonth".equals(k) && !"postsByMonth".equals(k)) {
                        stats.put(k, v);
                    }
                });
            }
        } catch (Exception ex) {
            log.warn("Property-Rental Analytics unavailable, falling back to admin/count: {}", ex.getMessage());
            try {
                ApiResponse<Map<String, Long>> propertyRes = propertyRentalClient.getAdminPropertyCount();
                if (propertyRes != null && propertyRes.getData() != null) {
                    stats.putAll(propertyRes.getData());
                }
            } catch (Exception ignored) {
                stats.put("totalProperties", 0L);
                stats.put("totalRooms", 0L);
            }
        }

        // Tổng hợp chuỗi thời gian 6 tháng gần nhất (Nâng cấp chủ trọ, Người thuê trọ, Bài viết, Đăng ký USER)
        DateTimeFormatter ymKeyFmt = DateTimeFormatter.ofPattern("yyyy-MM");
        DateTimeFormatter ymLabelFmt = DateTimeFormatter.ofPattern("MM/yyyy");
        YearMonth now = YearMonth.now();

        Map<String, Long> newUsersByMonth = new LinkedHashMap<>();
        Map<String, Set<String>> landlordEmailsByMonth = new LinkedHashMap<>();
        List<String> keys = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            String key = now.minusMonths(i).format(ymKeyFmt);
            keys.add(key);
            newUsersByMonth.put(key, 0L);
            landlordEmailsByMonth.put(key, new HashSet<>());
        }

        List<User> allUsers = userRepository.findAll();
        for (User u : allUsers) {
            if (u.getCreatedAt() == null) continue;
            String k = u.getCreatedAt().format(ymKeyFmt);
            if ("USER".equalsIgnoreCase(u.getRole()) && newUsersByMonth.containsKey(k)) {
                newUsersByMonth.put(k, newUsersByMonth.get(k) + 1);
            }
            if ("LANDLORD".equalsIgnoreCase(u.getRole()) && landlordEmailsByMonth.containsKey(k)) {
                landlordEmailsByMonth.get(k).add(u.getEmail() != null ? u.getEmail().toLowerCase() : ("uid:" + u.getId()));
            }
        }

        List<LandlordRegistrationRequest> approvedReqs = landlordRegistrationRequestRepository.findAll();
        for (LandlordRegistrationRequest req : approvedReqs) {
            if (!"APPROVED".equalsIgnoreCase(req.getStatus())) continue;
            java.time.LocalDateTime ts = req.getUpdatedAt() != null ? req.getUpdatedAt() : req.getCreatedAt();
            if (ts == null) continue;
            String k = ts.format(ymKeyFmt);
            if (landlordEmailsByMonth.containsKey(k)) {
                landlordEmailsByMonth.get(k).add(req.getEmail() != null ? req.getEmail().toLowerCase() : ("req:" + req.getId()));
            }
        }

        List<Map<String, Object>> monthlyGrowth = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            YearMonth ym = now.minusMonths(i);
            String key = ym.format(ymKeyFmt);
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("monthKey", key);
            point.put("month", ym.format(ymLabelFmt));
            point.put("newUsers", newUsersByMonth.getOrDefault(key, 0L));
            point.put("landlordUpgrades", (long) landlordEmailsByMonth.getOrDefault(key, Set.of()).size());
            point.put("newTenantsRenting", propertyTenantsByMonth.getOrDefault(key, 0L));
            point.put("newPosts", propertyPostsByMonth.getOrDefault(key, 0L));
            monthlyGrowth.add(point);
        }

        stats.put("monthlyGrowth", monthlyGrowth);
        return stats;
    }

    /**
     * Truy vấn danh sách thông tin tóm tắt người dùng theo tập ID (dùng cho giao tiếp OpenFeign nội bộ).
     */
    @Transactional(readOnly = true)
    public List<com.roomily.auth.dto.response.UserSummaryResponse> getUsersByIds(List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return userRepository.findAllById(ids).stream()
                .map(com.roomily.auth.dto.response.UserSummaryResponse::fromEntity)
                .toList();
    }

    private long toLong(Object val) {
        if (val instanceof Number n) return n.longValue();
        try {
            return val != null ? Long.parseLong(String.valueOf(val)) : 0L;
        } catch (Exception e) {
            return 0L;
        }
    }

    public Page<UserResponse> listUsers(String role, String status, String keyword, Pageable pageable) {
        String filterRole = (role == null || role.isBlank()) ? null : role.toUpperCase();
        String filterStatus = (status == null || status.isBlank()) ? null : status.toUpperCase();
        String filterKeyword = (keyword == null || keyword.isBlank()) ? null : keyword.trim();

        Page<User> page = userRepository.searchUsers(filterRole, filterStatus, filterKeyword, pageable);
        return page.map(UserResponse::fromEntity);
    }

    @Transactional
    public UserResponse lockUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng với id: " + userId));
        if ("ADMIN".equalsIgnoreCase(user.getRole())) {
            throw new ForbiddenException("Không thể khóa tài khoản quản trị viên");
        }
        user.setStatus("SUSPENDED");
        return UserResponse.fromEntity(userRepository.save(user));
    }

    @Transactional
    public UserResponse unlockUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng với id: " + userId));
        user.setStatus("ACTIVE");
        return UserResponse.fromEntity(userRepository.save(user));
    }

    @Transactional
    public UserResponse createLandlordDirectly(com.roomily.auth.dto.request.AdminCreateLandlordRequest req, String adminEmail) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new ConflictException("Email này đã tồn tại trong hệ thống");
        }

        User user = User.builder()
                .email(req.getEmail().trim().toLowerCase())
                .password(passwordEncoder.encode(req.getPassword()))
                .fullName(req.getFullName().trim())
                .phoneNumber(req.getPhoneNumber() != null ? req.getPhoneNumber().trim() : null)
                .idCardNumber(req.getIdCardNumber() != null ? req.getIdCardNumber().trim() : null)
                .role("LANDLORD")
                .status("ACTIVE")
                .provider("LOCAL")
                .emailVerified(true)
                .build();

        User saved = userRepository.save(user);

        // Lưu bản ghi offline vào bảng request để tiện đối soát
        String paymentCode = "OFFLINE_" + System.currentTimeMillis();
        com.roomily.auth.entity.LandlordRegistrationRequest logRequest = com.roomily.auth.entity.LandlordRegistrationRequest.builder()
                .fullName(saved.getFullName())
                .email(saved.getEmail())
                .phoneNumber(saved.getPhoneNumber() != null ? saved.getPhoneNumber() : "")
                .idCardNumber(saved.getIdCardNumber())
                .paymentCode(paymentCode)
                .amount(java.math.BigDecimal.ZERO)
                .paymentStatus("PAID")
                .status("APPROVED")
                .channel("OFFLINE_DIRECT")
                .adminNote("Admin (" + (adminEmail != null ? adminEmail : "Admin") + ") tạo trực tiếp: " + (req.getAdminNote() != null ? req.getAdminNote() : "Liên hệ ngoại tuyến"))
                .build();
        landlordRegistrationRequestRepository.save(logRequest);

        return UserResponse.fromEntity(saved);
    }

    public Page<com.roomily.auth.dto.response.LandlordRegistrationResponse> listRegistrationRequests(String status, String paymentStatus, String keyword, Pageable pageable) {
        String filterStatus = (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)) ? null : status.toUpperCase();
        String filterPayment = (paymentStatus == null || paymentStatus.isBlank() || "ALL".equalsIgnoreCase(paymentStatus)) ? null : paymentStatus.toUpperCase();
        String filterKeyword = (keyword == null || keyword.isBlank()) ? null : keyword.trim();

        Page<com.roomily.auth.entity.LandlordRegistrationRequest> page = landlordRegistrationRequestRepository.searchRequests(filterStatus, filterPayment, filterKeyword, pageable);
        return page.map(com.roomily.auth.dto.response.LandlordRegistrationResponse::fromEntity);
    }

    @Transactional
    public com.roomily.auth.dto.response.LandlordRegistrationResponse approveRegistrationRequest(Long requestId, String adminEmail, String note) {
        com.roomily.auth.entity.LandlordRegistrationRequest req = landlordRegistrationRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đăng ký id: " + requestId));

        if ("APPROVED".equalsIgnoreCase(req.getStatus())) {
            throw new ConflictException("Đơn đăng ký này đã được duyệt trước đó");
        }

        // Tạo hoặc cập nhật User thành LANDLORD
        User user = userRepository.findByEmail(req.getEmail().trim().toLowerCase()).orElse(null);
        if (user == null) {
            user = User.builder()
                    .email(req.getEmail().trim().toLowerCase())
                    .fullName(req.getFullName().trim())
                    .phoneNumber(req.getPhoneNumber())
                    .idCardNumber(req.getIdCardNumber())
                    .password(req.getDesiredPassword() != null ? req.getDesiredPassword() : passwordEncoder.encode("123456"))
                    .role("LANDLORD")
                    .status("ACTIVE")
                    .provider("LOCAL")
                    .emailVerified(true)
                    .build();
        } else {
            if ("ADMIN".equalsIgnoreCase(user.getRole())) {
                throw new ForbiddenException("Không thể chuyển đổi tài khoản quản trị viên thành chủ trọ");
            }
            if ("SUSPENDED".equalsIgnoreCase(user.getStatus())) {
                throw new ConflictException("Tài khoản đang bị khóa, cần mở khóa trước khi duyệt nâng cấp");
            }
            user.setRole("LANDLORD");
            if (req.getPhoneNumber() != null && !req.getPhoneNumber().isBlank()) {
                user.setPhoneNumber(req.getPhoneNumber());
            }
            if (req.getIdCardNumber() != null && !req.getIdCardNumber().isBlank()) {
                user.setIdCardNumber(req.getIdCardNumber());
            }
            // Không ghi đè mật khẩu của tài khoản đã tồn tại
            if ((user.getPassword() == null || user.getPassword().isBlank())
                    && req.getDesiredPassword() != null && !req.getDesiredPassword().isBlank()) {
                user.setPassword(req.getDesiredPassword());
            }
        }
        userRepository.save(user);

        req.setStatus("APPROVED");
        req.setPaymentStatus("PAID");
        req.setAdminNote((req.getAdminNote() != null ? req.getAdminNote() + " | " : "") + "Duyệt bởi " + (adminEmail != null ? adminEmail : "Admin") + (note != null && !note.isBlank() ? ": " + note : ""));
        LandlordRegistrationRequest savedReq = landlordRegistrationRequestRepository.save(req);

        return com.roomily.auth.dto.response.LandlordRegistrationResponse.fromEntity(savedReq);
    }

    @Transactional
    public com.roomily.auth.dto.response.LandlordRegistrationResponse rejectRegistrationRequest(Long requestId, String adminEmail, String reason) {
        com.roomily.auth.entity.LandlordRegistrationRequest req = landlordRegistrationRequestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn đăng ký id: " + requestId));

        if ("APPROVED".equalsIgnoreCase(req.getStatus())) {
            throw new ConflictException("Không thể từ chối đơn đăng ký đã được phê duyệt");
        }

        req.setStatus("REJECTED");
        req.setRejectionReason(reason != null && !reason.isBlank() ? reason.trim() : "Thông tin thanh toán hoặc giấy tờ chưa hợp lệ");
        req.setAdminNote((req.getAdminNote() != null ? req.getAdminNote() + " | " : "") + "Từ chối bởi " + (adminEmail != null ? adminEmail : "Admin"));
        LandlordRegistrationRequest savedReq = landlordRegistrationRequestRepository.save(req);

        return com.roomily.auth.dto.response.LandlordRegistrationResponse.fromEntity(savedReq);
    }
}
