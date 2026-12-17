package com.wolfy.backend.domain;

public enum OutboxDeliveryStatus {
    PENDING,
    PROCESSING,
    IN_APP_ONLY,
    SMTP_ACCEPTED,
    FAILED,
    DEAD_LETTER
}
