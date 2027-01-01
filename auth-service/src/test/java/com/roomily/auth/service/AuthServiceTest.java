package com.roomily.auth.service;

import com.roomily.auth.dto.request.ChangePasswordRequest;
import com.roomily.auth.dto.request.CreateLandlordApplicationRequest;
import com.roomily.auth.dto.request.LoginRequest;
import com.roomily.auth.dto.request.RegisterRequest;
import com.roomily.auth.dto.request.ResetPasswordRequest;
import com.roomily.auth.dto.request.SepayWebhookRequest;
import com.roomily.auth.dto.response.AuthResponse;
import com.roomily.auth.dto.response.UserResponse;
import com.roomily.auth.entity.LandlordRegistrationRequest;
import com.roomily.auth.entity.User;
import com.roomily.auth.entity.VerificationCode;
import com.roomily.auth.repository.LandlordRegistrationRequestRepository;
import com.roomily.auth.repository.UserRepository;
import com.roomily.auth.repository.VerificationCodeRepository;
import com.roomily.auth.security.JwtUtil;
import com.roomily.common.exception.BadRequestException;
import com.roomily.common.exception.ConflictException;
import com.roomily.common.exception.ForbiddenException;
import com.roomily.common.exception.UnauthorizedException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private LandlordRegistrationRequestRepository landlordRegistrationRequestRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtUtil jwtUtil;
    @Mock
    private GoogleTokenVerifier googleTokenVerifier;
    @Mock
    private VerificationCodeRepository verificationCodeRepository;
    @Mock
    private MailService mailService;

    @InjectMocks
    private AuthService authService;

    @Test
    void register_success_assignsUserRoleAndEncodesPassword() {
        RegisterRequest req = RegisterRequest.builder()
                .email("tenant@roomily.test")
                .password("secret123")
                .fullName("Nguyen Van A")
                .phoneNumber("0901234567")
                .build();

        when(userRepository.existsByEmail("tenant@roomily.test")).thenReturn(false);
        when(passwordEncoder.encode("secret123")).thenReturn("$2a$10$encoded");
        when(userRepository.save(any(User.class))).thenAnswer(inv -> {
            User u = inv.getArgument(0);
            u.setId(10L);
            return u;
        });

        UserResponse res = authService.register(req);

        assertEquals(10L, res.getId());
        assertEquals("USER", res.getRole());
        assertEquals("ACTIVE", res.getStatus());
        verify(passwordEncoder).encode("secret123");
    }

    @Test
    void register_duplicateEmail_throwsBadRequest() {
        RegisterRequest req = RegisterRequest.builder()
                .email("dup@roomily.test")
                .password("secret123")
                .fullName("Dup User")
                .build();

        when(userRepository.existsByEmail("dup@roomily.test")).thenReturn(true);

        assertThrows(ConflictException.class, () -> authService.register(req));
        verify(userRepository, never()).save(any());
    }

    @Test
    void login_success_returnsJwtToken() {
        User user = User.builder()
                .id(1L)
                .email("user@roomily.test")
                .password("$2a$10$hash")
                .fullName("User Test")
                .role("USER")
                .status("ACTIVE")
                .provider("LOCAL")
                .build();

        when(userRepository.findByEmail("user@roomily.test")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("123456", "$2a$10$hash")).thenReturn(true);
        when(jwtUtil.generateToken(1L, "user@roomily.test", "USER", "User Test")).thenReturn("jwt-token-123");

        AuthResponse res = authService.login(LoginRequest.builder()
                .email("user@roomily.test")
                .password("123456")
                .build());

        assertEquals("jwt-token-123", res.getToken());
        assertEquals("USER", res.getUser().getRole());
    }

    @Test
    void login_suspendedAccount_throwsBadRequest() {
        User user = User.builder()
                .id(2L)
                .email("locked@roomily.test")
                .password("$2a$10$hash")
                .role("USER")
                .status("SUSPENDED")
                .provider("LOCAL")
                .build();

        when(userRepository.findByEmail("locked@roomily.test")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("123456", "$2a$10$hash")).thenReturn(true);

        assertThrows(ForbiddenException.class, () -> authService.login(
                LoginRequest.builder().email("locked@roomily.test").password("123456").build()));
    }

    @Test
    void changePassword_wrongCurrentPassword_throwsBadRequest() {
        User user = User.builder()
                .id(3L)
                .email("u3@roomily.test")
                .password("$2a$10$old")
                .provider("LOCAL")
                .build();

        when(userRepository.findById(3L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrongPass", "$2a$10$old")).thenReturn(false);

        ChangePasswordRequest req = ChangePasswordRequest.builder()
                .currentPassword("wrongPass")
                .newPassword("newPass123")
                .build();

        assertThrows(BadRequestException.class, () -> authService.changePassword(3L, req));
        verify(userRepository, never()).save(any());
    }

    @Test
    void changePassword_success_updatesEncodedPassword() {
        User user = User.builder()
                .id(3L)
                .email("u3@roomily.test")
                .password("$2a$10$old")
                .provider("LOCAL")
                .build();

        when(userRepository.findById(3L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("oldPass", "$2a$10$old")).thenReturn(true);
        when(passwordEncoder.encode("newPass123")).thenReturn("$2a$10$new");

        authService.changePassword(3L, ChangePasswordRequest.builder()
                .currentPassword("oldPass")
                .newPassword("newPass123")
                .build());

        assertEquals("$2a$10$new", user.getPassword());
        verify(userRepository).save(user);
    }

    @Test
    void resetPassword_expiredCode_throwsBadRequest() {
        User user = User.builder()
                .id(4L)
                .email("u4@roomily.test")
                .password("$2a$10$old")
                .provider("LOCAL")
                .build();
        VerificationCode expired = VerificationCode.builder()
                .id(1L)
                .userId(4L)
                .code("123456")
                .type(AuthService.CODE_TYPE_RESET_PASSWORD)
                .used(false)
                .expiresAt(LocalDateTime.now().minusMinutes(5))
                .build();

        when(userRepository.findByEmail("u4@roomily.test")).thenReturn(Optional.of(user));
        when(verificationCodeRepository.findTopByUserIdAndTypeOrderByIdDesc(4L, AuthService.CODE_TYPE_RESET_PASSWORD))
                .thenReturn(Optional.of(expired));

        assertThrows(BadRequestException.class, () -> authService.resetPassword(
                ResetPasswordRequest.builder()
                        .email("u4@roomily.test")
                        .code("123456")
                        .newPassword("newPass123")
                        .build()));
    }

    @Test
    void createLandlordRequest_existingAdminEmail_rejected() {
        User admin = User.builder()
                .id(1L)
                .email("admin@phongtro.vn")
                .role("ADMIN")
                .status("ACTIVE")
                .build();

        when(userRepository.existsByEmail("admin@phongtro.vn")).thenReturn(true);
        when(userRepository.findByEmail("admin@phongtro.vn")).thenReturn(Optional.of(admin));

        CreateLandlordApplicationRequest req = CreateLandlordApplicationRequest.builder()
                .email("admin@phongtro.vn")
                .fullName("Attacker")
                .phoneNumber("0900000001")
                .desiredPassword("hacked123")
                .build();

        assertThrows(ForbiddenException.class, () -> authService.createLandlordRequest(req));
        verify(landlordRegistrationRequestRepository, never()).save(any());
    }

    @Test
    void login_wrongPassword_throwsUnauthorized() {
        User user = User.builder()
                .id(1L)
                .email("user@roomily.test")
                .password("$2a$10$hash")
                .role("USER")
                .status("ACTIVE")
                .provider("LOCAL")
                .build();

        when(userRepository.findByEmail("user@roomily.test")).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("wrong", "$2a$10$hash")).thenReturn(false);

        assertThrows(UnauthorizedException.class, () -> authService.login(
                LoginRequest.builder().email("user@roomily.test").password("wrong").build()));
    }

    @Test
    void processSepayWebhook_outgoingTransfer_ignored() {
        SepayWebhookRequest webhook = SepayWebhookRequest.builder()
                .id(9001L)
                .transferType("out")
                .transferAmount(BigDecimal.valueOf(5000))
                .content("SEPAYLL123456")
                .build();

        boolean result = authService.processSepayWebhook(webhook, null);

        assertFalse(result);
        verify(landlordRegistrationRequestRepository, never()).findAll();
    }

    @Test
    void processSepayWebhook_alreadyApproved_isIdempotent() {
        LandlordRegistrationRequest approved = LandlordRegistrationRequest.builder()
                .id(5L)
                .email("landlord@roomily.test")
                .paymentCode("SEPAYLL88889999")
                .status("APPROVED")
                .paymentStatus("PAID")
                .amount(BigDecimal.valueOf(5000))
                .build();

        when(landlordRegistrationRequestRepository.findAll()).thenReturn(List.of(approved));

        SepayWebhookRequest webhook = SepayWebhookRequest.builder()
                .id(9002L)
                .transferType("in")
                .transferAmount(BigDecimal.valueOf(5000))
                .content("CK SEPAYLL88889999")
                .build();

        boolean result = authService.processSepayWebhook(webhook, null);

        assertTrue(result);
        verify(userRepository, never()).save(any());
    }
}
