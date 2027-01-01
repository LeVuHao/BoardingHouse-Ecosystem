package com.roomily.common.exception;

/**
 * Ngoại lệ xác thực (HTTP 401 Unauthorized): sai thông tin đăng nhập, thiếu hoặc hết hạn token.
 */
public class UnauthorizedException extends RuntimeException {
    public UnauthorizedException(String message) {
        super(message);
    }
}
