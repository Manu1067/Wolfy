
package com.wolfy.backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class CampusOrderLifecycleNotificationListener {

    private static final Logger log =
            LoggerFactory.getLogger(CampusOrderLifecycleNotificationListener.class);

    private final CampusNotificationService notificationService;

    public CampusOrderLifecycleNotificationListener(
            CampusNotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onOrderLifecycleNotification(
            CampusOrderLifecycleNotificationEvent event) {

        try {
            notificationService.processOrderLifecycleNotification(event);

        } catch (Exception ex) {

            log.error(
                    "Post-commit notification processing failed for order {}",
                    event.orderId(),
                    ex
            );
        }
    }
}
