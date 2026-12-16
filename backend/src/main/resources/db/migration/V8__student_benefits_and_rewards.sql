-- V8: Server-controlled Student Benefits, Promotional Campaigns, Coupons, and Immutable Redemption History

CREATE TABLE IF NOT EXISTS campus_benefit_offers (
    id UUID PRIMARY KEY,
    offer_code VARCHAR(48) NOT NULL UNIQUE,
    title VARCHAR(140) NOT NULL,
    description VARCHAR(500),
    benefit_type VARCHAR(32) NOT NULL,
    scope VARCHAR(32) NOT NULL,
    target_college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
    applicable_slot_type VARCHAR(32),
    requires_college_verified BOOLEAN NOT NULL DEFAULT TRUE,
    requires_coupon_code BOOLEAN NOT NULL DEFAULT FALSE,
    discount_percentage NUMERIC(5, 2),
    max_discount_inr NUMERIC(10, 2),
    fixed_discount_inr NUMERIC(10, 2),
    reduced_delivery_fee_inr NUMERIC(10, 2),
    min_order_subtotal_inr NUMERIC(10, 2),
    valid_from DATE NOT NULL,
    valid_until DATE NOT NULL,
    total_usage_limit INTEGER,
    per_student_usage_limit INTEGER,
    current_usage_count INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_by_role VARCHAR(32) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_benefit_type CHECK (
        benefit_type IN (
            'DELIVERY_FEE_REDUCTION',
            'PERCENTAGE_FOOD_DISCOUNT',
            'FIXED_VALUE_DISCOUNT',
            'CAMPAIGN_PROMO'
        )
    ),
    CONSTRAINT chk_benefit_scope CHECK (scope IN ('PLATFORM_WIDE', 'COLLEGE_SPECIFIC')),
    CONSTRAINT chk_benefit_scope_college CHECK (
        (scope = 'PLATFORM_WIDE' AND target_college_id IS NULL)
        OR (scope = 'COLLEGE_SPECIFIC' AND target_college_id IS NOT NULL)
    ),
    CONSTRAINT chk_benefit_slot_type CHECK (
        applicable_slot_type IS NULL OR applicable_slot_type IN ('SCHEDULED_SLOT', 'FLEXIBLE_OFF_SLOT')
    ),
    CONSTRAINT chk_benefit_status CHECK (status IN ('ACTIVE', 'SUSPENDED', 'EXPIRED')),
    CONSTRAINT chk_benefit_dates CHECK (valid_until >= valid_from),
    CONSTRAINT chk_benefit_limits CHECK (
        (total_usage_limit IS NULL OR total_usage_limit >= 1)
        AND (per_student_usage_limit IS NULL OR per_student_usage_limit >= 1)
        AND current_usage_count >= 0
    ),
    CONSTRAINT chk_benefit_amounts_non_neg CHECK (
        (discount_percentage IS NULL OR (discount_percentage >= 0 AND discount_percentage <= 100))
        AND (max_discount_inr IS NULL OR max_discount_inr >= 0)
        AND (fixed_discount_inr IS NULL OR fixed_discount_inr >= 0)
        AND (reduced_delivery_fee_inr IS NULL OR reduced_delivery_fee_inr >= 0)
        AND (min_order_subtotal_inr IS NULL OR min_order_subtotal_inr >= 0)
    )
);

CREATE INDEX IF NOT EXISTS idx_benefit_offer_lookup
    ON campus_benefit_offers (status, scope, target_college_id, valid_from, valid_until);

CREATE TABLE IF NOT EXISTS campus_benefit_redemptions (
    id UUID PRIMARY KEY,
    offer_id UUID NOT NULL REFERENCES campus_benefit_offers(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES campus_orders(id) ON DELETE CASCADE,
    offer_code_snapshot VARCHAR(48) NOT NULL,
    offer_title_snapshot VARCHAR(140) NOT NULL,
    benefit_type_snapshot VARCHAR(32) NOT NULL,
    discount_applied_inr NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    delivery_fee_saved_inr NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    redemption_status VARCHAR(32) NOT NULL DEFAULT 'APPLIED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_redemption_offer_order UNIQUE (offer_id, order_id),
    CONSTRAINT chk_redemption_status CHECK (redemption_status IN ('APPLIED', 'REVERSED')),
    CONSTRAINT chk_redemption_amounts_non_neg CHECK (
        discount_applied_inr >= 0 AND delivery_fee_saved_inr >= 0
    )
);

CREATE INDEX IF NOT EXISTS idx_benefit_redemption_student
    ON campus_benefit_redemptions (student_id, created_at);

CREATE INDEX IF NOT EXISTS idx_benefit_redemption_college
    ON campus_benefit_redemptions (college_id, created_at);

CREATE INDEX IF NOT EXISTS idx_benefit_redemption_offer_student
    ON campus_benefit_redemptions (offer_id, student_id, redemption_status);

ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS applied_offer_id UUID REFERENCES campus_benefit_offers(id) ON DELETE SET NULL;
ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS applied_offer_code VARCHAR(48);
ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS promo_discount_inr NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
ALTER TABLE campus_orders ADD COLUMN IF NOT EXISTS delivery_fee_saved_inr NUMERIC(10, 2) NOT NULL DEFAULT 0.00;
