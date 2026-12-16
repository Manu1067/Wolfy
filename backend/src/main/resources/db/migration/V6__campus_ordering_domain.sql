-- V6: Campus-first scheduled delivery slots, pickup points, demand planning interests, platform ordering config, and Wolfy campus orders

CREATE TABLE IF NOT EXISTS platform_ordering_config (
    config_key VARCHAR(64) PRIMARY KEY,
    active_provider VARCHAR(32) NOT NULL DEFAULT 'MOCK_DEV',
    default_lunch_start VARCHAR(8) NOT NULL DEFAULT '12:30:00',
    default_lunch_end VARCHAR(8) NOT NULL DEFAULT '14:00:00',
    default_evening_start VARCHAR(8) NOT NULL DEFAULT '18:00:00',
    default_evening_end VARCHAR(8) NOT NULL DEFAULT '20:00:00',
    default_scheduled_delivery_fee_inr NUMERIC(10, 2) NOT NULL DEFAULT 15.00,
    default_verified_student_delivery_fee_inr NUMERIC(10, 2) NOT NULL DEFAULT 5.00,
    default_verified_student_discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
    default_off_slot_delivery_fee_inr NUMERIC(10, 2) NOT NULL DEFAULT 39.00,
    default_off_slot_demand_threshold_inr NUMERIC(10, 2) NOT NULL DEFAULT 2000.00,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_platform_active_provider CHECK (active_provider IN ('MOCK_DEV', 'SWIGGY_MCP')),
    CONSTRAINT chk_platform_fees_non_negative CHECK (
        default_scheduled_delivery_fee_inr >= 0
        AND default_verified_student_delivery_fee_inr >= 0
        AND default_verified_student_discount_pct >= 0
        AND default_verified_student_discount_pct <= 100
        AND default_off_slot_delivery_fee_inr >= 0
        AND default_off_slot_demand_threshold_inr >= 0
    )
);

INSERT INTO platform_ordering_config (config_key)
SELECT 'DEFAULT'
WHERE NOT EXISTS (SELECT 1 FROM platform_ordering_config WHERE config_key = 'DEFAULT');

CREATE TABLE IF NOT EXISTS campus_pickup_points (
    id UUID PRIMARY KEY,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    landmark_details VARCHAR(300),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_campus_pickup_college_name UNIQUE (college_id, name)
);

CREATE INDEX IF NOT EXISTS idx_campus_pickup_college_active
    ON campus_pickup_points (college_id, active);

CREATE TABLE IF NOT EXISTS campus_delivery_slots (
    id UUID PRIMARY KEY,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    slot_code VARCHAR(48) NOT NULL,
    slot_name VARCHAR(120) NOT NULL,
    slot_type VARCHAR(32) NOT NULL,
    start_time VARCHAR(8) NOT NULL,
    end_time VARCHAR(8) NOT NULL,
    cutoff_minutes_before INTEGER NOT NULL DEFAULT 30,
    base_delivery_fee_inr NUMERIC(10, 2) NOT NULL DEFAULT 15.00,
    verified_student_delivery_fee_inr NUMERIC(10, 2) NOT NULL DEFAULT 5.00,
    verified_student_discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 10.00,
    min_order_value_inr NUMERIC(10, 2),
    min_student_count INTEGER,
    off_slot_threshold_inr NUMERIC(10, 2),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_campus_slot_college_code UNIQUE (college_id, slot_code),
    CONSTRAINT chk_campus_slot_type CHECK (slot_type IN ('SCHEDULED_SLOT', 'FLEXIBLE_OFF_SLOT')),
    CONSTRAINT chk_campus_slot_time_order CHECK (end_time > start_time),
    CONSTRAINT chk_campus_slot_cutoff_non_neg CHECK (cutoff_minutes_before >= 0),
    CONSTRAINT chk_campus_slot_fees_non_neg CHECK (
        base_delivery_fee_inr >= 0
        AND verified_student_delivery_fee_inr >= 0
        AND verified_student_discount_pct >= 0
        AND verified_student_discount_pct <= 100
    ),
    CONSTRAINT chk_scheduled_slot_no_thresholds CHECK (
        slot_type <> 'SCHEDULED_SLOT'
        OR (min_order_value_inr IS NULL AND min_student_count IS NULL AND off_slot_threshold_inr IS NULL)
    ),
    CONSTRAINT chk_off_slot_threshold_non_neg CHECK (
        off_slot_threshold_inr IS NULL OR off_slot_threshold_inr >= 0
    )
);

