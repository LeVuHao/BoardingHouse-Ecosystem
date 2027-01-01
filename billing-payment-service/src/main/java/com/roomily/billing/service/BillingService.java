package com.roomily.billing.service;

import com.roomily.billing.config.RabbitMQConfig;
import com.roomily.billing.dto.request.CreateBillRequest;
import com.roomily.billing.dto.request.SepayWebhookRequest;
import com.roomily.billing.dto.response.BillPaymentQrResponse;
import com.roomily.billing.dto.response.BillResponse;
import com.roomily.billing.entity.Bill;
import com.roomily.billing.entity.PaymentTransaction;
import com.roomily.billing.repository.BillRepository;
import com.roomily.billing.repository.PaymentTransactionRepository;
import com.roomily.common.exception.BadRequestException;
import com.roomily.common.exception.ConflictException;
import com.roomily.common.exception.ForbiddenException;
import com.roomily.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Dịch vụ nghiệp vụ hóa đơn, thanh toán VietQR/SePay Webhook (Idempotency),
 * xuất biên lai văn bản thuần (text/plain) và tra cứu giao dịch cho SOAP Endpoint.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class BillingService {

    private final BillRepository billRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final RabbitTemplate rabbitTemplate;

    @Value("${sepay.api-key:}")
    private String sepayApiKey;

    @Value("${sepay.webhook-token:}")
    private String sepayWebhookToken;

    @Value("${sepay.bank-code:BIDV}")
    private String bankCode;

    @Value("${sepay.bank-account:8890014407}")
    private String bankAccount;

    @Value("${sepay.account-holder:LE VU HAO}")
    private String accountHolder;

    private static String trimToNull(String val) {
        if (val == null) return null;
        String t = val.trim();
        return t.isEmpty() ? null : t;
    }

    private String buildVietQrUrl(String bank, String acc, BigDecimal amount, String addInfo, String holder) {
        String encodedHolder = URLEncoder.encode(holder != null ? holder : "", StandardCharsets.UTF_8);
        String encodedCode = URLEncoder.encode(addInfo != null ? addInfo : "", StandardCharsets.UTF_8);
        long amountLong = amount != null ? amount.longValue() : 0L;
        return String.format(
                "https://img.vietqr.io/image/%s-%s-compact2.png?amount=%d&addInfo=%s&accountName=%s",
                bank,
                acc,
                amountLong,
                encodedCode,
                encodedHolder
        );
    }

    /**
     * Tạo hóa đơn hàng tháng với các khoản phí bóc tách (phòng, điện, nước, rác, wifi, phụ phí).
     * Hỗ trợ 2 chế độ nhận tiền: PERSONAL_QR (mặc định dùng QR/STK cá nhân chủ trọ, xác nhận thủ công)
     * hoặc SEPAY_AUTO (dùng tài khoản SePay để Webhook tự động gạch nợ), đồng thời bắn sự kiện invoice.created.
     */
    @Transactional
    public BillResponse createBill(Long landlordId, CreateBillRequest req) {
        BigDecimal room = req.getRoomAmount() != null ? req.getRoomAmount() : BigDecimal.ZERO;
        BigDecimal elec = req.getElectricityAmount() != null ? req.getElectricityAmount() : BigDecimal.ZERO;
        BigDecimal water = req.getWaterAmount() != null ? req.getWaterAmount() : BigDecimal.ZERO;
        BigDecimal garbage = req.getGarbageAmount() != null ? req.getGarbageAmount() : BigDecimal.ZERO;
        BigDecimal wifi = req.getWifiAmount() != null ? req.getWifiAmount() : BigDecimal.ZERO;
        BigDecimal other = req.getOtherAmount() != null ? req.getOtherAmount() : BigDecimal.ZERO;
        BigDecimal total = room.add(elec).add(water).add(garbage).add(wifi).add(other);

        LocalDate issue = req.getIssueDate() != null ? req.getIssueDate() : LocalDate.now();
        String mode = "SEPAY_AUTO".equalsIgnoreCase(req.getPaymentMode()) ? "SEPAY_AUTO" : "PERSONAL_QR";

        // Trong chế độ SEPAY_AUTO: dùng tài khoản SePay tích hợp để Webhook tự đối soát giống luồng nâng cấp Chủ trọ.
        // Trong chế độ PERSONAL_QR: tôn trọng hoàn toàn thông tin ngân hàng/QR của chính chủ trọ, KHÔNG ghi đè bằng STK mặc định hệ thống.
        String bank = "SEPAY_AUTO".equals(mode) ? bankCode : trimToNull(req.getBankName());
        String account = "SEPAY_AUTO".equals(mode) ? bankAccount : trimToNull(req.getBankAccount());
        String owner = "SEPAY_AUTO".equals(mode) ? accountHolder : trimToNull(req.getBankOwner());

        Bill bill = Bill.builder()
                .contractId(req.getContractId())
                .roomId(req.getRoomId())
                .landlordId(landlordId)
                .tenantId(req.getTenantId())
                .monthYear(req.getMonthYear())
                .roomAmount(room)
                .electricityAmount(elec)
                .waterAmount(water)
                .garbageAmount(garbage)
                .wifiAmount(wifi)
                .otherAmount(other)
                .otherDescription(trimToNull(req.getOtherDescription()))
                .totalAmount(total)
                .status("UNPAID")
                .paymentMode(mode)
                .issueDate(issue)
                .dueDate(req.getDueDate())
                .bankName(bank)
                .bankAccount(account)
                .bankOwner(owner)
                .landlordZalo(trimToNull(req.getLandlordZalo()))
                .landlordFacebook(trimToNull(req.getLandlordFacebook()))
                .landlordEmail(trimToNull(req.getLandlordEmail()))
                .note(trimToNull(req.getNote()))
                .build();

        Bill saved = billRepository.save(bill);

        String uploadedQr = trimToNull(req.getQrImageUrl());
        if ("PERSONAL_QR".equals(mode) && uploadedQr != null) {
            saved.setQrImageUrl(uploadedQr);
        } else if (bank != null && account != null) {
            String paymentCode = "BILL" + saved.getId();
            saved.setQrImageUrl(buildVietQrUrl(bank, account, total, paymentCode, owner));
        }
        saved = billRepository.save(saved);

        publishEvent("invoice.created", saved.getTenantId(),
                "Hóa đơn tháng " + saved.getMonthYear() + " đã được tạo",
                "Tổng tiền: " + saved.getTotalAmount() + " đ. Hạn thanh toán: " + saved.getDueDate(),
                saved.getId());

        return BillResponse.fromEntity(saved);
    }

    public List<BillResponse> getBillsByTenant(Long tenantId) {
        return billRepository.findByTenantId(tenantId).stream()
                .sorted(Comparator.comparing(Bill::getId).reversed())
                .map(BillResponse::fromEntity)
                .collect(Collectors.toList());
    }

    public List<BillResponse> getBillsByLandlord(Long landlordId) {
        return billRepository.findByLandlordId(landlordId).stream()
                .sorted(Comparator.comparing(Bill::getId).reversed())
                .map(BillResponse::fromEntity)
                .collect(Collectors.toList());
    }

    /**
     * Người thuê gửi yêu cầu xác nhận đã chuyển khoản tới Chủ trọ
     */
    @Transactional
    public BillResponse requestPaymentConfirmation(Long tenantId, Long billId, String note, String proofImageUrl) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn với ID: " + billId));

        if (!bill.getTenantId().equals(tenantId)) {
            throw new ForbiddenException("Bạn không có quyền gửi yêu cầu xác nhận cho hóa đơn này");
        }
        if ("PAID".equalsIgnoreCase(bill.getStatus())) {
            throw new ConflictException("Hóa đơn này đã được xác nhận thanh toán trước đó");
        }

        bill.setStatus("PENDING_CONFIRM");
        bill.setTenantRequestedConfirmAt(LocalDateTime.now());
        if (trimToNull(note) != null) {
            bill.setTenantConfirmNote(note.trim());
        }
        if (trimToNull(proofImageUrl) != null) {
            bill.setTenantProofImageUrl(proofImageUrl.trim());
        }

        Bill saved = billRepository.save(bill);

        publishEvent("bill.confirm_requested", bill.getLandlordId(),
                "Khách thuê báo đã thanh toán hóa đơn #HDN-" + bill.getId(),
                "Hóa đơn kỳ " + bill.getMonthYear() + " (" + bill.getTotalAmount() + " đ) vừa được khách thuê gửi yêu cầu xác nhận chuyển khoản.",
                bill.getId());

        return BillResponse.fromEntity(saved);
    }

    @Transactional
    public BillResponse updateBillAmounts(Long landlordId, Long billId, CreateBillRequest req) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn với ID: " + billId));
        if (!bill.getLandlordId().equals(landlordId)) {
            throw new ForbiddenException("Bạn không có quyền chỉnh sửa hóa đơn này");
        }
        if ("PAID".equalsIgnoreCase(bill.getStatus())) {
            throw new ConflictException("Không thể chỉnh sửa hóa đơn đã thanh toán");
        }

        if (req.getRoomAmount() != null) bill.setRoomAmount(req.getRoomAmount().max(BigDecimal.ZERO));
        if (req.getElectricityAmount() != null) bill.setElectricityAmount(req.getElectricityAmount().max(BigDecimal.ZERO));
        if (req.getWaterAmount() != null) bill.setWaterAmount(req.getWaterAmount().max(BigDecimal.ZERO));
        if (req.getGarbageAmount() != null) bill.setGarbageAmount(req.getGarbageAmount().max(BigDecimal.ZERO));
        if (req.getWifiAmount() != null) bill.setWifiAmount(req.getWifiAmount().max(BigDecimal.ZERO));
        if (req.getOtherAmount() != null) bill.setOtherAmount(req.getOtherAmount().max(BigDecimal.ZERO));
        if (req.getOtherDescription() != null) bill.setOtherDescription(trimToNull(req.getOtherDescription()));
        if (req.getDueDate() != null) bill.setDueDate(req.getDueDate());
        if (req.getNote() != null) bill.setNote(trimToNull(req.getNote()));

        BigDecimal total = bill.getRoomAmount()
                .add(bill.getElectricityAmount())
                .add(bill.getWaterAmount())
                .add(bill.getGarbageAmount())
                .add(bill.getWifiAmount())
                .add(bill.getOtherAmount());
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Tổng tiền hóa đơn phải lớn hơn 0 đ");
        }
        bill.setTotalAmount(total);

        // Nếu đang dùng VietQR tạo tự động (không phải ảnh QR tự tải Base64), cập nhật lại số tiền trên QR
        String currentQr = bill.getQrImageUrl();
        boolean isCustomDataUri = currentQr != null && currentQr.startsWith("data:");
        if (!isCustomDataUri && bill.getBankName() != null && bill.getBankAccount() != null) {
            String paymentCode = "BILL" + bill.getId();
            bill.setQrImageUrl(buildVietQrUrl(bill.getBankName(), bill.getBankAccount(), total, paymentCode, bill.getBankOwner()));
        }

        Bill saved = billRepository.save(bill);
        String paymentCode = "BILL" + bill.getId();
        paymentTransactionRepository.findByVnpTxnRef(paymentCode).ifPresent(txn -> {
            txn.setAmount(total);
            paymentTransactionRepository.save(txn);
        });
        return BillResponse.fromEntity(saved);
    }

    @Transactional
    public BillResponse updateBillStatus(Long landlordId, Long billId, String status) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn với ID: " + billId));
        if (!bill.getLandlordId().equals(landlordId)) {
            throw new ForbiddenException("Bạn không có quyền cập nhật hóa đơn này");
        }
        String normalizedStatus = status.toUpperCase();
        String previousStatus = bill.getStatus();
        bill.setStatus(normalizedStatus);
        if ("UNPAID".equals(normalizedStatus)) {
            bill.setTenantRequestedConfirmAt(null);
        }
        Bill saved = billRepository.save(bill);

        String paymentCode = "BILL" + bill.getId();
        paymentTransactionRepository.findByVnpTxnRef(paymentCode).ifPresent(txn -> {
            txn.setStatus("PAID".equals(normalizedStatus) ? "SUCCESS" : "PENDING");
            paymentTransactionRepository.save(txn);
        });

        if ("PAID".equals(normalizedStatus)) {
            publishEvent("bill.paid", bill.getTenantId(),
                    "Hóa đơn tháng " + bill.getMonthYear() + " đã được xác nhận thanh toán",
                    "Chủ trọ đã xác nhận thu đủ tiền hóa đơn tháng " + bill.getMonthYear() + " (" + bill.getTotalAmount() + " đ).",
                    bill.getId());
        } else if ("UNPAID".equals(normalizedStatus) && "PENDING_CONFIRM".equalsIgnoreCase(previousStatus)) {
            publishEvent("bill.confirm_rejected", bill.getTenantId(),
                    "Chủ trọ chưa nhận được tiền hóa đơn #HDN-" + bill.getId(),
                    "Chủ trọ chưa xác nhận được khoản chuyển cho kỳ " + bill.getMonthYear() + ". Vui lòng kiểm tra lại giao dịch hoặc liên hệ chủ trọ.",
                    bill.getId());
        }

        return BillResponse.fromEntity(saved);
    }

    /**
     * Lấy thông tin mã QR & thanh toán cho người thuê (hỗ trợ cả QR cá nhân lẫn VietQR SePay tự động)
     */
    @Transactional
    public BillPaymentQrResponse createBillPaymentQR(Long userId, Long billId) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn với ID: " + billId));

        if (!bill.getTenantId().equals(userId)) {
            throw new ForbiddenException("Bạn không có quyền truy cập thanh toán hóa đơn này");
        }

        String mode = bill.getPaymentMode() != null ? bill.getPaymentMode() : "PERSONAL_QR";
        String targetBank = "SEPAY_AUTO".equalsIgnoreCase(mode) ? bankCode : bill.getBankName();
        String targetAccount = "SEPAY_AUTO".equalsIgnoreCase(mode) ? bankAccount : bill.getBankAccount();
        String targetHolder = "SEPAY_AUTO".equalsIgnoreCase(mode) ? accountHolder : bill.getBankOwner();

        String paymentCode = "BILL" + bill.getId();
        String qrUrl = bill.getQrImageUrl();

        if ((qrUrl == null || qrUrl.isBlank()) && targetBank != null && targetAccount != null) {
            qrUrl = buildVietQrUrl(targetBank, targetAccount, bill.getTotalAmount(), paymentCode, targetHolder);
            bill.setQrImageUrl(qrUrl);
            billRepository.save(bill);
        }

        // Chỉ tạo PaymentTransaction SePay cho chế độ SEPAY_AUTO hoặc khi có đầy đủ STK
        if ("SEPAY_AUTO".equalsIgnoreCase(mode) || (targetBank != null && targetAccount != null)) {
            PaymentTransaction txn = paymentTransactionRepository.findByVnpTxnRef(paymentCode).orElse(null);
            if (txn == null) {
                txn = PaymentTransaction.builder()
                        .userId(userId)
                        .billId(billId)
                        .transactionType("BILL_PAYMENT")
                        .amount(bill.getTotalAmount())
                        .paymentMethod("SEPAY_AUTO".equalsIgnoreCase(mode) ? "SEPAY_VIETQR" : "PERSONAL_TRANSFER")
                        .vnpTxnRef(paymentCode)
                        .status("PAID".equalsIgnoreCase(bill.getStatus()) ? "SUCCESS" : "PENDING")
                        .build();
            } else {
                txn.setAmount(bill.getTotalAmount());
                if ("PAID".equalsIgnoreCase(bill.getStatus())) {
                    txn.setStatus("SUCCESS");
                }
            }
            paymentTransactionRepository.save(txn);
        }

        return BillPaymentQrResponse.builder()
                .billId(bill.getId())
                .tenantId(bill.getTenantId())
                .monthYear(bill.getMonthYear())
                .amount(bill.getTotalAmount())
                .paymentCode(paymentCode)
                .paymentMode(mode)
                .qrImageUrl(qrUrl)
                .bankName(targetBank)
                .bankAccount(targetAccount)
                .accountHolder(targetHolder)
                .landlordZalo(bill.getLandlordZalo())
                .landlordFacebook(bill.getLandlordFacebook())
                .landlordEmail(bill.getLandlordEmail())
                .status(bill.getStatus())
                .build();
    }

    /**
     * Xử lý Webhook SePay bắn về khi người thuê chuyển khoản thanh toán hóa đơn (chế độ SEPAY_AUTO).
     * Kiểm tra chữ ký API Key, bóc tách mã hóa đơn dạng BILL<id> từ nội dung chuyển khoản,
     * đảm bảo Idempotency theo mã giao dịch SePay, cộng dồn tiền vào payment_transactions
     * và tự động cập nhật trạng thái PAID (đủ) hoặc PARTIALLY_PAID (thanh toán một phần).
     */
    @Transactional
    public boolean handleSepayWebhook(SepayWebhookRequest webhook, String authHeader) {
        if (webhook == null) return false;

        String expectedKey = (sepayApiKey != null && !sepayApiKey.isBlank()) ? sepayApiKey : sepayWebhookToken;
        if (expectedKey != null && !expectedKey.isBlank()) {
            if (authHeader == null || (!authHeader.contains(expectedKey) && !authHeader.equalsIgnoreCase("Apikey " + expectedKey))) {
                log.warn("[SePay Bill Webhook] Từ chối webhook do Authorization header không hợp lệ! Header: {}", authHeader);
                return false;
            }
        }

        if (webhook.getTransferAmount() == null || webhook.getTransferAmount().compareTo(BigDecimal.ZERO) <= 0) {
            log.info("[SePay Bill Webhook] Bỏ qua giao dịch không phải nạp tiền: {}", webhook);
            return false;
        }

        String content = (webhook.getContent() != null ? webhook.getContent() : "") + " "
                + (webhook.getCode() != null ? webhook.getCode() : "");
        String normalized = content.toUpperCase().replaceAll("[^A-Z0-9]", "");

        Matcher matcher = Pattern.compile("BILL(\\d+)").matcher(normalized);
        if (!matcher.find()) {
            log.warn("[SePay Bill Webhook] Không tìm thấy mã hóa đơn (BILL<id>) trong nội dung: {}", content);
            return false;
        }

        Long billId = Long.parseLong(matcher.group(1));
        Bill bill = billRepository.findById(billId).orElse(null);
        if (bill == null) {
            log.warn("[SePay Bill Webhook] Không tìm thấy hóa đơn ID: {} trong hệ thống", billId);
            return false;
        }

        String sepayTxnNo = webhook.getId() != null ? String.valueOf(webhook.getId()) : webhook.getReferenceCode();
        String txnRef = "SEPAY_" + (sepayTxnNo != null ? sepayTxnNo : (billId + "_" + System.currentTimeMillis()));
        if (sepayTxnNo != null && paymentTransactionRepository.findByVnpTxnRef(txnRef).isPresent()) {
            log.info("[SePay Bill Webhook] [Idempotent] Giao dịch SePay #{} đã được xử lý trước đó. Bỏ qua.", sepayTxnNo);
            return true;
        }

        if ("PAID".equalsIgnoreCase(bill.getStatus())) {
            log.info("[SePay Bill Webhook] [Idempotent] Hóa đơn #{} đã được gạch nợ PAID trước đó.", billId);
            return true;
        }

        PaymentTransaction txn = PaymentTransaction.builder()
                .userId(bill.getTenantId())
                .billId(bill.getId())
                .transactionType("BILL_PAYMENT")
                .vnpTxnRef(txnRef)
                .vnpTransactionNo(sepayTxnNo)
                .paymentMethod("SEPAY_VIETQR")
                .amount(webhook.getTransferAmount())
                .vnpResponseCode("00")
                .status("SUCCESS")
                .build();
        paymentTransactionRepository.save(txn);

        BigDecimal totalPaid = paymentTransactionRepository.findByBillId(billId).stream()
                .filter(t -> "SUCCESS".equalsIgnoreCase(t.getStatus()))
                .map(PaymentTransaction::getAmount)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (totalPaid.compareTo(bill.getTotalAmount()) >= 0) {
            bill.setStatus("PAID");
            billRepository.save(bill);

            publishEvent("bill.paid", bill.getLandlordId(),
                    "Hóa đơn tháng " + bill.getMonthYear() + " đã được thanh toán đủ",
                    "Đã nhận đủ số tiền: " + totalPaid + " đ cho hóa đơn tháng " + bill.getMonthYear() + " qua VietQR SePay.",
                    bill.getId());

            publishEvent("bill.paid", bill.getTenantId(),
                    "Thanh toán hóa đơn tháng " + bill.getMonthYear() + " thành công",
                    "Hệ thống đã tự động gạch nợ thành công hóa đơn tiền phòng tháng " + bill.getMonthYear() + ".",
                    bill.getId());
        } else {
            bill.setStatus("PARTIALLY_PAID");
            billRepository.save(bill);

            BigDecimal remaining = bill.getTotalAmount().subtract(totalPaid);
            publishEvent("bill.partial_paid", bill.getLandlordId(),
                    "Hóa đơn tháng " + bill.getMonthYear() + " vừa nhận thanh toán một phần",
                    "Đã nhận " + webhook.getTransferAmount() + " đ. Tổng đã thanh toán: " + totalPaid + " đ. Còn thiếu: " + remaining + " đ.",
                    bill.getId());

            publishEvent("bill.partial_paid", bill.getTenantId(),
                    "Ghi nhận thanh toán một phần hóa đơn tháng " + bill.getMonthYear(),
                    "Đã ghi nhận chuyển khoản " + webhook.getTransferAmount() + " đ. Số tiền còn lại cần đóng: " + remaining + " đ.",
                    bill.getId());
        }

        return true;
    }

    /**
     * Tra cứu thông tin giao dịch thanh toán theo mã tham chiếu vnpTxnRef (phục vụ SOAP Endpoint).
     */
    @Transactional(readOnly = true)
    public Optional<PaymentTransaction> findTransactionByVnpTxnRef(String vnpTxnRef) {
        if (vnpTxnRef == null || vnpTxnRef.isBlank()) {
            return Optional.empty();
        }
        return paymentTransactionRepository.findByVnpTxnRef(vnpTxnRef.trim());
    }

    /**
     * Kết xuất nội dung biên lai / hóa đơn dạng văn bản thuần (text/plain; charset=UTF-8)
     * phục vụ lưu trữ, in nhanh hoặc đối soát giữa người thuê và chủ trọ.
     */
    @Transactional(readOnly = true)
    public String generateBillReceiptText(Long requesterId, String requesterRole, Long billId) {
        Bill bill = billRepository.findById(billId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy hóa đơn với ID: " + billId));

        boolean isAdmin = "ADMIN".equalsIgnoreCase(requesterRole);
        boolean isOwner = bill.getTenantId().equals(requesterId) || bill.getLandlordId().equals(requesterId);
        if (!isAdmin && !isOwner) {
            throw new ForbiddenException("Bạn không có quyền xuất biên lai của hóa đơn này");
        }

        StringBuilder sb = new StringBuilder();
        sb.append("====================================================\n");
        sb.append("          BIEN LAI HOA DON PHONG TRO ROOMILY        \n");
        sb.append("====================================================\n");
        sb.append("Ma hoa don      : #HDN-").append(bill.getId()).append("\n");
        sb.append("Ma doi soat     : BILL").append(bill.getId()).append("\n");
        sb.append("Ky thanh toan   : ").append(bill.getMonthYear()).append("\n");
        sb.append("Ma hop dong     : #").append(bill.getContractId()).append(" | Ma phong: #").append(bill.getRoomId()).append("\n");
        sb.append("Trang thai      : ").append(bill.getStatus()).append("\n");
        sb.append("Che do thanh toan: ").append(bill.getPaymentMode()).append("\n");
        sb.append("Ngay phat hanh  : ").append(bill.getIssueDate()).append("\n");
        sb.append("Han thanh toan  : ").append(bill.getDueDate()).append("\n");
        sb.append("----------------------------------------------------\n");
        sb.append("CHI TIET KHOAN PHI (VND)\n");
        sb.append(" - Tien phong   : ").append(bill.getRoomAmount()).append("\n");
        sb.append(" - Tien dien    : ").append(bill.getElectricityAmount()).append("\n");
        sb.append(" - Tien nuoc    : ").append(bill.getWaterAmount()).append("\n");
        sb.append(" - Tien rac     : ").append(bill.getGarbageAmount()).append("\n");
        sb.append(" - Tien wifi    : ").append(bill.getWifiAmount()).append("\n");
        sb.append(" - Phu phi khac : ").append(bill.getOtherAmount());
        if (bill.getOtherDescription() != null) {
            sb.append(" (").append(bill.getOtherDescription()).append(")");
        }
        sb.append("\n");
        sb.append("----------------------------------------------------\n");
        sb.append("TONG CONG       : ").append(bill.getTotalAmount()).append(" VND\n");
        if (bill.getBankName() != null || bill.getBankAccount() != null) {
            sb.append("Ngan hang       : ").append(bill.getBankName() != null ? bill.getBankName() : "")
                    .append(" - STK: ").append(bill.getBankAccount() != null ? bill.getBankAccount() : "").append("\n");
        }
        sb.append("====================================================\n");
        return sb.toString();
    }

    private void publishEvent(String routingKey, Long userId, String title, String content, Long referenceId) {
        Map<String, Object> event = new HashMap<>();
        event.put("userId", userId);
        event.put("title", title);
        event.put("content", content);
        event.put("type", routingKey);
        event.put("referenceId", referenceId);
        try {
            rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, routingKey, event);
        } catch (Exception ex) {
            log.error("Failed to publish event [{}]: {}", routingKey, ex.getMessage());
        }
    }
}
