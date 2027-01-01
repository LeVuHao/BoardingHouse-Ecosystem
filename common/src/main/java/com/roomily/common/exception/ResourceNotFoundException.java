package com.roomily.common.exception;

/**
 * Ngoại lệ không tìm thấy tài nguyên theo định danh yêu cầu (HTTP 404 Not Found).
 */
public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
