-- V10: Student verification review notes, In-app Notifications, Transactional Email Outbox,
-- and Single-Use Encrypted/Hashed QR Campus Pickup Tokens

ALTER TABLE users ADD COLUMN IF NOT EXISTS college_verification_note VARCHAR(500);
ALTER TABLE users ADD COLUMN IF NOT EXISTS college_verification_updated_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS college_verification_by UUID REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS campus_notifications (
    id UUID PRIMARY KEY,
    recipient_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
    category VARCHAR(48) NOT NULL,
    title VARCHAR(180) NOT NULL,
    message VARCHAR(600) NOT NULL,
    related_order_id UUID REFERENCES campus_orders(id) ON DELETE SET NULL,
    related_flexible_request_id UUID REFERENCES flexible_off_slot_requests(id) ON DELETE SET NULL,
    action_url VARCHAR(255),
    event_dedup_key VARCHAR(180) UNIQUE,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_campus_notification_category CHECK (
        category IN (
            'ORDER_PLACED',
            'ORDER_CONFIRMED',
            'ORDER_PREPARING',
            'BATCH_DISPATCHED',
            'CAMPUS_ARRIVAL',
            'COLLECTION_READY',
            'ORDER_COLLECTED',
            'ORDER_CANCELLED',
            'SLOT_CHANGE',
            'CAMPUS_ANNOUNCEMENT',
            'FLEXIBLE_OFF_SLOT_UPDATE'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_campus_notifications_recipient_unread
    ON campus_notifications (recipient_user_id, is_read, created_at);

CREATE INDEX IF NOT EXISTS idx_campus_notifications_college_created
    ON campus_notifications (college_id, created_at);

CREATE TABLE IF NOT EXISTS notification_outbox_events (
    id UUID PRIMARY KEY,
    dedup_key VARCHAR(180) NOT NULL UNIQUE,
    event_type VARCHAR(64) NOT NULL,
    college_id UUID REFERENCES colleges(id) ON DELETE CASCADE,
    recipient_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    recipient_email VARCHAR(254),
    template_key VARCHAR(64) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    body_text VARCHAR(4000) NOT NULL,
    in_app_title VARCHAR(180),
    in_app_message VARCHAR(600),
    in_app_category VARCHAR(48),
    related_order_id UUID REFERENCES campus_orders(id) ON DELETE SET NULL,
    related_flexible_request_id UUID REFERENCES flexible_off_slot_requests(id) ON DELETE SET NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    attempt_count INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,
    next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_attempt_at TIMESTAMPTZ,
    last_error VARCHAR(500),
    email_provider VARCHAR(32),
    version BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_outbox_status CHECK (
        status IN ('PENDING', 'PROCESSING', 'IN_APP_ONLY', 'SMTP_ACCEPTED', 'FAILED', 'DEAD_LETTER')
    ),
    CONSTRAINT chk_outbox_attempts CHECK (attempt_count >= 0 AND max_attempts >= 1)
);

CREATE INDEX IF NOT EXISTS idx_outbox_poll
    ON notification_outbox_events (status, next_attempt_at, created_at);

CREATE INDEX IF NOT EXISTS idx_outbox_college_created
    ON notification_outbox_events (college_id, created_at);

CREATE TABLE IF NOT EXISTS campus_pickup_qr_tokens (
    id UUID PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES campus_orders(id) ON DELETE CASCADE,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    pickup_point_id UUID NOT NULL REFERENCES campus_pickup_points(id),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    encrypted_token VARCHAR(512) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    used_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
    revoked_at TIMESTAMPTZ,
    regeneration_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_qr_token_order_created
    ON campus_pickup_qr_tokens (order_id, created_at);

CREATE INDEX IF NOT EXISTS idx_qr_token_college_used
    ON campus_pickup_qr_tokens (college_id, used_at, expires_at);
