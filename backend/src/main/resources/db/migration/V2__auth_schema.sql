-- V2: Authentication, RBAC, College Serviceability, Verification Tokens, Sessions, and Audit Events

ALTER TABLE colleges ADD COLUMN IF NOT EXISTS city VARCHAR(120);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS state VARCHAR(120);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS delivery_point VARCHAR(200);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS official_email_domain VARCHAR(120);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS contact_email VARCHAR(254);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(24);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS onboarding_status VARCHAR(32) NOT NULL DEFAULT 'PENDING_REVIEW';
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS serviceability_status VARCHAR(32) NOT NULL DEFAULT 'UNSERVICED';
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255) NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone_number VARCHAR(24);
ALTER TABLE users ADD COLUMN IF NOT EXISTS student_id_code VARCHAR(64);
ALTER TABLE users ADD COLUMN IF NOT EXISTS admin_designation VARCHAR(120);
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_status VARCHAR(32) NOT NULL DEFAULT 'PENDING_VERIFICATION';
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS college_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE users ADD CONSTRAINT chk_users_role
    CHECK (role IN ('STUDENT', 'COLLEGE_ADMIN', 'PLATFORM_ADMIN'));

ALTER TABLE users ADD CONSTRAINT chk_users_account_status
    CHECK (account_status IN ('PENDING_VERIFICATION', 'PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED'));

ALTER TABLE colleges ADD CONSTRAINT chk_colleges_onboarding_status
    CHECK (onboarding_status IN ('PENDING_REVIEW', 'APPROVED', 'SUSPENDED'));

ALTER TABLE colleges ADD CONSTRAINT chk_colleges_serviceability_status
    CHECK (serviceability_status IN ('UNSERVICED', 'PENDING_SWIGGY_REVIEW', 'SERVICEABLE'));

CREATE INDEX IF NOT EXISTS idx_users_college_role ON users (college_id, role);
CREATE INDEX IF NOT EXISTS idx_users_account_status ON users (account_status);

CREATE TABLE IF NOT EXISTS user_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    refresh_token_hash VARCHAR(128) NOT NULL UNIQUE,
    token_family_id UUID NOT NULL,
    device_label VARCHAR(160),
    user_agent VARCHAR(255),
    ip_address VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    revocation_reason VARCHAR(80)
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_family_id ON user_sessions (token_family_id);

CREATE TABLE IF NOT EXISTS auth_verification_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_type VARCHAR(32) NOT NULL,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_auth_token_type CHECK (token_type IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET'))
);

CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_type ON auth_verification_tokens (user_id, token_type);

CREATE TABLE IF NOT EXISTS auth_audit_events (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(64) NOT NULL,
    actor_email VARCHAR(254),
    ip_address VARCHAR(64),
    details VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_audit_user_created ON auth_audit_events (user_id, created_at);
