package com.wolfy.backend.domain;

import java.util.EnumSet;
import java.util.Set;

/**
 * Explicit operational states for flexible off-slot campus delivery requests.
 * Reaching the illustrative combined demand threshold moves a request only to
 * ELIGIBLE_FOR_REVIEW / AWAITING_FULFILLMENT_CONFIRMATION — never CONFIRMED automatically.
 */
public enum FlexibleOffSlotRequestStatus {
    REQUESTED,
    GATHERING_DEMAND,
    ELIGIBLE_FOR_REVIEW,
    AWAITING_FULFILLMENT_CONFIRMATION,
    CONFIRMED,
    PREPARING,
    DISPATCHED,
    ARRIVED_AT_CAMPUS,
    COMPLETED,
    REJECTED,
    CANCELLED;

    private static final Set<FlexibleOffSlotRequestStatus> STUDENT_CANCELLABLE = EnumSet.of(
            REQUESTED,
            GATHERING_DEMAND,
            ELIGIBLE_FOR_REVIEW,
            AWAITING_FULFILLMENT_CONFIRMATION
    );

    private static final Set<FlexibleOffSlotRequestStatus> ACTIVE_DEMAND = EnumSet.of(
            REQUESTED,
            GATHERING_DEMAND,
            ELIGIBLE_FOR_REVIEW,
            AWAITING_FULFILLMENT_CONFIRMATION,
            CONFIRMED,
            PREPARING,
            DISPATCHED,
            ARRIVED_AT_CAMPUS,
            COMPLETED
    );

    private static final Set<FlexibleOffSlotRequestStatus> TERMINAL = EnumSet.of(
            COMPLETED,
            REJECTED,
            CANCELLED
    );

    public boolean isStudentCancellable() {
        return STUDENT_CANCELLABLE.contains(this);
    }

    public boolean countsTowardCombinedDemand() {
        return ACTIVE_DEMAND.contains(this);
    }

    public boolean isTerminal() {
        return TERMINAL.contains(this);
    }

    public boolean canAdminReviewTransitionTo(FlexibleOffSlotRequestStatus target) {
        if (target == null || isTerminal()) {
            return false;
        }
        return switch (target) {
            case AWAITING_FULFILLMENT_CONFIRMATION ->
                    this == REQUESTED || this == GATHERING_DEMAND || this == ELIGIBLE_FOR_REVIEW;
            case CONFIRMED ->
                    this == REQUESTED
                            || this == GATHERING_DEMAND
                            || this == ELIGIBLE_FOR_REVIEW
                            || this == AWAITING_FULFILLMENT_CONFIRMATION;
            case REJECTED ->
                    this == REQUESTED
                            || this == GATHERING_DEMAND
                            || this == ELIGIBLE_FOR_REVIEW
                            || this == AWAITING_FULFILLMENT_CONFIRMATION
                            || this == CONFIRMED;
            default -> false;
        };
    }
}
