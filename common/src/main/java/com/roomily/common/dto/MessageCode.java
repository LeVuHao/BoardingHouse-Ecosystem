package com.roomily.common.dto;

import lombok.Getter;

/**
 * Bảng quy ước mã thông điệp chuẩn (Message Code) và HTTP Status Code dùng thống nhất
 * giữa API Gateway và toàn bộ các microservice trong hệ thống Roomily.
 */
@Getter
public enum MessageCode {

    SUCCESS(200, "SUCCESS", "Thao tác thành công"),
    CREATED(201, "CREATED", "Tạo tài nguyên thành công"),

    BAD_REQUEST(400, "ERR_BAD_REQUEST", "Yêu cầu không hợp lệ"),
    VALIDATION_ERROR(400, "ERR_VALIDATION", "Dữ liệu đầu vào không hợp lệ"),
    UNAUTHORIZED(401, "ERR_UNAUTHORIZED", "Chưa xác thực hoặc thông tin đăng nhập không chính xác"),
    FORBIDDEN(403, "ERR_FORBIDDEN", "Bạn không có quyền truy cập hoặc thực hiện hành động này"),
    NOT_FOUND(404, "ERR_NOT_FOUND", "Không tìm thấy tài nguyên yêu cầu"),
    CONFLICT(409, "ERR_CONFLICT", "Xung đột dữ liệu hoặc trạng thái tài nguyên không hợp lệ"),
    INTERNAL_ERROR(500, "ERR_INTERNAL_SERVER", "Lỗi hệ thống nội bộ, vui lòng thử lại sau");

    private final int httpStatus;
    private final String code;
    private final String defaultMessage;

    MessageCode(int httpStatus, String code, String defaultMessage) {
        this.httpStatus = httpStatus;
        this.code = code;
        this.defaultMessage = defaultMessage;
    }
}
