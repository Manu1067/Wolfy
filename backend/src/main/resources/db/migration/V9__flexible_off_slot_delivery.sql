-- V9: Dedicated Flexible Off-Slot Campus Delivery Requests, Combined-Demand Window Tracking,
-- Fulfillment Confirmation Audit History, and Mode-Isolated Operational Batches

ALTER TABLE campus_delivery_batches
    ADD COLUMN IF NOT EXISTS batch_mode VARCHAR(32) NOT NULL DEFAULT 'SCHEDULED_SLOT';

ALTER TABLE campus_delivery_batches DROP CONSTRAINT IF EXISTS chk_batch_mode;
ALTER TABLE campus_delivery_batches ADD CONSTRAINT chk_batch_mode
    CHECK (batch_mode IN ('SCHEDULED_SLOT', 'FLEXIBLE_OFF_SLOT'));

CREATE TABLE IF NOT EXISTS flexible_off_slot_requests (
    id UUID PRIMARY KEY,
    request_number VARCHAR(40) NOT NULL UNIQUE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    slot_id UUID NOT NULL REFERENCES campus_delivery_slots(id),
    pickup_point_id UUID NOT NULL REFERENCES campus_pickup_points(id),
    occurrence_id UUID REFERENCES campus_slot_occurrences(id),
    delivery_batch_id UUID REFERENCES campus_delivery_batches(id),
    requested_delivery_date DATE NOT NULL,
    requested_start_time VARCHAR(8) NOT NULL,
    requested_end_time VARCHAR(8) NOT NULL,
    demand_window_key VARCHAR(64) NOT NULL,
    vendor_id VARCHAR(80) NOT NULL,
    vendor_name VARCHAR(160) NOT NULL,
    provider_source VARCHAR(32) NOT NULL,
    is_mock_request BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(40) NOT NULL,
    item_subtotal_inr NUMERIC(10, 2) NOT NULL,
    base_delivery_fee_inr NUMERIC(10, 2) NOT NULL,
    additional_off_slot_fee_inr NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    total_estimated_payable_inr NUMERIC(10, 2) NOT NULL,
    illustrative_threshold_inr NUMERIC(10, 2) NOT NULL DEFAULT 2000.00,
    combined_demand_at_submit_inr NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    threshold_signal_reached BOOLEAN NOT NULL DEFAULT FALSE,
    fulfillment_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    fulfillment_confirmed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    fulfillment_confirmed_at TIMESTAMPTZ,
    decision_reason VARCHAR(500),
    student_note VARCHAR(300),
    active_dedup_key VARCHAR(160),
    collected_at TIMESTAMPTZ,
    collected_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_flex_req_active_dedup UNIQUE (active_dedup_key),
    CONSTRAINT chk_flex_req_status CHECK (
        status IN (
            'REQUESTED',
            'GATHERING_DEMAND',
            'ELIGIBLE_FOR_REVIEW',
            'AWAITING_FULFILLMENT_CONFIRMATION',
            'CONFIRMED',
            'PREPARING',
            'DISPATCHED',
            'ARRIVED_AT_CAMPUS',
            'COMPLETED',
            'REJECTED',
            'CANCELLED'
        )
    ),
    CONSTRAINT chk_flex_req_time_order CHECK (requested_end_time > requested_start_time),
    CONSTRAINT chk_flex_req_amounts_non_neg CHECK (
        item_subtotal_inr >= 0
        AND base_delivery_fee_inr >= 0
        AND additional_off_slot_fee_inr >= 0
        AND total_estimated_payable_inr >= 0
        AND illustrative_threshold_inr >= 0
        AND combined_demand_at_submit_inr >= 0
    )
);

CREATE INDEX IF NOT EXISTS idx_flex_req_college_window_status
    ON flexible_off_slot_requests (college_id, demand_window_key, status);

CREATE INDEX IF NOT EXISTS idx_flex_req_student_created
    ON flexible_off_slot_requests (student_id, created_at);

CREATE INDEX IF NOT EXISTS idx_flex_req_batch
    ON flexible_off_slot_requests (delivery_batch_id);

CREATE TABLE IF NOT EXISTS flexible_off_slot_request_items (
    id UUID PRIMARY KEY,
    request_id UUID NOT NULL REFERENCES flexible_off_slot_requests(id) ON DELETE CASCADE,
    item_id VARCHAR(80) NOT NULL,
    item_name VARCHAR(160) NOT NULL,
    category VARCHAR(80) NOT NULL,
    is_veg BOOLEAN NOT NULL DEFAULT TRUE,
    quantity INTEGER NOT NULL,
    unit_price_inr NUMERIC(10, 2) NOT NULL,
    line_total_inr NUMERIC(10, 2) NOT NULL,
    CONSTRAINT chk_flex_item_qty CHECK (quantity >= 1),
    CONSTRAINT chk_flex_item_prices_non_neg CHECK (unit_price_inr >= 0 AND line_total_inr >= 0)
);

CREATE INDEX IF NOT EXISTS idx_flex_req_item_request
    ON flexible_off_slot_request_items (request_id);

CREATE TABLE IF NOT EXISTS flexible_off_slot_status_history (
    id UUID PRIMARY KEY,
    request_id UUID NOT NULL REFERENCES flexible_off_slot_requests(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_email VARCHAR(254),
    actor_role VARCHAR(32) NOT NULL,
    previous_status VARCHAR(40),
    new_status VARCHAR(40) NOT NULL,
    milestone_label VARCHAR(120) NOT NULL,
    note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_flex_history_request
    ON flexible_off_slot_status_history (request_id, created_at);
