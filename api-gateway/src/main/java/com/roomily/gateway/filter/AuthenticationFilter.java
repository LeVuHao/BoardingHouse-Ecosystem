package com.roomily.gateway.filter;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.core.io.buffer.DataBuffer;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
    
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.util.List;

/**
 * Bộ lọc bảo mật tập trung (GlobalFilter) tại API Gateway.
 * Thực hiện 3 nhiệm vụ chính trước khi chuyển tiếp request vào các microservice nội bộ:
 * 1. Chặn truy cập trực tiếp từ bên ngoài vào các endpoint nội bộ (/internal/**).
 * 2. Xác thực chữ ký JWT Bearer token đối với các route yêu cầu đăng nhập.
 * 3. Kiểm tra phân quyền ADMIN cho nhóm route quản trị và gắn thông tin định danh
 *    (X-User-Id, X-User-Role, X-User-Email) vào HTTP header gửi xuống service đích.
 */
@Component
public class AuthenticationFilter implements GlobalFilter, Ordered {

    @Value("${jwt.secret}")
    private String jwtSecret;

    private static final List<String> OPEN_ENDPOINTS = List.of(
            "/api/v1/auth/login",
            "/api/v1/auth/register",
            "/api/v1/auth/landlord/register",
            "/api/v1/auth/landlord-request",
            "/api/v1/auth/payment/sepay-webhook",
            "/api/v1/payments/sepay-webhook",
            "/api/v1/auth/google",
            "/api/v1/auth/forgot-password",
            "/api/v1/auth/reset-password",
            "/api/v1/rooms/search",
            "/api/v1/properties/search",
            "/ws",
            "/ws/"
    );

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        ServerHttpRequest request = exchange.getRequest();
        String path = request.getURI().getPath();

        // 0. Xóa các header danh tính nội bộ nếu client tự gửi lên để tránh giả mạo (header spoofing)
        ServerHttpRequest sanitizedRequest = request.mutate()
                .headers(headers -> {
                    headers.remove("X-User-Id");
                    headers.remove("X-User-Role");
                    headers.remove("X-User-Email");
                })
                .build();

        // 0.1 Endpoint nội bộ (service-to-service) không bao giờ được gọi từ bên ngoài
        if (path.contains("/internal/")) {
            return onError(exchange, "Bạn không có quyền truy cập tài nguyên này", HttpStatus.FORBIDDEN);
        }

        // 1. Check open/whitelisted endpoints
        if (isSecured(path, request.getMethod().name())) {
            // 2. Check Authorization header
            if (!request.getHeaders().containsKey(HttpHeaders.AUTHORIZATION)) {
                return onError(exchange, "Missing Authorization Header", HttpStatus.UNAUTHORIZED);
            }

            String authHeader = request.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
            if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                return onError(exchange, "Invalid Authorization Header format", HttpStatus.UNAUTHORIZED);
            }

            String token = authHeader.substring(7);
            try {
                Claims claims = validateAndGetClaims(token);
                String userId = claims.getSubject();
                String role = claims.get("role", String.class);
                String email = claims.get("email", String.class);

                // Role-based access control for admin endpoints
                if (path.startsWith("/api/v1/auth/admin")
                        || path.startsWith("/api/v1/admin")
                        || path.startsWith("/api/v1/properties/admin")) {
                    if (!"ADMIN".equalsIgnoreCase(role)) {
                        return onError(exchange, "Bạn không có quyền truy cập tài nguyên này", HttpStatus.FORBIDDEN);
                    }
                }

                // Mutate request with extracted user information headers
                ServerHttpRequest mutatedRequest = sanitizedRequest.mutate()
                        .header("X-User-Id", userId)
                        .header("X-User-Role", role)
                        .header("X-User-Email", email != null ? email : "")
                        .build();

                return chain.filter(exchange.mutate().request(mutatedRequest).build());
            } catch (Exception ex) {
                return onError(exchange, "Invalid or expired JWT token", HttpStatus.UNAUTHORIZED);
            }
        }

        return chain.filter(exchange.mutate().request(sanitizedRequest).build());
    }

    private boolean isSecured(String path, String method) {
        // GET requests to static uploads, rooms, properties, and forum feed details / search can be public
        if ("GET".equalsIgnoreCase(method)) {
            if (path.startsWith("/uploads/")) {
                return false;
            }
            if (path.startsWith("/api/v1/rooms") || path.startsWith("/api/v1/properties") || path.startsWith("/api/v1/rental/forum") || path.startsWith("/api/v1/rental/posts")
                    || path.startsWith("/api/v1/amenities")) {
                if (!path.contains("/my-") && !path.contains("/requests") && !path.contains("/messages")
                        && !path.contains("/conversation") && !path.contains("/admin")) {
                    return false;
                }
            }
        }

        return OPEN_ENDPOINTS.stream().noneMatch(path::startsWith);
    }

    private Claims validateAndGetClaims(String token) {
        byte[] keyBytes = Decoders.BASE64.decode(jwtSecret);
        Key key = Keys.hmacShaKeyFor(keyBytes);
        return Jwts.parserBuilder()
                .setSigningKey(key)
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    private Mono<Void> onError(ServerWebExchange exchange, String err, HttpStatus httpStatus) {
        ServerHttpResponse response = exchange.getResponse();
        response.setStatusCode(httpStatus);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        String safeErr = err == null ? "Unauthorized" : err.replace("\\", "\\\\").replace("\"", "\\\"");
        String code = httpStatus == HttpStatus.FORBIDDEN ? "ERR_FORBIDDEN" : "ERR_UNAUTHORIZED";
        String jsonResponse = String.format(
                "{\"status\": %d, \"code\": \"%s\", \"success\": false, \"message\": \"%s\", \"data\": null}",
                httpStatus.value(), code, safeErr);
        DataBuffer buffer = response.bufferFactory().wrap(jsonResponse.getBytes(StandardCharsets.UTF_8));
        return response.writeWith(Mono.just(buffer));
    }

    @Override
    public int getOrder() {
        return -100;
    }
}