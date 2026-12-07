package com.roomily.property.controller;

import com.roomily.common.dto.ApiResponse;
import com.roomily.property.dto.request.CreatePropertyRequest;
import com.roomily.property.dto.request.CreateRoomRequest;
import com.roomily.property.dto.request.UpdatePropertyRequest;
import com.roomily.property.dto.response.PropertyResponse;
import com.roomily.property.dto.response.RoomResponse;
import com.roomily.property.entity.ForumPost;
import com.roomily.property.entity.Room;
import com.roomily.property.entity.Tenant;
import com.roomily.property.repository.ContractRepository;
import com.roomily.property.repository.ForumPostRepository;
import com.roomily.property.repository.PropertyRepository;
import com.roomily.property.repository.ReportRepository;
import com.roomily.property.repository.RoomRepository;
import com.roomily.property.repository.TenantRepository;
import com.roomily.property.service.PropertyService;
import com.roomily.property.service.AdminAuditLogger;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/properties")
@RequiredArgsConstructor
public class PropertyController {

    private final PropertyService propertyService;
    private final PropertyRepository propertyRepository;
    private final RoomRepository roomRepository;
    private final ContractRepository contractRepository;
    private final TenantRepository tenantRepository;
    private final ForumPostRepository forumPostRepository;
    private final ReportRepository reportRepository;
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
                .body(ApiResponse.success("Tạo khu trọ mới thành công", res));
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

    // [HUY] Cập nhật thông tin khu trọ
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

    // [HUY] Xóa khu trọ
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
        Map<String, Long> result = new HashMap<>();
        result.put("totalProperties", propertyRepository.countByStatusNot("DELETED"));
        result.put("totalRooms", roomRepository.countByProperty_StatusNot("DELETED"));
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @GetMapping("/admin/analytics")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getAdminAnalytics() {
        Map<String, Object> result = new LinkedHashMap<>();

        long totalProperties = propertyRepository.countByStatusNot("DELETED");
        List<Room> rooms = roomRepository.findAll().stream()
                .filter(r -> r.getProperty() != null && !"DELETED".equalsIgnoreCase(r.getProperty().getStatus()))
                .toList();

        List<Tenant> allTenants = tenantRepository.findAll();
        long activeTenants = allTenants.stream().filter(t -> Boolean.TRUE.equals(t.getIsStaying())).count();
        List<com.roomily.property.entity.Contract> allContracts = contractRepository.findAll();
        long totalContracts = allContracts.size();
        long activeContracts = allContracts.stream()
                .filter(c -> "ACTIVE".equalsIgnoreCase(c.getStatus()))
                .count();
        java.util.Set<Long> rentedRoomIds = new java.util.HashSet<>();
        for (com.roomily.property.entity.Contract c : allContracts) {
            if ("ACTIVE".equalsIgnoreCase(c.getStatus()) && c.getRoomId() != null) {
                rentedRoomIds.add(c.getRoomId());
            }
        }
        for (Tenant t : allTenants) {
            if (Boolean.TRUE.equals(t.getIsStaying()) && t.getRoomId() != null) {
                rentedRoomIds.add(t.getRoomId());
            }
        }

        long totalRooms = rooms.size();
        long rentedRooms = rooms.stream()
                .filter(r -> "RENTED".equalsIgnoreCase(r.getStatus())
                        || "FULL".equalsIgnoreCase(r.getStatus())
                        || (r.getCurrentOccupants() != null && r.getCurrentOccupants() > 0)
                        || rentedRoomIds.contains(r.getId()))
                .count();
        long otherRooms = rooms.stream()
                .filter(r -> !rentedRoomIds.contains(r.getId())
                        && !"RENTED".equalsIgnoreCase(r.getStatus())
                        && !"FULL".equalsIgnoreCase(r.getStatus())
                        && (r.getCurrentOccupants() == null || r.getCurrentOccupants() == 0)
                        && !"AVAILABLE".equalsIgnoreCase(r.getStatus()))
                .count();
        long availableRooms = Math.max(0L, totalRooms - rentedRooms - otherRooms);

        List<ForumPost> posts = forumPostRepository.findAll().stream()
                .filter(p -> !"DELETED".equalsIgnoreCase(p.getStatus()))
                .toList();
        long totalPosts = posts.size();
        long approvedPosts = posts.stream().filter(p -> "APPROVED".equalsIgnoreCase(p.getModerationStatus())).count();
        long pendingPosts = posts.stream().filter(p -> "PENDING".equalsIgnoreCase(p.getModerationStatus())).count();
        long rejectedPosts = posts.stream().filter(p -> "REJECTED".equalsIgnoreCase(p.getModerationStatus())).count();
        long rentedPosts = posts.stream()
                .filter(p -> "APPROVED".equalsIgnoreCase(p.getModerationStatus()) && Boolean.TRUE.equals(p.getIsRented()) && !Boolean.TRUE.equals(p.getRoommateNeeded()))
                .count();
        long roommatePosts = posts.stream()
                .filter(p -> "APPROVED".equalsIgnoreCase(p.getModerationStatus()) && Boolean.TRUE.equals(p.getRoommateNeeded()))
                .count();
        long availablePosts = posts.stream()
                .filter(p -> "APPROVED".equalsIgnoreCase(p.getModerationStatus()) && !Boolean.TRUE.equals(p.getIsRented()))
                .count();

        DateTimeFormatter ymFmt = DateTimeFormatter.ofPattern("yyyy-MM");
        Map<String, Long> tenantsByMonth = new LinkedHashMap<>();
        Map<String, Long> postsByMonth = new LinkedHashMap<>();
        YearMonth now = YearMonth.now();
        for (int i = 5; i >= 0; i--) {
            String key = now.minusMonths(i).format(ymFmt);
            tenantsByMonth.put(key, 0L);
            postsByMonth.put(key, 0L);
        }

        for (Tenant t : allTenants) {
            if (t.getCreatedAt() != null) {
                String k = t.getCreatedAt().format(ymFmt);
                if (tenantsByMonth.containsKey(k)) {
                    tenantsByMonth.put(k, tenantsByMonth.get(k) + 1);
                }
            }
        }
        for (ForumPost p : posts) {
            if (p.getCreatedAt() != null) {
                String k = p.getCreatedAt().format(ymFmt);
                if (postsByMonth.containsKey(k)) {
                    postsByMonth.put(k, postsByMonth.get(k) + 1);
                }
            }
        }

        result.put("totalProperties", totalProperties);
        result.put("totalRooms", totalRooms);
        result.put("rentedRooms", rentedRooms);
        result.put("availableRooms", availableRooms);
        result.put("otherRooms", otherRooms);

        result.put("activeTenants", activeTenants);
        result.put("totalTenantsEver", (long) allTenants.size());
        result.put("totalContracts", totalContracts);
        result.put("activeContracts", activeContracts);

        result.put("totalPosts", totalPosts);
        result.put("approvedPosts", approvedPosts);
        result.put("pendingPosts", pendingPosts);
        result.put("rejectedPosts", rejectedPosts);
        result.put("availablePosts", availablePosts);
        result.put("roommatePosts", roommatePosts);
        result.put("rentedPosts", rentedPosts);

        result.put("pendingReports", reportRepository.countByStatus("PENDING"));
        result.put("resolvedReports", reportRepository.countByStatus("RESOLVED"));
        result.put("dismissedReports", reportRepository.countByStatus("DISMISSED"));

        result.put("tenantsByMonth", tenantsByMonth);
        result.put("postsByMonth", postsByMonth);

        return ResponseEntity.ok(ApiResponse.success(result));
    }
}
