package com.roomily.property.service;

import com.roomily.common.exception.BadRequestException;
import com.roomily.common.exception.ForbiddenException;
import com.roomily.common.exception.ResourceNotFoundException;
import com.roomily.property.dto.request.CreatePropertyRequest;
import com.roomily.property.dto.request.CreateRoomRequest;
import com.roomily.property.dto.response.PropertyResponse;
import com.roomily.property.dto.response.RoomResponse;
import com.roomily.property.entity.ForumPost;
import com.roomily.property.entity.Property;
import com.roomily.property.entity.Room;
import com.roomily.property.entity.RoomImage;
import com.roomily.property.repository.ContractRepository;
import com.roomily.property.repository.ForumPostRepository;
import com.roomily.property.repository.PropertyRepository;
import com.roomily.property.repository.RoomImageRepository;
import com.roomily.property.repository.RoomRepository;
import com.roomily.property.repository.TenantRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Dịch vụ nghiệp vụ quản lý khu trọ, phòng trọ, hình ảnh và tìm kiếm công khai cho Chủ trọ và Người thuê.
 */
@Service
@RequiredArgsConstructor
public class PropertyService {

    private final PropertyRepository propertyRepository;
    private final RoomRepository roomRepository;
    private final RoomImageRepository roomImageRepository;
    private final ContractRepository contractRepository;
    private final TenantRepository tenantRepository;
    private final ForumPostRepository forumPostRepository;
    private final FileStorageService fileStorageService;

    @Transactional
    public PropertyResponse createProperty(Long landlordId, CreatePropertyRequest req) {
        Property property = Property.builder()
                .landlordId(landlordId)
                .title(req.getTitle())
                .description(req.getDescription())
                .address(req.getAddress())
                .city(req.getCity())
                .district(req.getDistrict())
                .ward(req.getWard())
                .utilities(req.getUtilities())
                .latitude(req.getLatitude())
                .longitude(req.getLongitude())
                .build();

        Property saved = propertyRepository.save(property);
        return PropertyResponse.fromEntity(saved);
    }

    public List<PropertyResponse> getMyProperties(Long landlordId) {
        return propertyRepository.findByLandlordIdAndStatusNot(landlordId, "DELETED").stream()
                .map(PropertyResponse::fromEntity)
                .collect(Collectors.toList());
    }

    public PropertyResponse getPropertyDetail(Long id) {
        Property p = propertyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin khu trọ"));
        if ("DELETED".equals(p.getStatus())) {
            throw new ResourceNotFoundException("Không tìm thấy thông tin khu trọ");
        }
        return PropertyResponse.fromEntity(p);
    }

    /**
     * Cập nhật thông tin khu trọ (partial update - chỉ cập nhật trường có giá trị)
     */
    @Transactional
    public PropertyResponse updateProperty(Long landlordId, Long propertyId, com.roomily.property.dto.request.UpdatePropertyRequest req) {
        Property p = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khu trọ"));
        if (!p.getLandlordId().equals(landlordId)) {
            throw new ForbiddenException("Bạn không có quyền chỉnh sửa khu trọ này");
        }
        if (req.getTitle() != null && !req.getTitle().isBlank()) p.setTitle(req.getTitle());
        if (req.getDescription() != null) p.setDescription(req.getDescription());
        if (req.getAddress() != null && !req.getAddress().isBlank()) p.setAddress(req.getAddress());
        if (req.getCity() != null && !req.getCity().isBlank()) p.setCity(req.getCity());
        if (req.getDistrict() != null && !req.getDistrict().isBlank()) p.setDistrict(req.getDistrict());
        if (req.getWard() != null && !req.getWard().isBlank()) p.setWard(req.getWard());
        if (req.getUtilities() != null) p.setUtilities(req.getUtilities());
        if (req.getLatitude() != null) p.setLatitude(req.getLatitude());
        if (req.getLongitude() != null) p.setLongitude(req.getLongitude());
        return PropertyResponse.fromEntity(propertyRepository.save(p));
    }

