import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Unlink,
} from 'lucide-react'
import {
  ApiRequestError,
  completeSwiggyCallback,
  disconnectSwiggyAccount,
  fetchSwiggyConnectionStatus,
  initiateSwiggyConnection,
  refreshSwiggyConnection,
} from '../api/authApi'
import type { SwiggyConnectionStatusView } from '../types/auth'
import { FoodOrderingWorkspace } from './FoodOrderingWorkspace'

export interface PendingSwiggyCallback {
  code?: string
  state?: string
  error?: string
  errorDescription?: string
}

interface SwiggyConnectPanelProps {
  accessToken: string
  studentName?: string
  studentPhone?: string | null
  pendingCallback: PendingSwiggyCallback | null
  onCallbackHandled: () => void
}

function statusPillClass(status: SwiggyConnectionStatusView['status']): string {
  if (status === 'CONNECTED') return 'status-pill ok'
  if (status === 'ERROR' || status === 'TOKEN_EXPIRED') return 'status-pill warn'
  if (status === 'PENDING_AUTH') return 'status-pill neutral'
  return 'status-pill muted'
}

export function SwiggyConnectPanel({
  accessToken,
  studentName = '',
  studentPhone = null,
  pendingCallback,
  onCallbackHandled,
}: SwiggyConnectPanelProps) {
  const [connection, setConnection] = useState<SwiggyConnectionStatusView | null>(null)
  const [consentAccepted, setConsentAccepted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const onCallbackHandledRef = useRef(onCallbackHandled)
  useEffect(() => {
    onCallbackHandledRef.current = onCallbackHandled
  }, [onCallbackHandled])

  const loadStatus = useCallback(async () => {
    setLoading(true)
    try {
      const view = await fetchSwiggyConnectionStatus(accessToken)
      setConnection(view)
      if (view.lastErrorMessage && (view.status === 'ERROR' || view.status === 'TOKEN_EXPIRED')) {
        setErrorMsg(`${view.lastErrorCode ?? 'SWIGGY_ERROR'}: ${view.lastErrorMessage}`)
      }
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Unable to check Swiggy connection status.')
    } finally {
      setLoading(false)
    }
  }, [accessToken])

  useEffect(() => {
    void loadStatus()
  }, [loadStatus])

  useEffect(() => {
    if (!pendingCallback) return

    if (pendingCallback.error) {
      setErrorMsg(pendingCallback.errorDescription || `Authorization failed: ${pendingCallback.error}`)
      onCallbackHandledRef.current()
      return
    }

    if (pendingCallback.code && pendingCallback.state) {
      setWorking(true)
      setErrorMsg(null)
      completeSwiggyCallback(accessToken, pendingCallback.code, pendingCallback.state)
        .then((view) => {
          setConnection(view)
          setSuccessMsg('Swiggy account connected securely via OAuth 2.1 + PKCE.')
        })
        .catch((error) => {
          setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to complete Swiggy OAuth callback.')
        })
        .finally(() => {
          setWorking(false)
          onCallbackHandledRef.current()
        })
    }
  }, [accessToken, pendingCallback])

  const handleConnect = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    if (!consentAccepted) {
      setErrorMsg('Please confirm authorization consent before connecting your account.')
      return
    }
    setWorking(true)
    try {
      const response = await initiateSwiggyConnection(accessToken, true)
      window.location.assign(response.authorizationUrl)
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to initiate Swiggy OAuth connection.')
      setWorking(false)
    }
  }

  const handleRefresh = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setWorking(true)
    try {
      const updated = await refreshSwiggyConnection(accessToken)
      setConnection(updated)
      setSuccessMsg('Swiggy session refreshed and MCP tools synced.')
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to refresh Swiggy session.')
      await loadStatus()
    } finally {
      setWorking(false)
    }
  }

  const handleDisconnect = async () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setWorking(true)
    try {
      const updated = await disconnectSwiggyAccount(accessToken)
      setConnection(updated)
      setSuccessMsg('Swiggy account disconnected and stored tokens cleared.')
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to disconnect Swiggy account.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <article className="dashboard-card swiggy-panel">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <Link2 size={19} />
            <h2>External Individual Ordering Connection (OAuth 2.1 + PKCE)</h2>
          </div>
          <p className="dashboard-meta">
            Connect your personal Swiggy account for live individual discovery &amp; ordering via Swiggy Food MCP.
          </p>
        </div>
        {connection && (
          <div className="status-pills">
            <span className="status-pill info">Mode: {connection.mode}</span>
            <span className={statusPillClass(connection.status)}>
              Status: {connection.status.replace(/_/g, ' ')}
            </span>
          </div>
        )}
      </div>

      <div className="rule-note">
        Wolfy&apos;s scheduled campus delivery slots, college-arranged drop points, and student campus discounts remain
        separate from individual Swiggy MCP ordering.
      </div>

      {errorMsg && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="auth-alert success" role="status">
          <CheckCircle2 size={18} />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Checking connection status...
        </div>
      ) : (
        <>
          {connection?.status !== 'CONNECTED' ? (
            <div className="swiggy-consent-box">
              <div className="swiggy-consent-details">
                <ShieldCheck size={18} />
                <div>
                  <strong>Authorization &amp; Consent</strong>
                  <p>
                    You will be redirected to Swiggy&apos;s OAuth 2.1 consent screen (phone + OTP) with PKCE S256
                    protection. Wolfy encrypts your delegated tokens server-side and never sees your Swiggy password or OTP.
                  </p>
                </div>
              </div>

              <label className="consent-checkbox">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                />
                <span>
                  I authorize Wolfy to connect my Swiggy account for individual food discovery and order tools and
                  understand I can disconnect anytime.
                </span>
              </label>

              <div className="registration-success-actions">
                <button
                  className="primary-action"
                  type="button"
                  disabled={working || !connection?.enabled}
                  onClick={() => void handleConnect()}
                >
                  {working ? <Loader2 size={16} className="spin" /> : <ExternalLink size={16} />}
                  {working
                    ? 'Redirecting...'
                    : connection?.status === 'ERROR' || connection?.status === 'TOKEN_EXPIRED'
                      ? 'Retry Account Connection'
                      : 'Connect Account'}
                </button>
              </div>
            </div>
          ) : (
            <div className="dashboard-stack">
              <div className="detail-grid">
                <div>
                  <span>Connected At</span>
                  <strong>{connection.connectedAt ? new Date(connection.connectedAt).toLocaleString() : '—'}</strong>
                </div>
                <div>
                  <span>Token Expires At</span>
                  <strong>
                    {connection.accessTokenExpiresAt
                      ? new Date(connection.accessTokenExpiresAt).toLocaleString()
                      : '—'}
                  </strong>
                </div>
                <div>
                  <span>Granted Scopes</span>
                  <strong>{connection.grantedScope ?? 'mcp:tools'}</strong>
                </div>
                <div>
                  <span>Live Discovered MCP Tools</span>
                  <strong>{connection.discoveredTools.length} available</strong>
                </div>
              </div>

              {connection.discoveredTools.length > 0 && (
                <div className="tool-chip-list" aria-label="Discovered Swiggy Food MCP tools">
                  {connection.discoveredTools.map((tool) => (
                    <span className="tool-chip" key={tool.name} title={tool.description}>
                      {tool.name}
                    </span>
                  ))}
                </div>
              )}

              <div className="registration-success-actions">
                <button
                  className="secondary-dark-action"
                  type="button"
                  disabled={working}
                  onClick={() => void handleRefresh()}
                >
                  {working ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
                  Refresh Session &amp; Tools
                </button>
                <button
                  className="danger-action"
                  type="button"
                  disabled={working}
                  onClick={() => void handleDisconnect()}
                >
                  <Unlink size={15} /> Disconnect Account
                </button>
              </div>

              <FoodOrderingWorkspace
                accessToken={accessToken}
                connection={connection}
                studentName={studentName}
                studentPhone={studentPhone}
              />
            </div>
          )}
        </>
      )}
    </article>
  )
}
