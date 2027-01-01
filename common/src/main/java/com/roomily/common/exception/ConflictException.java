package com.roomily.common.exception;

/**
 * Ngoại lệ xung đột dữ liệu/trạng thái (HTTP 409 Conflict): trùng email, hết chỗ trống, hoặc thao tác lặp lại.
 */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