    @Transactional
    public RoomResponse createRoom(Long landlordId, CreateRoomRequest req) {
        Property property = propertyRepository.findById(req.getPropertyId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khu trọ"));

        if (!property.getLandlordId().equals(landlordId)) {
            throw new ForbiddenException("Bạn không có quyền thêm phòng vào khu trọ này");
        }

        Room room = Room.builder()
                .property(property)
                .roomNumber(req.getRoomNumber())
                .price(req.getPrice())
                .area(req.getArea())
                .capacity(req.getCapacity())
                .currentOccupants(0)
                .status("AVAILABLE")
                .build();

        Room savedRoom = roomRepository.save(room);

        if (req.getImageUrls() != null && !req.getImageUrls().isEmpty()) {
            boolean first = true;
            for (String url : req.getImageUrls()) {
                RoomImage image = RoomImage.builder()
                        .room(savedRoom)
                        .imageUrl(url)
                        .isPrimary(first)
                        .build();
                first = false;
                roomImageRepository.save(image);
                savedRoom.getImages().add(image);
            }
        }

        return RoomResponse.fromEntity(savedRoom);
    }

    /**
     * Cập nhật thông tin phòng (partial update)
     */
    @Transactional
    public RoomResponse updateRoom(Long landlordId, Long roomId, com.roomily.property.dto.request.UpdateRoomRequest req) {
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng trọ"));
        if (!room.getProperty().getLandlordId().equals(landlordId)) {
            throw new ForbiddenException("Bạn không có quyền chỉnh sửa phòng này");
        }
        if (req.getRoomNumber() != null && !req.getRoomNumber().isBlank()) room.setRoomNumber(req.getRoomNumber());
        if (req.getPrice() != null) room.setPrice(req.getPrice());
        if (req.getArea() != null) room.setArea(req.getArea());
        if (req.getCapacity() != null) room.setCapacity(req.getCapacity());
        if (req.getStatus() != null && (req.getStatus().equals("AVAILABLE") || req.getStatus().equals("MAINTENANCE"))) {
            room.setStatus(req.getStatus());
        }
        return RoomResponse.fromEntity(roomRepository.save(room));
    }

    /**
     * Thêm ảnh vào phòng trọ (append - không xóa ảnh cũ)
     */
    @Transactional
    public List<String> addRoomImages(Long landlordId, Long roomId, List<String> imageUrls) {
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng trọ"));
        if (!room.getProperty().getLandlordId().equals(landlordId)) {
            throw new ForbiddenException("Bạn không có quyền thêm ảnh cho phòng này");
        }
        boolean noPrimary = room.getImages().isEmpty();
        for (String url : imageUrls) {
            RoomImage image = RoomImage.builder()
                    .room(room)
                    .imageUrl(url)
                    .isPrimary(noPrimary)
                    .build();
            noPrimary = false;
            roomImageRepository.save(image);
            room.getImages().add(image);
        }
        return room.getImages().stream().map(RoomImage::getImageUrl).collect(Collectors.toList());
    }

    /**
     * Tải ảnh phòng trọ trực tiếp (MultipartFile upload)
     */
    @Transactional
    public List<String> uploadRoomImages(Long landlordId, Long roomId, List<MultipartFile> files) {
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng trọ"));
        if (!room.getProperty().getLandlordId().equals(landlordId)) {
            throw new ForbiddenException("Bạn không có quyền tải ảnh cho phòng này");
        }
        List<String> storedUrls = fileStorageService.storeRoomImages(roomId, files);
        return addRoomImages(landlordId, roomId, storedUrls);
    }

    public Page<RoomResponse> searchRooms(
            String city,
            String district,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            BigDecimal minArea,
            String status,
            Pageable pageable) {
        return roomRepository.searchRooms(city, district, minPrice, maxPrice, minArea, status, pageable)
                .map(RoomResponse::fromEntity);
    }

    public RoomResponse getRoomDetail(Long roomId) {
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy thông tin phòng trọ"));
        return RoomResponse.fromEntity(room);
    }

    public List<RoomResponse> getRoomsByProperty(Long propertyId) {
        return roomRepository.findByPropertyId(propertyId).stream()
                .filter(r -> !"DELETED".equals(r.getStatus()))
                .map(r -> {
                    RoomResponse resp = RoomResponse.fromEntity(r);
                    contractRepository.findByRoomId(r.getId()).stream()
                            .filter(c -> "ACTIVE".equalsIgnoreCase(c.getStatus()))
                            .findFirst()
                            .ifPresent(c -> {
                                resp.setActiveContractId(c.getId());
                                resp.setActiveTenantId(c.getTenantId());
                            });
                    return resp;
                })
                .collect(Collectors.toList());
    }

    /**
     * Chủ trọ xóa khu trọ (kiểm tra hợp đồng và người đang ở trước khi xóa)
     */
    @Transactional
    public String deleteProperty(Long landlordId, Long propertyId) {
        Property p = propertyRepository.findById(propertyId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy khu trọ"));
        if (!p.getLandlordId().equals(landlordId)) {
            throw new BadRequestException("Bạn không có quyền xóa khu trọ này");
        }
        if ("DELETED".equals(p.getStatus())) {
            throw new BadRequestException("Khu trọ này đã bị xóa trước đó");
        }

        List<Long> roomIds = p.getRooms().stream()
                .filter(r -> !"DELETED".equals(r.getStatus()))
                .map(Room::getId)
                .collect(Collectors.toList());
        if (!roomIds.isEmpty()) {
            if (contractRepository.existsByRoomIdInAndStatus(roomIds, "ACTIVE")
                    || tenantRepository.existsByRoomIdInAndIsStayingTrue(roomIds)) {
                throw new BadRequestException("Khu trọ đang có phòng có hợp đồng thuê còn hiệu lực hoặc người đang ở. Không thể xóa!");
            }
            // Đóng các bài đăng diễn đàn gắn với khu trọ này
            for (ForumPost post : forumPostRepository.findByRoomIdIn(roomIds)) {
                if (!"DELETED".equals(post.getStatus())) {
                    post.setStatus("CLOSED");
                }
            }
            for (Room room : p.getRooms()) {
                room.setStatus("DELETED");
            }
        }

        p.setStatus("DELETED");
        propertyRepository.save(p);
        return p.getTitle();
    }

    /**
     * Chủ trọ xóa phòng trọ (kiểm tra hợp đồng và người đang ở trước khi xóa)
     */
    @Transactional
    public String deleteRoom(Long landlordId, Long roomId) {
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy phòng trọ"));
        if (!room.getProperty().getLandlordId().equals(landlordId)) {
            throw new BadRequestException("Bạn không có quyền xóa phòng này");
        }
        if ("DELETED".equals(room.getStatus())) {
            throw new BadRequestException("Phòng này đã bị xóa trước đó");
        }
        if (contractRepository.existsByRoomIdAndStatus(roomId, "ACTIVE")
                || tenantRepository.existsByRoomIdAndIsStayingTrue(roomId)) {
            throw new BadRequestException("Phòng đang có hợp đồng thuê hoạt động hoặc có người đang ở. Không thể xóa!");
        }

        // Đóng bài đăng diễn đàn gắn với phòng này
        for (ForumPost post : forumPostRepository.findByRoomIdIn(List.of(roomId))) {
            if (!"DELETED".equals(post.getStatus())) {
                post.setStatus("CLOSED");
            }
        }

        room.setStatus("DELETED");
        roomRepository.save(room);
        return "Phòng " + room.getRoomNumber() + " (Khu: " + room.getProperty().getTitle() + ")";
    }
}
