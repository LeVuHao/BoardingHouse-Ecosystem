package com.roomily.notification.consumer;

import com.roomily.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

import java.util.Map;

/**
 * Consumer lắng nghe sự kiện bất đồng bộ từ hàng đợi RabbitMQ (roomily.notifications.queue)
 * và lưu trữ thông báo tương ứng vào cơ sở dữ liệu db_notification.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationConsumer {

    private final NotificationService notificationService;

    @RabbitListener(queues = "roomily.notifications.queue")
    public void handleNotificationEvent(Map<String, Object> event) {
        log.info("Received notification event: {}", event);

        if (event == null || event.get("userId") == null) {
            log.warn("Bỏ qua notification event không hợp lệ (thiếu userId): {}", event);
            return;
        }

        Long userId;
        try {
            userId = Long.valueOf(event.get("userId").toString());
        } catch (NumberFormatException ex) {
            log.warn("Bỏ qua notification event có userId không hợp lệ: {}", event.get("userId"));
            return;
        }

        String title = event.get("title") != null ? event.get("title").toString() : "Thông báo hệ thống";
        String content = event.get("content") != null ? event.get("content").toString() : "";
        String type = event.get("type") != null ? event.get("type").toString() : "SYSTEM";

        Long referenceId = null;
        if (event.get("referenceId") != null) {
            try {
                referenceId = Long.valueOf(event.get("referenceId").toString());
            } catch (NumberFormatException ex) {
                log.warn("Bỏ qua referenceId không hợp lệ: {}", event.get("referenceId"));
            }
        }

        notificationService.createNotification(userId, title, content, type, referenceId);
    }
}