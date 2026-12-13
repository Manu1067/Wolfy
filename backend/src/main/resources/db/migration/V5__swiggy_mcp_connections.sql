-- V5: Swiggy Food MCP OAuth 2.1 PKCE state, encrypted per-user connections, and MCP audit log

CREATE TABLE IF NOT EXISTS swiggy_oauth_states (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    state_token VARCHAR(128) NOT NULL UNIQUE,
    code_verifier_encrypted TEXT NOT NULL,
    client_id VARCHAR(200) NOT NULL,
    redirect_uri VARCHAR(500) NOT NULL,
    scope VARCHAR(200) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_swiggy_oauth_states_user ON swiggy_oauth_states (user_id, created_at);

CREATE TABLE IF NOT EXISTS swiggy_user_connections (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    connection_status VARCHAR(32) NOT NULL DEFAULT 'DISCONNECTED',
    swiggy_user_ref VARCHAR(160),
    oauth_client_id VARCHAR(200),
    granted_scope VARCHAR(200),
    access_token_encrypted TEXT,
    refresh_token_encrypted TEXT,
    access_token_expires_at TIMESTAMPTZ,
    last_refreshed_at TIMESTAMPTZ,
    last_tool_sync_at TIMESTAMPTZ,
    discovered_tools_json TEXT,
    last_error_code VARCHAR(80),
    last_error_message VARCHAR(500),
    consent_accepted_at TIMESTAMPTZ,
    connected_at TIMESTAMPTZ,
    disconnected_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_swiggy_connection_status CHECK (
        connection_status IN ('PENDING_AUTH', 'CONNECTED', 'TOKEN_EXPIRED', 'DISCONNECTED', 'ERROR')
    )
);

CREATE TABLE IF NOT EXISTS swiggy_mcp_audit_events (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(64) NOT NULL,
    tool_name VARCHAR(80),
    outcome VARCHAR(32) NOT NULL,
    details VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_swiggy_mcp_audit_user ON swiggy_mcp_audit_events (user_id, created_at);
