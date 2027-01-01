package com.roomily.auth.service;

import com.roomily.auth.dto.request.ForgotPasswordRequest;
import com.roomily.auth.dto.request.GoogleLoginRequest;
import com.roomily.auth.dto.request.LandlordRegisterRequest;
import com.roomily.auth.dto.request.LoginRequest;
import com.roomily.auth.dto.request.RegisterRequest;
import com.roomily.auth.dto.request.ResetPasswordRequest;
import com.roomily.auth.dto.response.AuthResponse;
import com.roomily.auth.dto.response.UserResponse;
import com.roomily.auth.entity.User;
import com.roomily.auth.entity.VerificationCode;
import com.roomily.auth.repository.UserRepository;
import com.roomily.auth.repository.VerificationCodeRepository;
import com.roomily.auth.security.JwtUtil;
import com.roomily.common.exception.BadRequestException;
import com.roomily.common.exception.ConflictException;
import com.roomily.common.exception.ForbiddenException;
import com.roomily.common.exception.ResourceNotFoundException;
import com.roomily.common.exception.UnauthorizedException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Dịch vụ cốt lõi xử lý đăng ký, xác thực mật khẩu BCrypt / Google OAuth2, sinh JWT,
 * khôi phục mật khẩu OTP và đối soát kích hoạt Chủ trọ tự động qua SePay Webhook (Idempotency).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    public static final String CODE_TYPE_RESET_PASSWORD = "PASSWORD_RESET";
    private static final List<String> VALID_ROLES = List.of("USER", "LANDLORD");
    private static final int CODE_EXPIRE_MINUTES = 10;

    private final UserRepository userRepository;
    private final com.roomily.auth.repository.LandlordRegistrationRequestRepository landlordRegistrationRequestRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final GoogleTokenVerifier googleTokenVerifier;
    private final VerificationCodeRepository verificationCodeRepository;
    private final MailService mailService;

    private final SecureRandom secureRandom = new SecureRandom();

    /**
     * Tạo đơn đăng ký / nâng cấp tài khoản lên Chủ trọ (LANDLORD).
     * Sinh mã thanh toán duy nhất dạng SEPAYLL... với mức phí mặc định 5.000 đ để đối soát qua VietQR SePay.
     */
    @Transactional
    public com.roomily.auth.dto.response.LandlordRegistrationResponse createLandlordRequest(com.roomily.auth.dto.request.CreateLandlordApplicationRequest req) {
        boolean userExists = userRepository.existsByEmail(req.getEmail().trim().toLowerCase());
        if (userExists) {
            User existing = userRepository.findByEmail(req.getEmail().trim().toLowerCase()).orElse(null);
            if (existing != null && "LANDLORD".equalsIgnoreCase(existing.getRole())) {
                throw new ConflictException("Email này đã có tài khoản chủ trọ trong hệ thống");
            }
            if (existing != null && "ADMIN".equalsIgnoreCase(existing.getRole())) {
                throw new ForbiddenException("Không thể tạo đơn đăng ký chủ trọ cho tài khoản quản trị viên");
            }
            if (existing != null && "SUSPENDED".equalsIgnoreCase(existing.getStatus())) {
                throw new ForbiddenException("Tài khoản đang bị khóa, vui lòng liên hệ quản trị viên");
            }
        } else {
            if (req.getDesiredPassword() == null || req.getDesiredPassword().trim().length() < 6) {
                throw new BadRequestException("Tài khoản mới bắt buộc phải nhập mật khẩu từ 6 ký tự trở lên");
            }
        }

        // Sinh mã thanh toán độc nhất không dấu gạch: SEPAYLL<timestamp 6 so cuoi><random 4 so>
        String randomSuffix = String.format("%04d", secureRandom.nextInt(10000));
        String code = "SEPAYLL" + (System.currentTimeMillis() % 1000000) + randomSuffix;

        java.math.BigDecimal reqAmount = (req.getAmount() != null && req.getAmount().compareTo(java.math.BigDecimal.ZERO) > 0)
                ? req.getAmount()
                : java.math.BigDecimal.valueOf(5000);

        String encodedPassword = (req.getDesiredPassword() != null && !req.getDesiredPassword().trim().isEmpty())
                ? passwordEncoder.encode(req.getDesiredPassword().trim())
                : null;

        com.roomily.auth.entity.LandlordRegistrationRequest request = com.roomily.auth.entity.LandlordRegistrationRequest.builder()
                .fullName(req.getFullName().trim())
                .email(req.getEmail().trim().toLowerCase())
                .phoneNumber(req.getPhoneNumber().trim())
                .idCardNumber(req.getIdCardNumber() != null ? req.getIdCardNumber().trim() : null)
                .desiredPassword(encodedPassword)
                .amount(reqAmount)
                .paymentCode(code)
                .paymentStatus("PENDING")
                .status("PENDING")
                .channel("ONLINE_QR")
                .build();

        com.roomily.auth.entity.LandlordRegistrationRequest saved = landlordRegistrationRequestRepository.save(request);
        return com.roomily.auth.dto.response.LandlordRegistrationResponse.fromEntity(saved);
    }

    public com.roomily.auth.dto.response.LandlordRegistrationResponse getLandlordRequestByCode(String code) {
        com.roomily.auth.entity.LandlordRegistrationRequest req = landlordRegistrationRequestRepository.findByPaymentCode(code)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy yêu cầu đăng ký với mã: " + code));
        return com.roomily.auth.dto.response.LandlordRegistrationResponse.fromEntity(req);
    }

    @org.springframework.beans.factory.annotation.Value("${sepay.api-key:}")
    private String sepayApiKey;

    @org.springframework.beans.factory.annotation.Value("${sepay.webhook-token:}")
    private String sepayWebhookToken;

    @Transactional
    public boolean processSepayWebhook(com.roomily.auth.dto.request.SepayWebhookRequest webhook) {
        return processSepayWebhook(webhook, null);
    }

    /**
     * Xử lý Webhook từ SePay khi có giao dịch chuyển khoản vào tài khoản hệ thống.
     * Quy trình gồm: xác thực API Key -> kiểm tra tiền vào -> chống xử lý trùng (Idempotency)
     * -> khớp mã thanh toán SEPAYLL trên đơn PENDING -> kiểm tra đủ số tiền -> nâng cấp quyền LANDLORD.
     */
    @Transactional
    public boolean processSepayWebhook(com.roomily.auth.dto.request.SepayWebhookRequest webhook, String authHeader) {
        if (webhook == null) return false;

        // 1. Kiểm tra xác thực Webhook Token / API Key (nếu hệ thống có cấu hình)
        String expectedKey = (sepayApiKey != null && !sepayApiKey.isBlank()) ? sepayApiKey.trim() : (sepayWebhookToken != null ? sepayWebhookToken.trim() : "");
        if (!expectedKey.isBlank()) {
            if (!matchesWebhookKey(authHeader, expectedKey)) {
                log.warn("[SePay Webhook] Từ chối webhook: Authorization header không khớp API Key!");
                return false;
            }
        } else {
            log.warn("[SePay Webhook] SEPAY_API_KEY/SEPAY_WEBHOOK_TOKEN chưa được cấu hình — chạy ở chế độ tương thích demo");
        }

        // 2. Kiểm tra loại giao dịch: chỉ xử lý tiền vào và transferAmount > 0
        if (webhook.getTransferType() != null && !webhook.getTransferType().isBlank()
                && !"in".equalsIgnoreCase(webhook.getTransferType().trim())) {
            log.info("[SePay Webhook] Bỏ qua giao dịch không phải tiền vào (transferType={})", webhook.getTransferType());
            return false;
        }
        if (webhook.getTransferAmount() == null || webhook.getTransferAmount().compareTo(java.math.BigDecimal.ZERO) <= 0) {
            log.info("[SePay Webhook] Bỏ qua giao dịch không phải nạp tiền: {}", webhook);
            return false;
        }

        String content = webhook.getContent() != null ? webhook.getContent().toUpperCase() : "";
        String code = webhook.getCode() != null ? webhook.getCode().toUpperCase() : "";
        String normalizedContent = content.replaceAll("[^A-Z0-9]", "");
        String normalizedCode = code.replaceAll("[^A-Z0-9]", "");

        // 3. XỬ LÝ IDEMPOTENCY: Nếu đơn đã được APPROVED trước đó (SePay retry)
        java.util.List<com.roomily.auth.entity.LandlordRegistrationRequest> allRequests =
                landlordRegistrationRequestRepository.findAll();

        for (com.roomily.auth.entity.LandlordRegistrationRequest req : allRequests) {
            String pCode = req.getPaymentCode() != null ? req.getPaymentCode().toUpperCase() : "";
            String normalizedPCode = pCode.replaceAll("[^A-Z0-9]", "");

            if (!pCode.isBlank() && (
                    content.contains(pCode) ||
                    code.contains(pCode) ||
                    (!normalizedPCode.isEmpty() && (normalizedContent.contains(normalizedPCode) || normalizedCode.contains(normalizedPCode)))
            )) {
                if ("APPROVED".equalsIgnoreCase(req.getStatus())) {
                    log.info("[SePay Webhook] [Idempotent] Đơn đăng ký #{} (Mã {}) đã được kích hoạt trước đó. Xác nhận thành công để SePay không gửi lại.",
                            req.getId(), req.getPaymentCode());
                    return true;
                }
            }
        }

        // 4. Tìm kiếm đơn PENDING để đối soát nội dung
        com.roomily.auth.entity.LandlordRegistrationRequest matchedRequest = null;
        for (com.roomily.auth.entity.LandlordRegistrationRequest req : allRequests) {
            if (!"PENDING".equalsIgnoreCase(req.getStatus())) continue;

            String pCode = req.getPaymentCode() != null ? req.getPaymentCode().toUpperCase() : "";
            String normalizedPCode = pCode.replaceAll("[^A-Z0-9]", "");

            if (!pCode.isBlank() && (
                    content.contains(pCode) ||
                    code.contains(pCode) ||
                    (!normalizedPCode.isEmpty() && (normalizedContent.contains(normalizedPCode) || normalizedCode.contains(normalizedPCode)))
            )) {
                matchedRequest = req;
                break;
            }
        }

        if (matchedRequest == null) {
            log.warn("[SePay Webhook] Không tìm thấy đơn đăng ký PENDING nào khớp với nội dung: {}", content);
            return false;
        }

        // 5. ĐỐI SOÁT SỐ TIỀN: Chắc chắn tiền chuyển phải >= số tiền yêu cầu của đơn
        if (matchedRequest.getAmount() != null && webhook.getTransferAmount().compareTo(matchedRequest.getAmount()) < 0) {
            log.warn("[SePay Webhook] Số tiền thanh toán không đủ cho đơn ID {}: nhận được {} đ, yêu cầu {} đ",
                    matchedRequest.getId(), webhook.getTransferAmount(), matchedRequest.getAmount());
            matchedRequest.setAdminNote((matchedRequest.getAdminNote() != null ? matchedRequest.getAdminNote() + " | " : "")
                    + "Cảnh báo thiếu tiền: Nhận " + webhook.getTransferAmount() + "đ (Yêu cầu " + matchedRequest.getAmount() + "đ)");
            landlordRegistrationRequestRepository.save(matchedRequest);
            return false;
        }

        log.info("[SePay Webhook] Khớp đơn đăng ký ID: {}, Email: {}, Số tiền: {}", 
                matchedRequest.getId(), matchedRequest.getEmail(), webhook.getTransferAmount());

        // 6. Kích hoạt User thành LANDLORD
        String email = matchedRequest.getEmail().trim().toLowerCase();
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            user = User.builder()
                    .email(email)
                    .fullName(matchedRequest.getFullName().trim())
                    .phoneNumber(matchedRequest.getPhoneNumber())
                    .idCardNumber(matchedRequest.getIdCardNumber())
                    .password(matchedRequest.getDesiredPassword() != null ? matchedRequest.getDesiredPassword() : passwordEncoder.encode("123456"))
                    .role("LANDLORD")
                    .status("ACTIVE")
                    .provider("LOCAL")
                    .emailVerified(true)
                    .build();
        } else {
            if ("ADMIN".equalsIgnoreCase(user.getRole())) {
                log.warn("[SePay Webhook] Từ chối thay đổi vai trò tài khoản ADMIN: {}", email);
                return false;
            }
            if ("SUSPENDED".equalsIgnoreCase(user.getStatus())) {
                log.warn("[SePay Webhook] Từ chối tự mở khóa tài khoản đang bị SUSPENDED: {}", email);
                return false;
            }
            user.setRole("LANDLORD");
            if (matchedRequest.getPhoneNumber() != null && !matchedRequest.getPhoneNumber().isBlank()) {
                user.setPhoneNumber(matchedRequest.getPhoneNumber());
            }
            if (matchedRequest.getIdCardNumber() != null && !matchedRequest.getIdCardNumber().isBlank()) {
                user.setIdCardNumber(matchedRequest.getIdCardNumber());
            }
            // Không ghi đè mật khẩu của tài khoản đã tồn tại để ngăn chiếm đoạt tài khoản
            if ((user.getPassword() == null || user.getPassword().isBlank())
                    && matchedRequest.getDesiredPassword() != null && !matchedRequest.getDesiredPassword().isBlank()) {
                user.setPassword(matchedRequest.getDesiredPassword());
            }
        }
        userRepository.save(user);

        // 7. Cập nhật trạng thái đơn
        matchedRequest.setStatus("APPROVED");
        matchedRequest.setPaymentStatus("PAID");
        matchedRequest.setAdminNote((matchedRequest.getAdminNote() != null ? matchedRequest.getAdminNote() + " | " : "") 
                + "Tự động kích hoạt qua SePay Webhook (Mã GD: " + webhook.getId() + " - " + webhook.getGateway() + ")");
        landlordRegistrationRequestRepository.save(matchedRequest);

        log.info("[SePay Webhook] Đã kích hoạt tài khoản Chủ trọ thành công cho email: {}", email);
        return true;
    }

    @Transactional
    public UserResponse register(RegisterRequest req) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new ConflictException("Email đã được sử dụng");
        }

        User user = User.builder()
                .email(req.getEmail())
                .password(passwordEncoder.encode(req.getPassword()))
                .fullName(req.getFullName())
                .phoneNumber(req.getPhoneNumber())
                .role("USER")
                .status("ACTIVE")
                .build();

        User savedUser = userRepository.save(user);
        return UserResponse.fromEntity(savedUser);
    }

    @Transactional
    public UserResponse registerLandlord(LandlordRegisterRequest req) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new ConflictException("Email đã được sử dụng");
        }

        User user = User.builder()
                .email(req.getEmail())
                .password(passwordEncoder.encode(req.getPassword()))
                .fullName(req.getFullName())
                .phoneNumber(req.getPhoneNumber())
                .idCardNumber(req.getIdCardNumber())
                .role("LANDLORD")
                .status("ACTIVE")
                .build();

        User savedUser = userRepository.save(user);
        return UserResponse.fromEntity(savedUser);
    }

    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new UnauthorizedException("Email hoặc mật khẩu không chính xác"));

        if ("GOOGLE".equalsIgnoreCase(user.getProvider()) || user.getPassword() == null) {
            throw new BadRequestException("Tài khoản này đăng nhập bằng Google, vui lòng dùng 'Tiếp tục với Google'");
        }

        if (!passwordEncoder.matches(req.getPassword(), user.getPassword())) {
            throw new UnauthorizedException("Email hoặc mật khẩu không chính xác");
        }

        if ("SUSPENDED".equalsIgnoreCase(user.getStatus())) {
            throw new ForbiddenException("Tài khoản của bạn đã bị khóa do vi phạm quy định");
        }

        return buildAuthResponse(user);
    }

    @Transactional
    public AuthResponse loginWithGoogle(GoogleLoginRequest req) {
        GoogleTokenVerifier.GoogleProfile profile = googleTokenVerifier.verify(req.getIdToken());

        return userRepository.findByEmail(profile.email())
                .map(user -> {
                    if (user.getProviderId() == null) {
                        user.setProviderId(profile.sub());
                    }
                    if (user.getPhoneNumber() == null && req.getPhoneNumber() != null) {
                        user.setPhoneNumber(req.getPhoneNumber());
                    }
                    return buildAuthResponse(user);
                })
                .orElseGet(() -> createGoogleUser(req, profile));
    }

    private AuthResponse createGoogleUser(GoogleLoginRequest req, GoogleTokenVerifier.GoogleProfile profile) {
        String role = req.getRole() == null ? "USER" : req.getRole().toUpperCase();
        if (!VALID_ROLES.contains(role)) {
            throw new BadRequestException("Vai trò không hợp lệ");
        }

        boolean missingInfo = isBlank(req.getPhoneNumber())
                || ("LANDLORD".equals(role) && isBlank(req.getIdCardNumber()));

        if (missingInfo) {
            return AuthResponse.builder()
                    .token(null)
                    .user(null)
                    .needsProfile(true)
                    .build();
        }

        User user = User.builder()
                .email(profile.email())
                .password(null)
                .fullName(profile.name() == null || profile.name().isBlank()
                        ? profile.email().substring(0, profile.email().indexOf('@'))
                        : profile.name())
                .phoneNumber(req.getPhoneNumber())
                .idCardNumber("LANDLORD".equals(role) ? req.getIdCardNumber() : null)
                .role(role)
                .status("ACTIVE")
                .provider("GOOGLE")
                .providerId(profile.sub())
                .emailVerified(true)
                .build();

        User savedUser = userRepository.save(user);
        return buildAuthResponse(savedUser);
    }

    private AuthResponse buildAuthResponse(User user) {
        if ("SUSPENDED".equalsIgnoreCase(user.getStatus())) {
            throw new ForbiddenException("Tài khoản của bạn đã bị khóa do vi phạm quy định");
        }
        String token = jwtUtil.generateToken(user.getId(), user.getEmail(), user.getRole(), user.getFullName());
        return AuthResponse.builder()
                .token(token)
                .user(UserResponse.fromEntity(user))
                .needsProfile(false)
                .build();
    }

    @Transactional
    public void sendPasswordResetCode(ForgotPasswordRequest req) {
        User user = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new BadRequestException("Email chưa được đăng ký"));

        if ("GOOGLE".equalsIgnoreCase(user.getProvider()) || user.getPassword() == null) {
            throw new BadRequestException("Tài khoản này đăng nhập bằng Google, không thể đặt lại mật khẩu");
        }

        String code = generateCode();
        verificationCodeRepository.deleteByUserIdAndType(user.getId(), CODE_TYPE_RESET_PASSWORD);
        verificationCodeRepository.save(VerificationCode.builder()
                .userId(user.getId())
                .code(code)
                .type(CODE_TYPE_RESET_PASSWORD)
                .used(false)
                .expiresAt(LocalDateTime.now().plusMinutes(CODE_EXPIRE_MINUTES))
                .build());

        mailService.sendPasswordResetCode(user.getEmail(), code);
    }

    @Transactional
    public void resetPassword(ResetPasswordRequest req) {
        User user = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new BadRequestException("Email chưa được đăng ký"));

        if ("GOOGLE".equalsIgnoreCase(user.getProvider()) || user.getPassword() == null) {
            throw new BadRequestException("Tài khoản này đăng nhập bằng Google, không thể đặt lại mật khẩu");
        }

        VerificationCode code = verificationCodeRepository
                .findTopByUserIdAndTypeOrderByIdDesc(user.getId(), CODE_TYPE_RESET_PASSWORD)
                .orElseThrow(() -> new BadRequestException("Vui lòng yêu cầu mã xác thực trước"));

        if (code.isUsed() || code.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new BadRequestException("Mã xác thực không hợp lệ hoặc đã hết hạn");
        }
        if (!code.getCode().equals(req.getCode())) {
            throw new BadRequestException("Mã xác thực không chính xác");
        }

        code.setUsed(true);
        verificationCodeRepository.save(code);

        user.setPassword(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(user);
    }

    @Transactional
    public void changePassword(Long userId, com.roomily.auth.dto.request.ChangePasswordRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        if ("GOOGLE".equalsIgnoreCase(user.getProvider()) || user.getPassword() == null) {
            throw new BadRequestException("Tài khoản này đăng nhập bằng Google, không thể đổi mật khẩu");
        }

        if (!passwordEncoder.matches(req.getCurrentPassword(), user.getPassword())) {
            throw new BadRequestException("Mật khẩu hiện tại không chính xác");
        }

        if (req.getNewPassword() == null || req.getNewPassword().length() < 6) {
            throw new BadRequestException("Mật khẩu mới phải có ít nhất 6 ký tự");
        }

        user.setPassword(passwordEncoder.encode(req.getNewPassword()));
        userRepository.save(user);
    }

    public UserResponse getUserProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        return UserResponse.fromEntity(user);
    }

    @Transactional
    public UserResponse updateProfile(Long userId, com.roomily.auth.dto.request.UpdateProfileRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));

        if (req.getFullName() != null && !req.getFullName().isBlank()) {
            user.setFullName(req.getFullName().trim());
        }
        if (req.getPhoneNumber() != null) {
            user.setPhoneNumber(req.getPhoneNumber().trim());
        }
        if (req.getIdCardNumber() != null) {
            user.setIdCardNumber(req.getIdCardNumber().trim());
        }
        if (req.getAvatarUrl() != null) {
            user.setAvatarUrl(req.getAvatarUrl().trim());
        }

        User updated = userRepository.save(user);
        return UserResponse.fromEntity(updated);
    }

    public UserResponse getUserInfo(Long requesterId, Long targetId, String requesterRole) {
        boolean privileged = "LANDLORD".equalsIgnoreCase(requesterRole) || "ADMIN".equalsIgnoreCase(requesterRole);
        if (!privileged && !targetId.equals(requesterId)) {
            throw new ForbiddenException("Bạn không có quyền xem thông tin người dùng khác");
        }
        User user = userRepository.findById(targetId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        return UserResponse.fromEntity(user);
    }

    public Map<String, String> getUserStatus(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy người dùng"));
        Map<String, String> result = new HashMap<>();
        result.put("role", user.getRole());
        result.put("status", user.getStatus());
        return result;
    }
    private String generateCode() {
        return String.format("%06d", secureRandom.nextInt(1_000_000));
    }

    private boolean matchesWebhookKey(String authHeader, String expectedKey) {
        if (authHeader == null || authHeader.isBlank()) {
            return false;
        }
        String candidate = authHeader.trim();
        if (candidate.regionMatches(true, 0, "Apikey ", 0, 7)) {
            candidate = candidate.substring(7).trim();
        } else if (candidate.regionMatches(true, 0, "Bearer ", 0, 7)) {
            candidate = candidate.substring(7).trim();
        }
        return java.security.MessageDigest.isEqual(
                candidate.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                expectedKey.getBytes(java.nio.charset.StandardCharsets.UTF_8)
        );
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
