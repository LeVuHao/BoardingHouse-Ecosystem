package com.roomily.auth.client;

import com.roomily.common.dto.ApiResponse;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.Map;

/**
 * Feign Client gọi sang PROPERTY-RENTAL-SERVICE để lấy số liệu thống kê khu trọ, phòng trọ và hợp đồng phục vụ Dashboard Admin.
 */
@FeignClient(name = "PROPERTY-RENTAL-SERVICE")
public interface PropertyRentalClient {

    @GetMapping("/api/v1/properties/admin/count")
    ApiResponse<Map<String, Long>> getAdminPropertyCount();

    @GetMapping("/api/v1/properties/admin/analytics")
    ApiResponse<Map<String, Object>> getAdminPropertyAnalytics();
}
