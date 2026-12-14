import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Link2,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Unlink,
  UtensilsCrossed,
} from 'lucide-react'
import {
  ApiRequestError,
  completeSwiggyCallback,
  disconnectSwiggyAccount,
  fetchSwiggyAddresses,
  fetchSwiggyConnectionStatus,
  fetchSwiggyOrders,
  fetchSwiggyRestaurantMenu,
  initiateSwiggyConnection,
  refreshSwiggyConnection,
  searchSwiggyRestaurants,
} from '../api/authApi'
import type { SwiggyAddressItem, SwiggyConnectionStatusView, SwiggyRestaurantItem } from '../types/auth'

export interface PendingSwiggyCallback {
  code?: string
  state?: string
  error?: string
  errorDescription?: string
}

interface SwiggyConnectPanelProps {
  accessToken: string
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
  pendingCallback,
  onCallbackHandled,
}: SwiggyConnectPanelProps) {
  const [connection, setConnection] = useState<SwiggyConnectionStatusView | null>(null)
  const [consentAccepted, setConsentAccepted] = useState(false)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Live MCP Food Explorer state (populated strictly from Swiggy MCP tool outputs)
  const [addresses, setAddresses] = useState<SwiggyAddressItem[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [searchQuery, setSearchQuery] = useState('biryani')
  const [restaurants, setRestaurants] = useState<SwiggyRestaurantItem[]>([])
  const [menuPreview, setMenuPreview] = useState<string | null>(null)
  const [ordersPreview, setOrdersPreview] = useState<string | null>(null)
  const [toolLoading, setToolLoading] = useState(false)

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
      setAddresses([])
      setRestaurants([])
      setMenuPreview(null)
      setOrdersPreview(null)
      setSelectedAddressId('')
      setSuccessMsg('Swiggy account disconnected and stored tokens cleared.')
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to disconnect Swiggy account.')
    } finally {
      setWorking(false)
    }
  }

  const handleLoadAddresses = async () => {
    setErrorMsg(null)
    setToolLoading(true)
    try {
      const data = await fetchSwiggyAddresses(accessToken)
      const list = Array.isArray(data.addresses) ? (data.addresses as SwiggyAddressItem[]) : []
      setAddresses(list)
      if (list.length > 0) {
        setSelectedAddressId(list[0].id)
      }
      if (list.length === 0) {
        setSuccessMsg('No saved addresses returned by Swiggy for this account.')
      }
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to fetch Swiggy addresses.')
    } finally {
      setToolLoading(false)
    }
  }

  const handleSearchRestaurants = async (event: FormEvent) => {
    event.preventDefault()
    if (!selectedAddressId) {
      setErrorMsg('Load and select a Swiggy saved address before searching restaurants.')
      return
    }
    setErrorMsg(null)
    setMenuPreview(null)
    setToolLoading(true)
    try {
      const data = await searchSwiggyRestaurants(accessToken, {
        query: searchQuery.trim() || 'biryani',
        addressId: selectedAddressId,
      })
      const list = Array.isArray(data.restaurants) ? (data.restaurants as SwiggyRestaurantItem[]) : []
      setRestaurants(list)
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to search Swiggy restaurants.')
    } finally {
      setToolLoading(false)
    }
  }

  const handleInspectMenu = async (restaurantId: string) => {
    if (!selectedAddressId) return
    setErrorMsg(null)
    setToolLoading(true)
    try {
      const data = await fetchSwiggyRestaurantMenu(accessToken, restaurantId, selectedAddressId)
      setMenuPreview(JSON.stringify(data, null, 2))
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to load restaurant menu.')
    } finally {
      setToolLoading(false)
    }
  }

  const handleLoadOrders = async () => {
    setErrorMsg(null)
    setToolLoading(true)
    try {
      const data = await fetchSwiggyOrders(accessToken, selectedAddressId || undefined)
      setOrdersPreview(JSON.stringify(data, null, 2))
    } catch (error) {
      setErrorMsg(error instanceof ApiRequestError ? error.message : 'Failed to load Swiggy order history.')
    } finally {
      setToolLoading(false)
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
            Connect your personal Swiggy account for live individual discovery & ordering via Swiggy Food MCP.
          </p>
        </div>
        {connection && (
          <span className={statusPillClass(connection.status)}>
            Status: {connection.status.replace(/_/g, ' ')}
          </span>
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

              <div className="swiggy-explorer">
                <h3>Live Individual Discovery (Via Connected MCP Session)</h3>
                <div className="registration-success-actions">
                  <button
                    className="secondary-dark-action small"
                    type="button"
                    disabled={toolLoading}
                    onClick={() => void handleLoadAddresses()}
                  >
                    <MapPin size={14} /> Load Saved Addresses
                  </button>
                  <button
                    className="secondary-dark-action small"
                    type="button"
                    disabled={toolLoading}
                    onClick={() => void handleLoadOrders()}
                  >
                    <UtensilsCrossed size={14} /> Fetch My Orders
                  </button>
                </div>

                {addresses.length > 0 && (
                  <label className="auth-field" style={{ marginTop: 12 }}>
                    <span>Select delivery address</span>
                    <select value={selectedAddressId} onChange={(e) => setSelectedAddressId(e.target.value)}>
                      {addresses.map((addr) => (
                        <option key={addr.id} value={addr.id}>
                          {addr.addressCategory ? `[${addr.addressCategory}] ` : ''}
                          {addr.addressLine}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <form className="swiggy-search-bar" onSubmit={handleSearchRestaurants}>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search live restaurants (e.g., biryani, dosa)..."
                    aria-label="Search live restaurants"
                  />
                  <button className="primary-action" type="submit" disabled={toolLoading}>
                    {toolLoading ? <Loader2 size={15} className="spin" /> : <Search size={15} />}
                    Search
                  </button>
                </form>

                {restaurants.length > 0 && (
                  <div className="table-scroll">
                    <table className="wolfy-table">
                      <thead>
                        <tr>
                          <th>Restaurant</th>
                          <th>Status</th>
                          <th>Rating &amp; ETA</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {restaurants.map((rest, idx) => (
                          <tr key={rest.id ?? `${rest.name}-${idx}`}>
                            <td>
                              <b>{rest.name}</b>
                              <div className="table-sub">
                                {rest.cuisines?.join(', ') ?? '—'} {rest.areaName ? `· ${rest.areaName}` : ''}
                              </div>
                            </td>
                            <td>{rest.availabilityStatus ?? 'UNKNOWN'}</td>
                            <td>
                              {rest.avgRating ?? '—'} ★ ·{' '}
                              {rest.deliveryTimeRange ?? (rest.deliveryTimeMinutes ? `${rest.deliveryTimeMinutes} min` : '—')}
                            </td>
                            <td>
                              {rest.id && (
                                <button
                                  className="secondary-dark-action small"
                                  type="button"
                                  disabled={toolLoading}
                                  onClick={() => void handleInspectMenu(rest.id!)}
                                >
                                  Browse Menu
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {menuPreview && (
                  <pre className="mcp-json-preview" aria-label="Menu output">
                    {menuPreview}
                  </pre>
                )}
                {ordersPreview && (
                  <pre className="mcp-json-preview" aria-label="Orders output">
                    {ordersPreview}
                  </pre>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </article>
  )
}
