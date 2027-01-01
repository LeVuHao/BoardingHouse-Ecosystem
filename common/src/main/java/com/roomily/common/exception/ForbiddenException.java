package com.roomily.common.exception;

/**
 * Ngoại lệ từ chối truy cập do thiếu quyền hạn vai trò hoặc không sở hữu tài nguyên (HTTP 403 Forbidden).
 */
public class ForbiddenException extends RuntimeException {
    public ForbiddenException(String message) {
        super(message);
    }
}
