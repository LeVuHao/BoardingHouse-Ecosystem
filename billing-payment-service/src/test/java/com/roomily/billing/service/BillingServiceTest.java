package com.roomily.billing.service;

import com.roomily.billing.dto.request.CreateBillRequest;
import com.roomily.billing.entity.Bill;
import com.roomily.billing.entity.PaymentTransaction;
import com.roomily.billing.repository.BillRepository;
import com.roomily.billing.repository.PaymentTransactionRepository;
import com.roomily.common.exception.ConflictException;
import com.roomily.common.exception.ForbiddenException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.amqp.rabbit.core.RabbitTemplate;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BillingServiceTest {

    @Mock
    private BillRepository billRepository;
    @Mock
    private PaymentTransactionRepository paymentTransactionRepository;
    @Mock
    private RabbitTemplate rabbitTemplate;

    @InjectMocks
    private BillingService billingService;

    @Test
    void generateBillReceiptText_ownerTenant_returnsFormattedPlainText() {
        Bill bill = Bill.builder()
                .id(12L)
                .contractId(4L)
                .roomId(8L)
                .landlordId(2L)
                .tenantId(9L)
                .monthYear("2026-12")
                .roomAmount(BigDecimal.valueOf(3000000))
                .electricityAmount(BigDecimal.valueOf(200000))
                .waterAmount(BigDecimal.valueOf(100000))
                .garbageAmount(BigDecimal.valueOf(50000))
                .wifiAmount(BigDecimal.valueOf(100000))
                .otherAmount(BigDecimal.ZERO)
                .totalAmount(BigDecimal.valueOf(3450000))
                .status("UNPAID")
                .paymentMode("SEPAY_AUTO")
                .issueDate(LocalDate.of(2026, 12, 1))
                .dueDate(LocalDate.of(2026, 12, 10))
                .build();

        when(billRepository.findById(12L)).thenReturn(Optional.of(bill));

        String text = billingService.generateBillReceiptText(9L, "USER", 12L);

        assertTrue(text.contains("#HDN-12"));
        assertTrue(text.contains("BILL12"));
        assertTrue(text.contains("3450000 VND"));
    }

    @Test
    void generateBillReceiptText_unrelatedUser_throwsForbidden() {
        Bill bill = Bill.builder().id(12L).landlordId(2L).tenantId(9L).build();
        when(billRepository.findById(12L)).thenReturn(Optional.of(bill));

        assertThrows(ForbiddenException.class,
                () -> billingService.generateBillReceiptText(99L, "USER", 12L));
    }

    @Test
    void updateBillAmounts_paidBill_throwsConflict() {
        Bill bill = Bill.builder().id(15L).landlordId(2L).tenantId(9L).status("PAID").build();
        when(billRepository.findById(15L)).thenReturn(Optional.of(bill));

        assertThrows(ConflictException.class,
                () -> billingService.updateBillAmounts(2L, 15L, new CreateBillRequest()));
    }

    @Test
    void findTransactionByVnpTxnRef_existingRef_returnsTransaction() {
        PaymentTransaction txn = PaymentTransaction.builder().vnpTxnRef("SEPAY_9001").status("SUCCESS").build();
        when(paymentTransactionRepository.findByVnpTxnRef("SEPAY_9001")).thenReturn(Optional.of(txn));

        Optional<PaymentTransaction> found = billingService.findTransactionByVnpTxnRef(" SEPAY_9001 ");

        assertTrue(found.isPresent());
        assertEquals("SUCCESS", found.get().getStatus());
    }
}
