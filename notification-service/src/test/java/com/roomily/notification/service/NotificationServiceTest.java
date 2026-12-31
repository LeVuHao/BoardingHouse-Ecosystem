package com.roomily.notification.service;

import com.roomily.common.exception.BadRequestException;
import com.roomily.notification.consumer.NotificationConsumer;
import com.roomily.notification.entity.Notification;
import com.roomily.notification.repository.NotificationRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private NotificationRepository notificationRepository;

    @InjectMocks
    private NotificationService notificationService;

    @Test
    void markAsRead_ownerUser_marksNotificationRead() {
        Notification notification = Notification.builder()
                .id(10L)
                .userId(5L)
                .title("Hóa đơn mới")
                .content("Kỳ tháng 12")
                .type("INVOICE_CREATED")
                .isRead(false)
                .build();

        when(notificationRepository.findById(10L)).thenReturn(Optional.of(notification));
        when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> inv.getArgument(0));

        Notification result = notificationService.markAsRead(10L, 5L);

        assertTrue(result.getIsRead());
        verify(notificationRepository).save(notification);
    }

    @Test
    void markAsRead_otherUser_throwsBadRequest() {
        Notification notification = Notification.builder()
                .id(10L)
                .userId(5L)
                .title("Hóa đơn mới")
                .type("INVOICE_CREATED")
                .isRead(false)
                .build();

        when(notificationRepository.findById(10L)).thenReturn(Optional.of(notification));

        assertThrows(BadRequestException.class, () -> notificationService.markAsRead(10L, 99L));
        verify(notificationRepository, never()).save(any());
    }

    @Test
    void markAllAsRead_marksAllUnreadNotificationsAndReturnsCount() {
        Notification n1 = Notification.builder().id(1L).userId(5L).isRead(false).build();
        Notification n2 = Notification.builder().id(2L).userId(5L).isRead(false).build();

        when(notificationRepository.findByUserIdAndIsReadFalseOrderByCreatedAtDesc(5L))
                .thenReturn(List.of(n1, n2));

        int count = notificationService.markAllAsRead(5L);

        assertEquals(2, count);
        assertTrue(n1.getIsRead());
        assertTrue(n2.getIsRead());
        verify(notificationRepository).saveAll(List.of(n1, n2));
    }

    @Test
    void consumer_missingUserId_ignoresEventSafely() {
        NotificationService mockService = mock(NotificationService.class);
        NotificationConsumer consumer = new NotificationConsumer(mockService);

        consumer.handleNotificationEvent(Map.of("title", "No user"));

        verify(mockService, never()).createNotification(any(), any(), any(), any(), any());
    }

    @Test
    void consumer_validEvent_createsNotification() {
        NotificationService mockService = mock(NotificationService.class);
        NotificationConsumer consumer = new NotificationConsumer(mockService);

        consumer.handleNotificationEvent(Map.of(
                "userId", 7,
                "title", "Thanh toán thành công",
                "content", "Hóa đơn #12 đã được thanh toán",
                "type", "BILL_PAID",
                "referenceId", 12
        ));

        verify(mockService).createNotification(
                7L,
                "Thanh toán thành công",
                "Hóa đơn #12 đã được thanh toán",
                "BILL_PAID",
                12L
        );
    }
}
