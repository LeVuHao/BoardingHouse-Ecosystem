package com.roomily.auth.controller;

import com.roomily.auth.dto.request.ForgotPasswordRequest;
import com.roomily.auth.dto.request.GoogleLoginRequest;
import com.roomily.auth.dto.request.LandlordRegisterRequest;
import com.roomily.auth.dto.request.LoginRequest;
import com.roomily.auth.dto.request.RegisterRequest;
import com.roomily.auth.dto.request.ResetPasswordRequest;
import com.roomily.auth.dto.response.AuthResponse;
import com.roomily.auth.dto.response.UserResponse;
import com.roomily.auth.service.AuthService;
import com.roomily.common.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

import com.roomily.auth.dto.response.AuditLogResponse;
import com.roomily.auth.service.AuditLogService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;

/**
 * Controller xử lý xác thực người dùng (đăng ký, đăng nhập JWT/Google OAuth2, quên mật khẩu OTP),
 * hồ sơ cá nhân và luồng đăng ký/nâng cấp Chủ trọ qua SePay VietQR Webhook.
 */
@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final AuditLogService auditLogService;

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<UserResponse>> register(@Valid @RequestBody RegisterRequest req) {
        UserResponse res = authService.register(req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đăng ký tài khoản thành công", res));
    }

    @PostMapping("/landlord-request")
    public ResponseEntity<ApiResponse<com.roomily.auth.dto.response.LandlordRegistrationResponse>> createLandlordRequest(
            @Valid @RequestBody com.roomily.auth.dto.request.CreateLandlordApplicationRequest req) {
        com.roomily.auth.dto.response.LandlordRegistrationResponse res = authService.createLandlordRequest(req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Tạo yêu cầu đăng ký chủ trọ thành công. Vui lòng quét mã QR thanh toán!", res));
    }

    @GetMapping("/landlord-request/{code}")
    public ResponseEntity<ApiResponse<com.roomily.auth.dto.response.LandlordRegistrationResponse>> getLandlordRequestByCode(
            @PathVariable String code) {
        com.roomily.auth.dto.response.LandlordRegistrationResponse res = authService.getLandlordRequestByCode(code);
        return ResponseEntity.ok(ApiResponse.success(res));
    }

    @PostMapping("/payment/sepay-webhook")
    public ResponseEntity<java.util.Map<String, Object>> handleSepayWebhook(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody com.roomily.auth.dto.request.SepayWebhookRequest webhook) {
        boolean success = authService.processSepayWebhook(webhook, authHeader);
        java.util.Map<String, Object> res = new java.util.HashMap<>();
        res.put("success", success);
        res.put("message", success ? "Xử lý kích hoạt thành công" : "Bỏ qua hoặc không khớp giao dịch");
        return ResponseEntity.ok(res);
    }


    @PostMapping("/landlord/register")
    public ResponseEntity<ApiResponse<UserResponse>> registerLandlord(@Valid @RequestBody LandlordRegisterRequest req) {
        UserResponse res = authService.registerLandlord(req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Đăng ký chủ trọ thành công", res));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(@Valid @RequestBody LoginRequest req) {
        AuthResponse res = authService.login(req);
        return ResponseEntity.ok(ApiResponse.success("Đăng nhập thành công", res));
    }

    @PostMapping("/google")
    public ResponseEntity<ApiResponse<AuthResponse>> googleLogin(@Valid @RequestBody GoogleLoginRequest req) {
        AuthResponse res = authService.loginWithGoogle(req);
        return ResponseEntity.ok(ApiResponse.success("Đăng nhập bằng Google thành công", res));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        authService.sendPasswordResetCode(req);
        return ResponseEntity.ok(ApiResponse.success("Đã gửi mã xác thực về email của bạn", null));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        authService.resetPassword(req);
        return ResponseEntity.ok(ApiResponse.success("Đặt lại mật khẩu thành công", null));
    }

    @GetMapping("/profile")
    public ResponseEntity<ApiResponse<UserResponse>> getProfile(@RequestHeader("X-User-Id") Long userId) {
        UserResponse res = authService.getUserProfile(userId);
        return ResponseEntity.ok(ApiResponse.success(res));
    }

    @PutMapping("/profile")
    public ResponseEntity<ApiResponse<UserResponse>> updateProfile(
            @RequestHeader("X-User-Id") Long userId,
            @Valid @RequestBody com.roomily.auth.dto.request.UpdateProfileRequest req) {
        UserResponse res = authService.updateProfile(userId, req);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật thông tin thành công", res));
    }

    @PostMapping("/change-password")
    public ResponseEntity<ApiResponse<Void>> changePassword(
            @RequestHeader("X-User-Id") Long userId,
            @Valid @RequestBody com.roomily.auth.dto.request.ChangePasswordRequest req) {
        authService.changePassword(userId, req);
        return ResponseEntity.ok(ApiResponse.success("Đổi mật khẩu thành công", null));
    }

    @GetMapping("/users/{id}")
    public ResponseEntity<ApiResponse<UserResponse>> getUserInfo(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long requesterId,
            @RequestHeader("X-User-Role") String requesterRole) {
        UserResponse res = authService.getUserInfo(requesterId, id, requesterRole);
        return ResponseEntity.ok(ApiResponse.success(res));
    }

    @GetMapping("/landlord/status/{userId}")
    public ResponseEntity<ApiResponse<Map<String, String>>> getLandlordStatus(@PathVariable Long userId) {
        Map<String, String> res = authService.getUserStatus(userId);
        return ResponseEntity.ok(ApiResponse.success(res));
    }
    @GetMapping("/my-audit-logs")
    public ResponseEntity<ApiResponse<Page<AuditLogResponse>>> getMyAuditLogs(
            @RequestHeader(value = "X-User-Email", required = false) String email,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        Page<AuditLogResponse> page = auditLogService.searchByEmail(email, pageable);
        return ResponseEntity.ok(ApiResponse.success(page));
    }

}