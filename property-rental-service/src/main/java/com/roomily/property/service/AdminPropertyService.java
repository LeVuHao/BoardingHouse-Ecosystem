package com.roomily.property.service;

import com.roomily.common.dto.ApiResponse;
import com.roomily.common.exception.BadRequestException;
import com.roomily.common.exception.ResourceNotFoundException;
import com.roomily.property.client.AuthClient;
import com.roomily.property.dto.response.AdminPropertyResponse;
import com.roomily.property.dto.response.LandlordInfo;
import com.roomily.property.entity.ForumPost;
import com.roomily.property.entity.ForumPostImage;
import com.roomily.property.entity.Property;
import com.roomily.property.entity.Room;
import com.roomily.property.entity.RoomImage;
import com.roomily.property.entity.Tenant;
import com.roomily.property.repository.ContractRepository;
import com.roomily.property.repository.ForumPostRepository;
import com.roomily.property.repository.PropertyRepository;
import com.roomily.property.repository.ReportRepository;
import com.roomily.property.repository.RoomRepository;
import com.roomily.property.repository.TenantRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Dịch vụ nghiệp vụ quản trị khu trọ, kiểm duyệt hiển thị và tổng hợp số liệu thống kê hệ thống.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminPropertyService {

    private static final Set<String> ALLOWED_STATUS = Set.of("ACTIVE", "HIDDEN");

    private final PropertyRepository propertyRepository;
    private final RoomRepository roomRepository;
    private final ContractRepository contractRepository;
    private final TenantRepository tenantRepository;
    private final ForumPostRepository forumPostRepository;
    private final ReportRepository reportRepository;
    private final AuthClient authClient;
    private final AdminNotifier adminNotifier;

    /**
     * Đếm tổng số khu trọ và phòng trọ đang hoạt động (loại trừ đã xóa mềm) cho trang tổng quan Admin.
     */
    @Transactional(readOnly = true)
    public Map<String, Long> getAdminCount() {
        Map<String, Long> result = new HashMap<>();
        result.put("totalProperties", propertyRepository.countByStatusNot("DELETED"));
        result.put("totalRooms", roomRepository.countByProperty_StatusNot("DELETED"));
        return result;
    }

    /**
     * Tổng hợp phân tích toàn hệ thống (tỷ lệ phòng trống/đã thuê, hợp đồng, bài đăng, khiếu nại và tăng trưởng 6 tháng).
     */
    @Transactional(readOnly = true)
    public Map<String, Object> getAdminAnalytics() {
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
        Set<Long> rentedRoomIds = new HashSet<>();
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
                .filter(p -> "APPROVED".equalsIgnoreCase(p.getModerationStatus())
                        && Boolean.TRUE.equals(p.getIsRented())
                        && !Boolean.TRUE.equals(p.getRoommateNeeded()))
                .count();
        long roommatePosts = posts.stream()
                .filter(p -> "APPROVED".equalsIgnoreCase(p.getModerationStatus())
                        && Boolean.TRUE.equals(p.getRoommateNeeded()))
                .count();
        long availablePosts = posts.stream()
                .filter(p -> "APPROVED".equalsIgnoreCase(p.getModerationStatus())
                        && !Boolean.TRUE.equals(p.getIsRented()))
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

        return result;
    }

    // ============ LIST ============
    @Transactional(readOnly = true)
    public Page<AdminPropertyResponse> list(String keyword, String status, Pageable pageable) {
        String kw = (keyword == null || keyword.isBlank()) ? null : "%" + keyword.trim().toLowerCase() + "%";
        String st = normalizeStatusFilter(status);

        Page<Property> page = propertyRepository.searchForAdmin(st, kw, pageable);

        Set<Long> landlordIds = page.getContent().stream()
                .map(Property::getLandlordId).collect(Collectors.toSet());
        Map<Long, LandlordInfo> landlords = fetchLandlords(landlordIds);

        return page.map(p -> toResponse(p, landlords.get(p.getLandlordId()), false));
    }

    // ============ DETAIL ============
    @Transactional(readOnly = true)
    public AdminPropertyResponse getDetail(Long id) {
        Property p = findNotDeleted(id);
        Map<Long, LandlordInfo> landlords = fetchLandlords(Set.of(p.getLandlordId()));
        return toResponse(p, landlords.get(p.getLandlordId()), true);
    }

    // ============ UPDATE STATUS (ẩn / hiện) ============
    @Transactional
    public AdminPropertyResponse updateStatus(Long id, String status, String reason) {
        String newStatus = status == null ? "" : status.trim().toUpperCase();
        if (!ALLOWED_STATUS.contains(newStatus)) {
            throw new BadRequestException("Trạng thái không hợp lệ. Chỉ chấp nhận: ACTIVE, HIDDEN");
        }
        Property p = findNotDeleted(id);

        p.setStatus(newStatus);
        p.setStatusReason("HIDDEN".equals(newStatus) && reason != null && !reason.isBlank() ? reason.trim() : null);
        propertyRepository.save(p);

        if ("HIDDEN".equals(newStatus)) {
            String why = p.getStatusReason() != null ? " Lý do: " + p.getStatusReason() : "";
            adminNotifier.notifyUser(p.getLandlordId(),
                    "Khu trọ của bạn đã bị tạm ẩn",
                    "Khu trọ \"" + p.getTitle() + "\" đã bị quản trị viên tạm ẩn khỏi hệ thống." + why,
                    "PROPERTY_HIDDEN", p.getId());
        } else {
            adminNotifier.notifyUser(p.getLandlordId(),
                    "Khu trọ của bạn đã hiển thị trở lại",
                    "Khu trọ \"" + p.getTitle() + "\" đã được quản trị viên hiển thị lại.",
                    "PROPERTY_VISIBLE", p.getId());
        }
        return toResponse(p, null, false);
    }

    // ============ DELETE (xóa mềm) ============
    @Transactional
    public String delete(Long id, String reason) {
        Property p = findNotDeleted(id);

        List<Long> roomIds = p.getRooms().stream().map(Room::getId).collect(Collectors.toList());
        if (!roomIds.isEmpty()) {
            if (contractRepository.existsByRoomIdInAndStatus(roomIds, "ACTIVE")
                    || tenantRepository.existsByRoomIdInAndIsStayingTrue(roomIds)) {
                throw new BadRequestException(
                        "Khu trọ đang có hợp đồng còn hiệu lực hoặc người đang thuê. Hãy tạm ẩn thay vì xóa.");
            }
            // Đóng các bài đăng diễn đàn gắn với khu trọ này
            for (ForumPost post : forumPostRepository.findByRoomIdIn(roomIds)) {
                if (!"DELETED".equals(post.getStatus())) {
                    post.setStatus("CLOSED");
                }
            }
        }

        p.setStatus("DELETED");
        p.setStatusReason(reason != null && !reason.isBlank() ? reason.trim() : null);
        propertyRepository.save(p);

        adminNotifier.notifyUser(p.getLandlordId(),
                "Khu trọ của bạn đã bị xóa",
                "Khu trọ \"" + p.getTitle() + "\" đã bị quản trị viên xóa khỏi hệ thống."
                        + (p.getStatusReason() != null ? " Lý do: " + p.getStatusReason() : ""),
                "PROPERTY_DELETED", p.getId());
        return p.getTitle();
    }

    // ============ HELPERS ============
    private Property findNotDeleted(Long id) {
        Property p = propertyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khu trọ"));
        if ("DELETED".equals(p.getStatus())) {
            throw new ResourceNotFoundException("Không tìm thấy khu trọ");
        }
        return p;
    }

    private String normalizeStatusFilter(String status) {
        if (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)) return null;
        String s = status.trim().toUpperCase();
        if (!ALLOWED_STATUS.contains(s)) {
            throw new BadRequestException("Bộ lọc trạng thái không hợp lệ. Chỉ chấp nhận: ACTIVE, HIDDEN");
        }
        return s;
    }

    private Map<Long, LandlordInfo> fetchLandlords(Set<Long> ids) {
        if (ids == null || ids.isEmpty()) return Collections.emptyMap();
        try {
            ApiResponse<List<LandlordInfo>> res = authClient.getUsersByIds(new ArrayList<>(ids));
            if (res != null && res.getData() != null) {
                return res.getData().stream()
                        .collect(Collectors.toMap(LandlordInfo::getId, u -> u, (a, b) -> a));
            }
        } catch (Exception ex) {
            log.warn("Auth-Service không khả dụng khi lấy thông tin chủ trọ: {}", ex.getMessage());
        }
        return Collections.emptyMap();
    }

    private String rentalState(Room r) {
        if ("MAINTENANCE".equals(r.getStatus())) return "MAINTENANCE";
        boolean occupied = "FULL".equals(r.getStatus())
                || (r.getCurrentOccupants() != null && r.getCurrentOccupants() > 0);
        return occupied ? "OCCUPIED" : "AVAILABLE";
    }

    private List<String> roomImageUrls(Room r) {
        if (r.getImages() == null) return Collections.emptyList();
        return r.getImages().stream()
                .sorted(Comparator.comparing((RoomImage i) -> !Boolean.TRUE.equals(i.getIsPrimary())))
                .map(RoomImage::getImageUrl)
                .collect(Collectors.toList());
    }

    private AdminPropertyResponse toResponse(Property p, LandlordInfo landlord, boolean withDetail) {
        List<Room> rooms = p.getRooms() != null ? p.getRooms() : Collections.emptyList();

        int available = 0, occupied = 0, maintenance = 0;
        for (Room r : rooms) {
            switch (rentalState(r)) {
                case "MAINTENANCE" -> maintenance++;
                case "OCCUPIED" -> occupied++;
                default -> available++;
            }
        }

        // Ảnh đại diện (list): chỉ lấy ảnh URL của phòng để tránh trả base64 nặng
        String thumbnail = rooms.stream()
                .flatMap(r -> roomImageUrls(r).stream())
                .filter(u -> u != null && !u.startsWith("data:"))
                .findFirst().orElse(null);

        AdminPropertyResponse.AdminPropertyResponseBuilder b = AdminPropertyResponse.builder()
                .id(p.getId())
                .title(p.getTitle())
                .description(p.getDescription())
                .address(p.getAddress())
                .city(p.getCity())
                .district(p.getDistrict())
                .ward(p.getWard())
                .utilities(p.getUtilities())
                .latitude(p.getLatitude())
                .longitude(p.getLongitude())
                .status(p.getStatus())
                .statusReason(p.getStatusReason())
                .createdAt(p.getCreatedAt())
                .landlordId(p.getLandlordId())
                .landlordName(landlord != null ? landlord.getFullName() : null)
                .landlordEmail(landlord != null ? landlord.getEmail() : null)
                .landlordPhone(landlord != null ? landlord.getPhoneNumber() : null)
                .landlordAvatar(landlord != null ? landlord.getAvatarUrl() : null)
                .landlordStatus(landlord != null ? landlord.getStatus() : null)
                .totalRooms(rooms.size())
                .availableRooms(available)
                .occupiedRooms(occupied)
                .maintenanceRooms(maintenance)
                .thumbnail(thumbnail);

        if (withDetail) {
            List<AdminPropertyResponse.RoomItem> roomItems = rooms.stream()
                    .map(r -> AdminPropertyResponse.RoomItem.builder()
                            .id(r.getId())
                            .roomNumber(r.getRoomNumber())
                            .price(r.getPrice())
                            .area(r.getArea())
                            .capacity(r.getCapacity())
                            .currentOccupants(r.getCurrentOccupants())
                            .status(r.getStatus())
                            .rentalState(rentalState(r))
                            .images(roomImageUrls(r))
                            .build())
                    .collect(Collectors.toList());

            // Gallery = ảnh các phòng + ảnh của bài đăng diễn đàn gắn với các phòng đó
            LinkedHashSet<String> gallery = new LinkedHashSet<>();
            for (Room r : rooms) gallery.addAll(roomImageUrls(r));
            List<Long> roomIds = rooms.stream().map(Room::getId).collect(Collectors.toList());
            if (!roomIds.isEmpty()) {
                for (ForumPost post : forumPostRepository.findByRoomIdIn(roomIds)) {
                    if (post.getImages() == null) continue;
                    for (ForumPostImage img : post.getImages()) {
                        if (img.getImageUrl() != null && !img.getImageUrl().isBlank()) {
                            gallery.add(img.getImageUrl());
                        }
                    }
                }
            }
            b.rooms(roomItems).gallery(new ArrayList<>(gallery));
        }
        return b.build();
    }
}