CREATE INDEX IF NOT EXISTS idx_campus_slot_college_active
    ON campus_delivery_slots (college_id, active);

CREATE TABLE IF NOT EXISTS campus_slot_interests (
    id UUID PRIMARY KEY,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    slot_id UUID NOT NULL REFERENCES campus_delivery_slots(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_date DATE NOT NULL,
    preferred_category VARCHAR(80),
    note VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_slot_interest_student_slot_date UNIQUE (student_id, slot_id, target_date)
);

CREATE INDEX IF NOT EXISTS idx_slot_interest_college_date
    ON campus_slot_interests (college_id, target_date, slot_id);

CREATE TABLE IF NOT EXISTS campus_orders (
    id UUID PRIMARY KEY,
    order_number VARCHAR(40) NOT NULL UNIQUE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    slot_id UUID NOT NULL REFERENCES campus_delivery_slots(id),
    pickup_point_id UUID NOT NULL REFERENCES campus_pickup_points(id),
    order_mode VARCHAR(32) NOT NULL,
    target_delivery_date DATE NOT NULL,
    vendor_id VARCHAR(80) NOT NULL,
    vendor_name VARCHAR(160) NOT NULL,
    provider_source VARCHAR(32) NOT NULL,
    is_mock_order BOOLEAN NOT NULL DEFAULT TRUE,
    external_provider_order_ref VARCHAR(120),
    status VARCHAR(32) NOT NULL,
    item_subtotal_inr NUMERIC(10, 2) NOT NULL,
    delivery_fee_inr NUMERIC(10, 2) NOT NULL,
    benefit_discount_inr NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    total_payable_inr NUMERIC(10, 2) NOT NULL,
    verified_benefit_applied BOOLEAN NOT NULL DEFAULT FALSE,
    benefit_summary VARCHAR(255),
    off_slot_threshold_inr NUMERIC(10, 2),
    off_slot_combined_demand_inr NUMERIC(10, 2),
    note VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_campus_order_mode CHECK (order_mode IN ('SCHEDULED_SLOT', 'FLEXIBLE_OFF_SLOT')),
    CONSTRAINT chk_campus_order_status CHECK (
        status IN ('PLACED', 'CONFIRMED', 'OUT_FOR_DELIVERY', 'AT_PICKUP_POINT', 'DELIVERED', 'CANCELLED')
    ),
    CONSTRAINT chk_campus_order_amounts_non_neg CHECK (
        item_subtotal_inr >= 0
        AND delivery_fee_inr >= 0
        AND benefit_discount_inr >= 0
        AND total_payable_inr >= 0
    ),
    CONSTRAINT chk_scheduled_order_no_threshold CHECK (
        order_mode <> 'SCHEDULED_SLOT' OR off_slot_threshold_inr IS NULL
    )
);

CREATE INDEX IF NOT EXISTS idx_campus_orders_student_created
    ON campus_orders (student_id, created_at);

CREATE INDEX IF NOT EXISTS idx_campus_orders_college_slot_date
    ON campus_orders (college_id, target_delivery_date, slot_id);

CREATE TABLE IF NOT EXISTS campus_order_items (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES campus_orders(id) ON DELETE CASCADE,
    item_id VARCHAR(80) NOT NULL,
    item_name VARCHAR(160) NOT NULL,
    category VARCHAR(80),
    is_veg BOOLEAN NOT NULL DEFAULT TRUE,
    quantity INTEGER NOT NULL,
    unit_price_inr NUMERIC(10, 2) NOT NULL,
    line_total_inr NUMERIC(10, 2) NOT NULL,
    CONSTRAINT chk_order_item_qty CHECK (quantity > 0),
    CONSTRAINT chk_order_item_amounts_non_neg CHECK (unit_price_inr >= 0 AND line_total_inr >= 0)
);

CREATE INDEX IF NOT EXISTS idx_campus_order_items_order
    ON campus_order_items (order_id);
