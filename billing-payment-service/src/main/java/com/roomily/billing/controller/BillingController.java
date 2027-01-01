package com.roomily.billing.controller;

import com.roomily.billing.dto.request.CreateBillRequest;
import com.roomily.billing.dto.request.SepayWebhookRequest;
import com.roomily.billing.dto.response.BillPaymentQrResponse;
import com.roomily.billing.dto.response.BillResponse;
import com.roomily.billing.service.BillingService;
import com.roomily.common.dto.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Controller quản lý hóa đơn hàng tháng, sinh mã VietQR, tiếp nhận SePay Webhook
 * và xuất biên lai văn bản thuần (text/plain) trong Billing & Payment Service.
 */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class BillingController {

    private final BillingService billingService;

    // --- BILLS CRUD ---
    @PostMapping("/bills")
    public ResponseEntity<ApiResponse<BillResponse>> createBill(
            @RequestHeader("X-User-Id") Long landlordId,
            @Valid @RequestBody CreateBillRequest req) {
        BillResponse res = billingService.createBill(landlordId, req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.created("Tạo hóa đơn thành công", res));
    }

    @GetMapping("/bills/my-bills")
    public ResponseEntity<ApiResponse<List<BillResponse>>> getMyBills(
            @RequestHeader("X-User-Id") Long tenantId) {
        List<BillResponse> list = billingService.getBillsByTenant(tenantId);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @GetMapping("/bills/landlord-bills")
    public ResponseEntity<ApiResponse<List<BillResponse>>> getLandlordBills(
            @RequestHeader("X-User-Id") Long landlordId) {
        List<BillResponse> list = billingService.getBillsByLandlord(landlordId);
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @PatchMapping("/bills/{billId}/status")
    public ResponseEntity<ApiResponse<BillResponse>> updateBillStatus(
            @RequestHeader("X-User-Id") Long landlordId,
            @PathVariable Long billId,
            @RequestParam String status) {
        BillResponse res = billingService.updateBillStatus(landlordId, billId, status);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật trạng thái hóa đơn thành công", res));
    }

    /**
     * Chủ trọ điều chỉnh số tiền các khoản phí của hóa đơn chưa thanh toán.
     */
    @PutMapping("/bills/{billId}")
    public ResponseEntity<ApiResponse<BillResponse>> updateBillAmounts(
            @RequestHeader("X-User-Id") Long landlordId,
            @PathVariable Long billId,
            @RequestBody CreateBillRequest req) {
        BillResponse res = billingService.updateBillAmounts(landlordId, billId, req);
        return ResponseEntity.ok(ApiResponse.success("Cập nhật số tiền hóa đơn thành công", res));
    }

    /**
     * Người thuê gửi yêu cầu xác nhận đã chuyển khoản cho Chủ trọ.
     */
    @PostMapping("/bills/{billId}/request-confirmation")
    public ResponseEntity<ApiResponse<BillResponse>> requestConfirmation(
            @RequestHeader("X-User-Id") Long tenantId,
            @PathVariable Long billId,
            @RequestBody(required = false) Map<String, String> body) {
        String note = body != null ? body.get("note") : null;
        String proofImageUrl = body != null ? body.get("proofImageUrl") : null;
        BillResponse res = billingService.requestPaymentConfirmation(tenantId, billId, note, proofImageUrl);
        return ResponseEntity.ok(ApiResponse.success("Đã gửi yêu cầu xác nhận thanh toán tới chủ trọ!", res));
    }

    /**
     * Xuất biên lai hóa đơn dưới dạng văn bản thuần (text/plain) phục vụ kiểm thử đa định dạng (JSON / XML / Text) và in nhanh.
     */
    @GetMapping(value = "/bills/{billId}/receipt-text", produces = "text/plain; charset=UTF-8")
    public ResponseEntity<String> exportBillReceiptText(
            @RequestHeader("X-User-Id") Long userId,
            @RequestHeader(value = "X-User-Role", required = false) String userRole,
            @PathVariable Long billId) {
        String receipt = billingService.generateBillReceiptText(userId, userRole, billId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=bill-" + billId + ".txt")
                .contentType(new MediaType(MediaType.TEXT_PLAIN, StandardCharsets.UTF_8))
                .body(receipt);
    }

    // --- SEPAY / PERSONAL VIETQR PAYMENT ---
    @GetMapping("/bills/{billId}/qr")
    public ResponseEntity<ApiResponse<BillPaymentQrResponse>> getBillPaymentQr(
            @RequestHeader("X-User-Id") Long userId,
            @PathVariable Long billId) {
        BillPaymentQrResponse qr = billingService.createBillPaymentQR(userId, billId);
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin QR thanh toán thành công", qr));
    }

    @PostMapping("/bills/{billId}/qr")
    public ResponseEntity<ApiResponse<BillPaymentQrResponse>> createBillPaymentQrPost(
            @RequestHeader("X-User-Id") Long userId,
            @PathVariable Long billId) {
        BillPaymentQrResponse qr = billingService.createBillPaymentQR(userId, billId);
        return ResponseEntity.ok(ApiResponse.success("Lấy thông tin QR thanh toán thành công", qr));
    }

    @PostMapping("/payments/sepay-webhook")
    public ResponseEntity<Map<String, Object>> handleSepayWebhook(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody SepayWebhookRequest webhook) {
        boolean success = billingService.handleSepayWebhook(webhook, authHeader);
        Map<String, Object> res = new HashMap<>();
        res.put("success", success);
        res.put("message", success ? "Xử lý gạch nợ hóa đơn thành công" : "Bỏ qua hoặc không khớp giao dịch hóa đơn");
        return ResponseEntity.ok(res);
    }
}
