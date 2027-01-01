package com.roomily.common.exception;

/**
 * Ngoại lệ dữ liệu hoặc tham số yêu cầu không hợp lệ (HTTP 400 Bad Request).
 */
public class BadRequestException extends RuntimeException {
    public BadRequestException(String message) {
        super(message);
    }
}
