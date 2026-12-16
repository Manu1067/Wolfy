-- V7: Recurring schedule configurations, date-specific slot occurrences, holiday/exception closures,
-- Wolfy operational delivery batches, and immutable batch/order status timelines

ALTER TABLE colleges ADD COLUMN IF NOT EXISTS timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata';

ALTER TABLE campus_delivery_slots ADD COLUMN IF NOT EXISTS operating_days VARCHAR(64) NOT NULL DEFAULT 'MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY,SATURDAY,SUNDAY';
ALTER TABLE campus_delivery_slots ADD COLUMN IF NOT EXISTS effective_start_date DATE NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE campus_delivery_slots ADD COLUMN IF NOT EXISTS effective_end_date DATE;
ALTER TABLE campus_delivery_slots ADD COLUMN IF NOT EXISTS default_pickup_point_id UUID REFERENCES campus_pickup_points(id) ON DELETE SET NULL;
ALTER TABLE campus_delivery_slots ADD COLUMN IF NOT EXISTS paused BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE campus_delivery_slots DROP CONSTRAINT IF EXISTS chk_slot_effective_dates;
ALTER TABLE campus_delivery_slots ADD CONSTRAINT chk_slot_effective_dates
    CHECK (effective_end_date IS NULL OR effective_end_date >= effective_start_date);

CREATE TABLE IF NOT EXISTS campus_slot_exceptions (
    id UUID PRIMARY KEY,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    slot_id UUID REFERENCES campus_delivery_slots(id) ON DELETE CASCADE,
    exception_date DATE NOT NULL,
    exception_type VARCHAR(32) NOT NULL DEFAULT 'HOLIDAY',
    reason VARCHAR(300) NOT NULL,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_slot_exception_type CHECK (exception_type IN ('HOLIDAY', 'CLOSED', 'SPECIAL_CLOSURE'))
);

CREATE INDEX IF NOT EXISTS idx_slot_exception_college_date
    ON campus_slot_exceptions (college_id, exception_date);

CREATE TABLE IF NOT EXISTS campus_slot_occurrences (
    id UUID PRIMARY KEY,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    slot_id UUID NOT NULL REFERENCES campus_delivery_slots(id) ON DELETE CASCADE,
    pickup_point_id UUID NOT NULL REFERENCES campus_pickup_points(id),
    delivery_date DATE NOT NULL,
    slot_code_snapshot VARCHAR(48) NOT NULL,
    slot_name_snapshot VARCHAR(120) NOT NULL,
    slot_type VARCHAR(32) NOT NULL,
    start_time VARCHAR(8) NOT NULL,
    end_time VARCHAR(8) NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    cutoff_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
    closure_reason VARCHAR(500),
    closed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    closed_at TIMESTAMPTZ,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_occurrence_college_slot_date UNIQUE (college_id, slot_id, delivery_date),
    CONSTRAINT chk_occurrence_status CHECK (status IN ('OPEN', 'CLOSED', 'CANCELLED')),
    CONSTRAINT chk_occurrence_slot_type CHECK (slot_type IN ('SCHEDULED_SLOT', 'FLEXIBLE_OFF_SLOT'))
);

CREATE INDEX IF NOT EXISTS idx_occurrence_college_date_status
    ON campus_slot_occurrences (college_id, delivery_date, status);

CREATE TABLE IF NOT EXISTS campus_delivery_batches (
    id UUID PRIMARY KEY,
    batch_reference VARCHAR(40) NOT NULL UNIQUE,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    occurrence_id UUID NOT NULL REFERENCES campus_slot_occurrences(id),
    slot_id UUID NOT NULL REFERENCES campus_delivery_slots(id),
    pickup_point_id UUID NOT NULL REFERENCES campus_pickup_points(id),
    delivery_date DATE NOT NULL,
    window_start VARCHAR(8) NOT NULL,
    window_end VARCHAR(8) NOT NULL,
    vendor_id VARCHAR(80),
    vendor_name VARCHAR(160),
    status VARCHAR(32) NOT NULL DEFAULT 'PLANNED',
    operational_notes VARCHAR(500),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_batch_status CHECK (
        status IN (
            'PLANNED',
            'PREPARING',
            'READY_FOR_DISPATCH',
            'DISPATCHED',
            'ARRIVED_AT_CAMPUS',
            'COMPLETED',
            'CANCELLED'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_batch_college_date
    ON campus_delivery_batches (college_id, delivery_date, status);

CREATE INDEX IF NOT EXISTS idx_batch_occurrence
    ON campus_delivery_batches (occurrence_id);

CREATE TABLE IF NOT EXISTS campus_batch_status_history (
    id UUID PRIMARY KEY,
    batch_id UUID NOT NULL REFERENCES campus_delivery_batches(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_email VARCHAR(254) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    previous_status VARCHAR(32),
    new_status VARCHAR(32) NOT NULL,
    operational_note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_batch_history_batch
    ON campus_batch_status_history (batch_id, created_at);

CREATE TABLE IF NOT EXISTS campus_order_status_history (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES campus_orders(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_email VARCHAR(254),
    actor_role VARCHAR(32) NOT NULL,
    previous_status VARCHAR(32),
    new_status VARCHAR(32) NOT NULL,
    milestone_label VARCHAR(120) NOT NULL,
    note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_order_history_order
    ON campus_order_status_history (order_id, created_at);

ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS occurrence_id UUID REFERENCES campus_slot_occurrences(id);
ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS delivery_batch_id UUID REFERENCES campus_delivery_batches(id);
ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS collected_at TIMESTAMPTZ;
ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS collected_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_campus_orders_occurrence
    ON campus_orders (occurrence_id);

CREATE INDEX IF NOT EXISTS idx_campus_orders_batch
    ON campus_orders (delivery_batch_id);
