package com.roomily.property.controller;

import com.roomily.common.dto.ApiResponse;
import com.roomily.property.dto.request.CreatePropertyRequest;
import com.roomily.property.dto.request.UpdatePropertyRequest;
import com.roomily.property.dto.response.PropertyResponse;
import com.roomily.property.dto.response.RoomResponse;
import com.roomily.property.service.AdminAuditLogger;
import com.roomily.property.service.AdminPropertyService;
import com.roomily.property.service.PropertyService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Controller cung cấp API quản lý khu trọ (tạo, xem, cập nhật, xóa) cho Chủ trọ
 * và endpoint thống kê tổng hợp dành cho nội bộ/Admin thông qua tầng Service.
 */
@RestController
@RequestMapping("/api/v1/properties")
@RequiredArgsConstructor
public class PropertyController {

    private final PropertyService propertyService;
    private final AdminPropertyService adminPropertyService;
    private final AdminAuditLogger auditLogger;

    @PostMapping
    public ResponseEntity<ApiResponse<PropertyResponse>> createProperty(
            @RequestHeader("X-User-Id") Long landlordId,
            @RequestHeader(value = "X-User-Email", required = false) String userEmail,
            HttpServletRequest request,
            @Valid @RequestBody CreatePropertyRequest req) {
        PropertyResponse res = propertyService.createProperty(landlordId, req);
        auditLogger.log(userEmail != null && !userEmail.isBlank() ? userEmail : "Chủ trọ #" + landlordId,
                AdminGuard.clientIp(request),
                "LANDLORD_CREATE_PROPERTY",
                "Chủ trọ đã tạo khu trọ mới: " + res.getTitle() + " (" + res.getAddress() + ")");
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo khu trọ mới thành công", res));
    }

    @GetMapping("/my-properties")
    public ResponseEntity<ApiResponse<List<PropertyResponse>>> getMyProperties(
            @RequestHeader("X-User-Id") Long landlordId) {
        List<PropertyResponse> list = propertyService.getMyProperties(landlordId);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<PropertyResponse>> getPropertyDetail(@PathVariable Long id) {
        PropertyResponse res = propertyService.getPropertyDetail(id);
        return ResponseEntity.ok(ApiResponse.success(res));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ApiResponse<PropertyResponse>> updateProperty(
            @RequestHeader("X-User-Id") Long landlordId,
            @RequestHeader(value = "X-User-Email", required = false) String userEmail,
            HttpServletRequest request,
            @PathVariable Long id,
            @RequestBody UpdatePropertyRequest req) {
        PropertyResponse res = propertyService.updateProperty(landlordId, id, req);
        auditLogger.log(userEmail != null && !userEmail.isBlank() ? userEmail : "Chủ trọ #" + landlordId,
                AdminGuard.clientIp(request),
                "LANDLORD_UPDATE_PROPERTY",
                "Chủ trọ đã cập nhật thông tin khu trọ: " + res.getTitle());
        return ResponseEntity.ok(ApiResponse.success("Cập nhật khu trọ thành công", res));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> deleteProperty(
            @RequestHeader("X-User-Id") Long landlordId,
            @RequestHeader(value = "X-User-Email", required = false) String userEmail,
            HttpServletRequest request,
            @PathVariable Long id) {
        String title = propertyService.deleteProperty(landlordId, id);
        auditLogger.log(userEmail != null && !userEmail.isBlank() ? userEmail : "Chủ trọ #" + landlordId,
                AdminGuard.clientIp(request),
                "LANDLORD_DELETE_PROPERTY",
                "Chủ trọ đã xóa khu trọ: " + title + " (ID: " + id + ")");
        return ResponseEntity.ok(ApiResponse.success("Xóa khu trọ thành công", null));
    }

    @GetMapping("/{id}/rooms")
    public ResponseEntity<ApiResponse<List<RoomResponse>>> getRoomsByProperty(@PathVariable Long id) {
        List<RoomResponse> list = propertyService.getRoomsByProperty(id);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @GetMapping("/admin/count")
    public ResponseEntity<ApiResponse<Map<String, Long>>> getAdminCount() {
        return ResponseEntity.ok(ApiResponse.success(adminPropertyService.getAdminCount()));
    }

    @GetMapping("/admin/analytics")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getAdminAnalytics() {
        return ResponseEntity.ok(ApiResponse.success(adminPropertyService.getAdminAnalytics()));
    }
}
