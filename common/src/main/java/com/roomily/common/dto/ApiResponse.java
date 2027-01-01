package com.roomily.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Cấu trúc phản hồi REST API chuẩn dùng chung cho toàn bộ các microservice.
 * Bao gồm mã HTTP status, mã thông điệp quy ước (code), cờ success, thông báo, dữ liệu và thời gian phản hồi.
 *
 * @param <T> Kiểu dữ liệu payload trả về trong trường data
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApiResponse<T> {
    @Builder.Default
    private int status = MessageCode.SUCCESS.getHttpStatus();

    @Builder.Default
    private String code = MessageCode.SUCCESS.getCode();

    private boolean success;
    private String message;
    private T data;

    @Builder.Default
    private LocalDateTime timestamp = LocalDateTime.now();

    public static <T> ApiResponse<T> success(T data) {
        return ApiResponse.<T>builder()
                .status(MessageCode.SUCCESS.getHttpStatus())
                .code(MessageCode.SUCCESS.getCode())
                .success(true)
                .message("Success")
                .data(data)
                .timestamp(LocalDateTime.now())
                .build();
    }

    public static <T> ApiResponse<T> success(String message, T data) {
        return ApiResponse.<T>builder()
                .status(MessageCode.SUCCESS.getHttpStatus())
                .code(MessageCode.SUCCESS.getCode())
                .success(true)
                .message(message)
                .data(data)
                .timestamp(LocalDateTime.now())
                .build();
    }

    public static <T> ApiResponse<T> created(String message, T data) {
        return ApiResponse.<T>builder()
                .status(MessageCode.CREATED.getHttpStatus())
                .code(MessageCode.CREATED.getCode())
                .success(true)
                .message(message)
                .data(data)
                .timestamp(LocalDateTime.now())
                .build();
    }

    public static <T> ApiResponse<T> error(String message) {
        return error(MessageCode.BAD_REQUEST, message);
    }

    public static <T> ApiResponse<T> error(MessageCode messageCode, String message) {
        return ApiResponse.<T>builder()
                .status(messageCode.getHttpStatus())
                .code(messageCode.getCode())
                .success(false)
                .message(message != null && !message.isBlank() ? message : messageCode.getDefaultMessage())
                .data(null)
                .timestamp(LocalDateTime.now())
                .build();
    }

    public static <T> ApiResponse<T> error(int status, String code, String message) {
        return ApiResponse.<T>builder()
                .status(status)
                .code(code)
                .success(false)
                .message(message)
                .data(null)
                .timestamp(LocalDateTime.now())
                .build();
    }
}
