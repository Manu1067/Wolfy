package com.wolfy.backend.domain;

import java.util.EnumSet;
import java.util.Set;

public enum CampusDeliveryBatchStatus {
    PLANNED,
    PREPARING,
    READY_FOR_DISPATCH,
    DISPATCHED,
    ARRIVED_AT_CAMPUS,
    COMPLETED,
    CANCELLED;

    public Set<CampusDeliveryBatchStatus> allowedNextStatuses() {
        return switch (this) {
            case PLANNED -> EnumSet.of(PREPARING, CANCELLED);
            case PREPARING -> EnumSet.of(READY_FOR_DISPATCH, CANCELLED);
            case READY_FOR_DISPATCH -> EnumSet.of(DISPATCHED, CANCELLED);
            case DISPATCHED -> EnumSet.of(ARRIVED_AT_CAMPUS);
            case ARRIVED_AT_CAMPUS -> EnumSet.of(COMPLETED);
            case COMPLETED, CANCELLED -> EnumSet.noneOf(CampusDeliveryBatchStatus.class);
        };
    }

    public boolean canTransitionTo(CampusDeliveryBatchStatus next) {
        return next != null && allowedNextStatuses().contains(next);
    }

    public boolean isTerminal() {
        return this == COMPLETED || this == CANCELLED;
    }
}
