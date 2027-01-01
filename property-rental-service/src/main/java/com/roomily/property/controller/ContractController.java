package com.roomily.property.controller;

import com.roomily.common.dto.ApiResponse;
import com.roomily.property.dto.response.ContractResponse;
import com.roomily.property.service.ContractService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Controller cung cấp API quản lý hợp đồng thuê phòng và chấm dứt hợp đồng (thanh lý).
 */
@RestController
@RequestMapping("/api/v1/contracts")
@RequiredArgsConstructor
public class ContractController {

    private final ContractService contractService;

    /** Cư dân xem danh sách hợp đồng thuê của bản thân */
    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<ContractResponse>>> getMyContracts(
            @RequestHeader("X-User-Id") Long userId) {
        List<ContractResponse> list = contractService.getMyContracts(userId);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    /** Chủ trọ xem danh sách hợp đồng của các phòng mình quản lý */
    @GetMapping("/landlord")
    public ResponseEntity<ApiResponse<List<ContractResponse>>> getLandlordContracts(
            @RequestHeader("X-User-Id") Long landlordId) {
        List<ContractResponse> list = contractService.getLandlordContracts(landlordId);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    // Xem chi tiết hợp đồng
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<ContractResponse>> getContractDetail(@PathVariable Long id) {
        ContractResponse res = contractService.getContractDetail(id);
        return ResponseEntity.ok(ApiResponse.success(res));
    }

    // Thanh lý / Chấm dứt hợp đồng khi khách trả phòng
    @PutMapping("/{id}/terminate")
    public ResponseEntity<ApiResponse<ContractResponse>> terminateContract(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader(value = "X-User-Role", required = false) String userRole) {
        ContractResponse res = contractService.terminateContract(id, userId, userRole);
        return ResponseEntity.ok(ApiResponse.success("Thanh lý hợp đồng thành công! Phòng đã được cập nhật số chỗ trống.", res));
    }
}
