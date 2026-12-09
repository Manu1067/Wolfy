-- V4: Extended college registration fields, verification statuses, and immutable verification history

ALTER TABLE colleges ADD COLUMN IF NOT EXISTS address_line VARCHAR(300);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS pin_code VARCHAR(16);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS country VARCHAR(100) NOT NULL DEFAULT 'India';
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS website_url VARCHAR(255);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS college_type VARCHAR(80);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS affiliation_details VARCHAR(300);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS admin_contact_name VARCHAR(120);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS admin_designation VARCHAR(120);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS latest_feedback VARCHAR(1000);
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ;
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE colleges ADD COLUMN IF NOT EXISTS resubmission_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE colleges DROP CONSTRAINT IF EXISTS chk_colleges_onboarding_status;

UPDATE colleges SET onboarding_status = 'VERIFIED' WHERE onboarding_status = 'APPROVED';
UPDATE colleges SET submitted_at = created_at WHERE submitted_at IS NULL;

ALTER TABLE colleges ADD CONSTRAINT chk_colleges_onboarding_status
    CHECK (onboarding_status IN ('PENDING_REVIEW', 'VERIFIED', 'REJECTED', 'NEEDS_MORE_INFORMATION', 'SUSPENDED'));

CREATE INDEX IF NOT EXISTS idx_colleges_official_email_domain ON colleges (official_email_domain);

CREATE TABLE IF NOT EXISTS college_verification_history (
    id UUID PRIMARY KEY,
    college_id UUID NOT NULL REFERENCES colleges(id) ON DELETE CASCADE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(120) NOT NULL,
    actor_email VARCHAR(254) NOT NULL,
    actor_role VARCHAR(32) NOT NULL,
    action VARCHAR(48) NOT NULL,
    previous_status VARCHAR(32),
    new_status VARCHAR(32) NOT NULL,
    comments VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_college_verification_history_college
    ON college_verification_history (college_id, created_at);
