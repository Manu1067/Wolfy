import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Minus,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck,
  XCircle,
} from 'lucide-react'
import {
  ApiRequestError,
  cancelFlexibleOffSlotRequest,
  createCollegeFlexibleBatch,
  fetchCampusVendorMenu,
  fetchCollegeFlexibleOffSlotOverview,
  fetchStudentFlexibleOffSlotWorkspace,
  markCollegeFlexibleRequestCompleted,
  quoteFlexibleOffSlot,
  reviewCollegeFlexibleOffSlotRequest,
  submitFlexibleOffSlotRequest,
  updateCollegeFlexibleBatchStatus,
} from '../api/authApi'
import type {
  CampusDeliveryBatchStatus,
  CampusFoodVendorView,
  CampusVendorMenuView,
  CollegeFlexibleOffSlotOverviewResponse,
  FlexibleOffSlotQuoteResponse,
  FlexibleOffSlotRequestStatus,
  PickupPointView,
  StudentFlexibleOffSlotWorkspaceResponse,
} from '../types/auth'

function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—'
  return `₹${amount.toFixed(amount % 1 === 0 ? 0 : 2)}`
}

function statusPillClass(status: FlexibleOffSlotRequestStatus | CampusDeliveryBatchStatus): string {
  if (status === 'CONFIRMED' || status === 'COMPLETED') return 'wolfy-pill verified'
  if (status === 'ELIGIBLE_FOR_REVIEW' || status === 'AWAITING_FULFILLMENT_CONFIRMATION') return 'wolfy-pill warning'
  if (status === 'REJECTED' || status === 'CANCELLED') return 'wolfy-pill rejected'
  return 'wolfy-pill neutral'
}

export function StudentFlexibleOffSlotPanel({
  accessToken,
  pickupPoints,
  vendors,
  isVerifiedCampus,
  onSwitchToScheduledTab,
}: {
  accessToken: string
  pickupPoints: PickupPointView[]
  vendors: CampusFoodVendorView[]
  isVerifiedCampus: boolean
  onSwitchToScheduledTab: () => void
}) {
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [workspace, setWorkspace] = useState<StudentFlexibleOffSlotWorkspaceResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  // Request builder state
  const [pickupPointId, setPickupPointId] = useState('')
  const [startTime, setStartTime] = useState('15:00')
  const [endTime, setEndTime] = useState('16:30')
  const [activeVendorId, setActiveVendorId] = useState('')
  const [activeMenu, setActiveMenu] = useState<CampusVendorMenuView | null>(null)
  const [menuLoading, setMenuLoading] = useState(false)
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [studentNote, setStudentNote] = useState('')
  const [quote, setQuote] = useState<FlexibleOffSlotQuoteResponse | null>(null)
  const [confirmedConditions, setConfirmedConditions] = useState(false)

  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadWorkspace = useCallback(
    async (dateOverride?: string) => {
      if (inFlightRef.current) return inFlightRef.current
      const run = (async () => {
        setLoading(true)
        setErrorMsg(null)
        try {
          const data = await fetchStudentFlexibleOffSlotWorkspace(accessToken, dateOverride ?? selectedDate)
          setWorkspace(data)
        } catch (err) {
          setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load flexible off-slot workspace.')
        } finally {
          setLoading(false)
          inFlightRef.current = null
        }
      })()
      inFlightRef.current = run
      return run
    },
    [accessToken, selectedDate],
  )

  useEffect(() => {
    void loadWorkspace(selectedDate)
  }, [loadWorkspace, selectedDate])

  useEffect(() => {
    if (!pickupPointId && pickupPoints.length > 0) {
      const def = pickupPoints.find((p) => p.defaultPoint) ?? pickupPoints[0]
      setPickupPointId(def.id)
    }
  }, [pickupPointId, pickupPoints])

  useEffect(() => {
    if (!activeVendorId && vendors.length > 0) {
      setActiveVendorId(vendors[0].id)
    }
  }, [activeVendorId, vendors])

  useEffect(() => {
    if (!activeVendorId) return
    let active = true
    setMenuLoading(true)
    fetchCampusVendorMenu(accessToken, activeVendorId)
      .then((menu) => {
        if (active) setActiveMenu(menu)
      })
      .catch(() => {
        if (active) setActiveMenu(null)
      })
      .finally(() => {
        if (active) setMenuLoading(false)
      })
    return () => {
      active = false
    }
  }, [accessToken, activeVendorId])

  const selectedItems = Object.entries(quantities)
    .filter(([, qty]) => qty > 0)
    .map(([itemId, quantity]) => ({ itemId, quantity }))

  const handleQuote = async () => {
    if (!pickupPointId || !activeVendorId || selectedItems.length === 0) {
      setErrorMsg('Select a campus pickup point and at least one food item before requesting a quote.')
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    setConfirmedConditions(false)
    try {
      const q = await quoteFlexibleOffSlot(accessToken, {
        pickupPointId,
        vendorId: activeVendorId,
        requestedDeliveryDate: selectedDate,
        requestedStartTime: `${startTime}:00`,
        requestedEndTime: `${endTime}:00`,
        items: selectedItems,
      })
      setQuote(q)
    } catch (err) {
      setQuote(null)
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to compute flexible off-slot quote.')
    } finally {
      setBusy(false)
    }
  }

  const handleSubmitRequest = async () => {
    if (!quote || !confirmedConditions) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const created = await submitFlexibleOffSlotRequest(accessToken, {
        slotId: quote.slotId,
        pickupPointId: quote.pickupPointId,
        vendorId: quote.vendorId,
        requestedDeliveryDate: quote.requestedDeliveryDate,
        requestedStartTime: quote.requestedStartTime,
        requestedEndTime: quote.requestedEndTime,
        studentNote: studentNote.trim() || undefined,
        userConfirmed: true,
        items: selectedItems,
      })
      setQuote(null)
      setQuantities({})
      setStudentNote('')
      setConfirmedConditions(false)
      setStatusMsg(
        `Flexible off-slot request ${created.requestNumber} submitted (${created.status}). Awaiting authorized campus operations confirmation.`,
      )
      await loadWorkspace(selectedDate)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to submit flexible off-slot request.')
    } finally {
      setBusy(false)
    }
  }

  const handleCancelRequest = async (requestId: string) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const cancelled = await cancelFlexibleOffSlotRequest(accessToken, requestId)
      setStatusMsg(`Flexible request ${cancelled.requestNumber} was cancelled and removed from combined demand.`)
      await loadWorkspace(selectedDate)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to cancel flexible off-slot request.')
    } finally {
      setBusy(false)
    }
  }

  const summary = workspace?.selectedWindowSummary
  const pct =
    summary && summary.illustrativeThresholdInr > 0
      ? Math.min(100, Math.round((summary.combinedDemandInr / summary.illustrativeThresholdInr) * 100))
      : 0

  return (
    <div className="wolfy-panel-stack">
      <div className="wolfy-offslot-separation-banner">
        <Info size={18} />
        <div>
          <strong>Separate Off-Slot Workflow — Scheduled Lunch &amp; Evening Deliveries Remain Unaffected</strong>
          <p>
            Flexible off-slot requests are only for hours outside recurring campus Lunch/Evening windows. Regular
            scheduled slots NEVER require a minimum student count or ₹2,000 combined demand.
          </p>
          <button type="button" className="link-action" onClick={onSwitchToScheduledTab}>
            Return to zero-minimum Scheduled Campus Ordering →
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}
      {statusMsg && (
        <div className="auth-alert success" role="status">
          <CheckCircle2 size={18} />
          <span>{statusMsg}</span>
        </div>
      )}

      {loading && !workspace ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading flexible off-slot demand window...
        </div>
      ) : (
        summary && (
          <div className="wolfy-pool-section offslot">
            <div className="wolfy-pool-header">
              <div>
                <h3>
                  {summary.slotName} · {summary.deliveryDate} ({summary.windowStart.slice(0, 5)} –{' '}
                  {summary.windowEnd.slice(0, 5)})
                </h3>
                <span className="dashboard-meta">
                  Window Key: <b>{summary.demandWindowKey}</b> · Campus registration:{' '}
                  <b>{isVerifiedCampus ? 'Verified' : 'Pending'}</b>
                </span>
              </div>
              <div className="wolfy-inline-controls">
                <input
                  type="date"
                  value={selectedDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => {
                    setSelectedDate(e.target.value)
                    setQuote(null)
                  }}
                />
                <button
                  type="button"
                  className="secondary-dark-action small"
                  disabled={loading}
                  onClick={() => void loadWorkspace(selectedDate)}
                >
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            </div>

            <div className="wolfy-offslot-progress-box">
              <div className="wolfy-kpi-row">
                <div>
                  <small>Eligible Combined Demand</small>
                  <strong>{formatInr(summary.combinedDemandInr)}</strong>
                </div>
                <div>
                  <small>Illustrative Signal Target</small>
                  <strong>{formatInr(summary.illustrativeThresholdInr)}</strong>
                </div>
                <div>
                  <small>Remaining Demand Signal</small>
                  <strong>{formatInr(summary.remainingToThresholdInr)}</strong>
                </div>
                <div>
                  <small>Participating Students</small>
                  <strong>{summary.participatingStudentsCount}</strong>
                </div>
                <div>
                  <small>Off-Slot Delivery Fee</small>
                  <strong>
                    {formatInr(summary.baseDeliveryFeeInr)} + {formatInr(summary.additionalOffSlotFeeInr)} surcharge
                  </strong>
                </div>
              </div>
              <div className="wolfy-progress-track">
                <div className="wolfy-progress-fill" style={{ width: `${pct}%` }} />
              </div>
              <p className="dashboard-meta">{summary.policyNotice}</p>
            </div>
          </div>
        )
      )}

      {/* Request Builder */}
      <div className="wolfy-subcard">
        <h4>Request Flexible Off-Slot Campus Delivery</h4>
        <div className="wolfy-campus-controls-grid">
          <label className="auth-field">
            <span>Campus Pickup Point</span>
            <select
              value={pickupPointId}
              onChange={(e) => {
                setPickupPointId(e.target.value)
                setQuote(null)
              }}
            >
              {pickupPoints.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.defaultPoint ? '(Default)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label className="auth-field">
            <span>Preferred Start Time</span>
            <input
              type="time"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value)
                setQuote(null)
              }}
            />
          </label>
          <label className="auth-field">
            <span>Preferred End Time</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value)
                setQuote(null)
              }}
            />
          </label>
          <label className="auth-field">
            <span>Sample Provider / Kitchen</span>
            <select
              value={activeVendorId}
              onChange={(e) => {
                setActiveVendorId(e.target.value)
                setQuantities({})
                setQuote(null)
              }}
            >
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} {v.mockData ? '(MOCK_DEV Sample)' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>

        {menuLoading ? (
          <div className="dashboard-loading">
            <Loader2 size={16} className="spin" /> Loading menu items...
          </div>
        ) : (
          activeMenu && (
            <div className="wolfy-menu-grid">
              {activeMenu.items.map((item) => {
                const qty = quantities[item.id] ?? 0
                return (
                  <div key={item.id} className={item.inStock ? 'wolfy-menu-row' : 'wolfy-menu-row out'}>
                    <div>
                      <strong>
                        {item.name} · {formatInr(item.priceInr)}
                      </strong>
                      <div className="table-sub">
                        {item.category} · {item.veg ? 'Veg' : 'Non-Veg'}
                        {item.mockData ? ' · Sample MOCK_DEV item' : ''}
                        {!item.inStock ? ' · Out of stock' : ''}
                      </div>
                    </div>
                    <div className="wolfy-qty-controls">
                      <button
                        type="button"
                        disabled={!item.inStock || qty === 0}
                        onClick={() => {
                          setQuantities((prev) => ({ ...prev, [item.id]: Math.max(0, (prev[item.id] ?? 0) - 1) }))
                          setQuote(null)
                        }}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{qty}</span>
                      <button
                        type="button"
                        disabled={!item.inStock}
                        onClick={() => {
                          setQuantities((prev) => ({ ...prev, [item.id]: (prev[item.id] ?? 0) + 1 }))
                          setQuote(null)
                        }}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        )}

        <div className="wolfy-inline-controls" style={{ marginTop: '0.85rem' }}>
          <input
            type="text"
            placeholder="Optional delivery note (hostel block / timing context)"
            value={studentNote}
            onChange={(e) => setStudentNote(e.target.value)}
            maxLength={300}
            style={{ flex: 1 }}
          />
          <button
            type="button"
            className="primary-cta"
            disabled={busy || selectedItems.length === 0}
            onClick={() => void handleQuote()}
          >
            <Sparkles size={15} /> Preview Flexible Quote &amp; Fees
          </button>
        </div>

        {quote && (
          <div className="wolfy-quote-box" style={{ marginTop: '1rem' }}>
            <h5>Server-Calculated Off-Slot Request Breakdown ({quote.mockData ? 'MOCK_DEV' : quote.providerSource})</h5>
            <div className="wolfy-quote-lines">
              <div>
                <span>Item Subtotal</span>
                <b>{formatInr(quote.itemSubtotalInr)}</b>
              </div>
              <div>
                <span>Base Delivery Fee</span>
                <b>{formatInr(quote.baseDeliveryFeeInr)}</b>
              </div>
              <div>
                <span>Additional Off-Slot Fee</span>
                <b>{formatInr(quote.additionalOffSlotFeeInr)}</b>
              </div>
              <div className="total">
                <span>Estimated Total Payable</span>
                <b>{formatInr(quote.totalEstimatedPayableInr)}</b>
              </div>
            </div>
            <p className="dashboard-meta">{quote.feeDisclosure}</p>
            <p className="dashboard-meta">
              Window demand after submission: <b>{formatInr(quote.projectedCombinedDemandInr)}</b> /{' '}
              {formatInr(quote.illustrativeThresholdInr)} (Remaining: {formatInr(quote.remainingToThresholdInr)}).{' '}
              {quote.fulfillmentDisclaimer}
            </p>
            {quote.duplicateActiveRequestExists ? (
              <div className="auth-alert error">
                <AlertCircle size={16} />
                <span>
                  You already have an active request for {quote.requestedDeliveryDate}. Cancel it below before creating a
                  new one.
                </span>
              </div>
            ) : (
              <div className="wolfy-confirm-strip">
                <label className="wolfy-checkbox-label">
                  <input
                    type="checkbox"
                    checked={confirmedConditions}
                    onChange={(e) => setConfirmedConditions(e.target.checked)}
                  />
                  <span>
                    I understand the additional off-slot charge applies and that fulfillment requires explicit campus
                    operations confirmation even if ₹{quote.illustrativeThresholdInr} combined demand is reached.
                  </span>
                </label>
                <button
                  type="button"
                  className="primary-cta"
                  disabled={busy || !quote.validForRequest || !confirmedConditions}
                  onClick={() => void handleSubmitRequest()}
                >
                  {busy ? 'Submitting...' : 'Submit Flexible Off-Slot Request'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Student Flexible Request History */}
      <div className="wolfy-subcard">
        <h4>My Flexible Off-Slot Requests ({workspace?.myRequests.length ?? 0})</h4>
        {!workspace || workspace.myRequests.length === 0 ? (
          <p className="dashboard-meta">
            You have no flexible off-slot requests yet. For daily Lunch (12:30 PM – 2:00 PM) and Evening (6:00 PM – 8:00
            PM) meals without minimums, use Scheduled Campus Slots.
          </p>
        ) : (
          <div className="wolfy-order-list">
            {workspace.myRequests.map((req) => (
              <div key={req.id} className="wolfy-order-card">
                <div className="card-header-split">
                  <div>
                    <strong>
                      {req.requestNumber} · {req.vendorName} {req.mockRequest ? '(MOCK_DEV)' : ''}
                    </strong>
                    <div className="table-sub">
                      {req.requestedDeliveryDate} ({req.requestedStartTime.slice(0, 5)} –{' '}
                      {req.requestedEndTime.slice(0, 5)}) · Pickup: {req.pickupPointName}
                    </div>
                  </div>
                  <span className={statusPillClass(req.status)}>{req.status}</span>
                </div>

                <div className="wolfy-kpi-row compact">
                  <span>
                    Estimated Total: <b>{formatInr(req.totalEstimatedPayableInr)}</b> (incl.{' '}
                    {formatInr(req.additionalOffSlotFeeInr)} off-slot fee)
                  </span>
                  <span>
                    Window Demand: <b>{formatInr(req.currentWindowCombinedDemandInr)}</b> /{' '}
                    {formatInr(req.illustrativeThresholdInr)} ({req.windowParticipatingStudentsCount} student(s))
                  </span>
                  <span>
                    Fulfillment:{' '}
                    <b>
                      {req.fulfillmentConfirmed
                        ? `Confirmed${req.deliveryBatchReference ? ` · Batch ${req.deliveryBatchReference}` : ''}`
                        : 'Awaiting Authorized Review/Confirmation'}
                    </b>
                  </span>
                </div>

                {req.decisionReason && (
                  <p className="dashboard-meta">
                    Operations Note: <b>{req.decisionReason}</b>
                  </p>
                )}

                {req.history.length > 0 && (
                  <div className="wolfy-timeline-mini">
                    {req.history.map((h) => (
                      <div key={h.id} className="wolfy-timeline-step">
                        <span>{h.milestoneLabel}</span>
                        <small>{new Date(h.createdAt).toLocaleString()}</small>
                      </div>
                    ))}
                  </div>
                )}

                {req.studentCancellable && (
                  <div className="registration-success-actions">
                    <button
                      type="button"
                      className="secondary-dark-action small"
                      disabled={busy}
                      onClick={() => void handleCancelRequest(req.id)}
                    >
                      <XCircle size={14} /> Cancel Request
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function CollegeFlexibleOffSlotPanel({
  accessToken,
  collegeId,
}: {
  accessToken: string
  collegeId: string
}) {
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [overview, setOverview] = useState<CollegeFlexibleOffSlotOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  // Review modal/inline state
  const [reasonByReq, setReasonByReq] = useState<Record<string, string>>({})
  const [selectedForBatch, setSelectedForBatch] = useState<Record<string, boolean>>({})
  const [batchNotes, setBatchNotes] = useState('')

  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadOverview = useCallback(
    async (dateOverride?: string) => {
      if (inFlightRef.current) return inFlightRef.current
      const run = (async () => {
        setLoading(true)
        setErrorMsg(null)
        try {
          const data = await fetchCollegeFlexibleOffSlotOverview(
            accessToken,
            collegeId,
            dateOverride ?? selectedDate,
          )
          setOverview(data)
        } catch (err) {
          setErrorMsg(
            err instanceof ApiRequestError ? err.message : 'Unable to load flexible off-slot operations overview.',
          )
        } finally {
          setLoading(false)
          inFlightRef.current = null
        }
      })()
      inFlightRef.current = run
      return run
    },
    [accessToken, collegeId, selectedDate],
  )

  useEffect(() => {
    void loadOverview(selectedDate)
  }, [loadOverview, selectedDate])

  const handleReview = async (requestId: string, targetStatus: FlexibleOffSlotRequestStatus) => {
    const reason = (reasonByReq[requestId] ?? '').trim()
    if (targetStatus === 'REJECTED' && !reason) {
      setErrorMsg('Please enter a mandatory rejection reason before rejecting a flexible request.')
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const updated = await reviewCollegeFlexibleOffSlotRequest(accessToken, collegeId, requestId, targetStatus, reason)
      setStatusMsg(`Request ${updated.requestNumber} updated to ${updated.status}.`)
      await loadOverview(selectedDate)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to review flexible request.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateBatch = async (e: FormEvent) => {
    e.preventDefault()
    const requestIds = Object.entries(selectedForBatch)
      .filter(([, checked]) => checked)
      .map(([id]) => id)
    if (requestIds.length === 0) {
      setErrorMsg('Select at least one CONFIRMED flexible request on the selected date to batch.')
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const created = await createCollegeFlexibleBatch(accessToken, collegeId, {
        deliveryDate: selectedDate,
        operationalNotes: batchNotes.trim() || undefined,
        requestIds,
      })
      setSelectedForBatch({})
      setBatchNotes('')
      setStatusMsg(`Created separate flexible delivery batch ${created.batchReference} (${created.requestCount} request(s)).`)
      await loadOverview(selectedDate)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to create flexible delivery batch.')
    } finally {
      setBusy(false)
    }
  }

  const handleBatchTransition = async (batchId: string, nextStatus: CampusDeliveryBatchStatus) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const updated = await updateCollegeFlexibleBatchStatus(accessToken, collegeId, batchId, nextStatus)
      setStatusMsg(`Flexible batch ${updated.batchReference} updated to ${updated.status}.`)
      await loadOverview(selectedDate)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to update flexible batch status.')
    } finally {
      setBusy(false)
    }
  }

  const handleMarkCompleted = async (requestId: string) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const updated = await markCollegeFlexibleRequestCompleted(accessToken, collegeId, requestId)
      setStatusMsg(`Flexible request ${updated.requestNumber} marked COMPLETED at pickup point.`)
      await loadOverview(selectedDate)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to mark flexible request completed.')
    } finally {
      setBusy(false)
    }
  }

  const confirmableBatchCandidates =
    overview?.requests.filter(
      (r) => r.requestedDeliveryDate === selectedDate && r.status === 'CONFIRMED' && !r.deliveryBatchId,
    ) ?? []

  return (
    <article className="dashboard-card">
      <div className="card-header-split">
        <div className="card-heading">
          <Clock size={19} />
          <h2>Flexible Off-Slot Delivery Operations (Separate from Scheduled Slots)</h2>
        </div>
        <div className="wolfy-inline-controls">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          <button
            type="button"
            className="secondary-dark-action small"
            disabled={loading}
            onClick={() => void loadOverview(selectedDate)}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}
      {statusMsg && (
        <div className="auth-alert success" role="status">
          <CheckCircle2 size={18} />
          <span>{statusMsg}</span>
        </div>
      )}

      {loading && !overview ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading flexible off-slot operations...
        </div>
      ) : (
        overview && (
          <div className="wolfy-panel-stack">
            <div className="wolfy-kpi-row">
              <div>
                <small>Window Combined Demand ({overview.selectedDate})</small>
                <strong>
                  {formatInr(overview.windowSummary.combinedDemandInr)} /{' '}
                  {formatInr(overview.windowSummary.illustrativeThresholdInr)}
                </strong>
              </div>
              <div>
                <small>Awaiting Review / Confirm</small>
                <strong>{overview.gatheringOrReviewCount}</strong>
              </div>
              <div>
                <small>Confirmed (Active)</small>
                <strong>{overview.confirmedCount}</strong>
              </div>
              <div>
                <small>Active Flexible Batches</small>
                <strong>{overview.activeBatchesCount}</strong>
              </div>
              <div>
                <small>Completed / Cancelled</small>
                <strong>
                  {overview.completedCount} / {overview.rejectedOrCancelledCount}
                </strong>
              </div>
            </div>

            <div className="rule-note">
              <ShieldCheck size={16} />
              <span>
                Fulfillment requires explicit authorized confirmation. Reaching ₹
                {overview.windowSummary.illustrativeThresholdInr} never auto-confirms delivery.
              </span>
            </div>

            {/* Flexible Requests Table */}
            <h3>Student Flexible Off-Slot Requests ({overview.requests.length})</h3>
            {overview.requests.length === 0 ? (
              <p className="dashboard-meta">No flexible off-slot requests submitted for {overview.collegeName} yet.</p>
            ) : (
              <div className="table-scroll">
                <table className="wolfy-table">
                  <thead>
                    <tr>
                      <th>Batch?</th>
                      <th>Request &amp; Student</th>
                      <th>Window &amp; Pickup</th>
                      <th>Amounts</th>
                      <th>Status</th>
                      <th>Operations Review / Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.requests.map((r) => {
                      const canBatch =
                        r.requestedDeliveryDate === selectedDate && r.status === 'CONFIRMED' && !r.deliveryBatchId
                      const canReview =
                        r.status === 'REQUESTED' ||
                        r.status === 'GATHERING_DEMAND' ||
                        r.status === 'ELIGIBLE_FOR_REVIEW' ||
                        r.status === 'AWAITING_FULFILLMENT_CONFIRMATION'
                      return (
                        <tr key={r.id}>
                          <td>
                            {canBatch ? (
                              <input
                                type="checkbox"
                                checked={Boolean(selectedForBatch[r.id])}
                                onChange={(e) =>
                                  setSelectedForBatch((prev) => ({ ...prev, [r.id]: e.target.checked }))
                                }
                              />
                            ) : r.deliveryBatchReference ? (
                              <small>{r.deliveryBatchReference}</small>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <b>{r.requestNumber}</b> · {r.studentName}
                            <div className="table-sub">
                              {r.vendorName} ({r.totalItemCount} item(s))
                            </div>
                          </td>
                          <td>
                            {r.requestedDeliveryDate} ({r.requestedStartTime.slice(0, 5)}–
                            {r.requestedEndTime.slice(0, 5)})
                            <div className="table-sub">{r.pickupPointName}</div>
                          </td>
                          <td>
                            {formatInr(r.totalEstimatedPayableInr)}
                            <div className="table-sub">
                              Food {formatInr(r.itemSubtotalInr)} · Extra {formatInr(r.additionalOffSlotFeeInr)}
                            </div>
                          </td>
                          <td>
                            <span className={statusPillClass(r.status)}>{r.status}</span>
                            {r.thresholdSignalReached && (
                              <div className="table-sub">Threshold signal met (review only)</div>
                            )}
                          </td>
                          <td>
                            {canReview && (
                              <div className="wolfy-inline-controls">
                                <input
                                  type="text"
                                  placeholder="Decision note / rejection reason"
                                  value={reasonByReq[r.id] ?? ''}
                                  onChange={(e) =>
                                    setReasonByReq((prev) => ({ ...prev, [r.id]: e.target.value }))
                                  }
                                />
                                <button
                                  type="button"
                                  className="primary-cta small"
                                  disabled={busy}
                                  onClick={() => void handleReview(r.id, 'CONFIRMED')}
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  className="secondary-dark-action small"
                                  disabled={busy}
                                  onClick={() => void handleReview(r.id, 'REJECTED')}
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                            {r.status === 'ARRIVED_AT_CAMPUS' && (
                              <button
                                type="button"
                                className="primary-cta small"
                                disabled={busy}
                                onClick={() => void handleMarkCompleted(r.id)}
                              >
                                Mark Collected
                              </button>
                            )}
                            {!canReview && r.status !== 'ARRIVED_AT_CAMPUS' && (
                              <span className="table-sub">{r.decisionReason ?? 'No pending review'}</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Create Separate Flexible Batch */}
            {confirmableBatchCandidates.length > 0 && (
              <form className="wolfy-subcard" onSubmit={(e) => void handleCreateBatch(e)}>
                <h4>
                  Coordinate Separate Flexible Off-Slot Batch ({confirmableBatchCandidates.length} confirmed request(s) on{' '}
                  {selectedDate})
                </h4>
                <div className="wolfy-inline-controls">
                  <input
                    type="text"
                    placeholder="Operational notes for flexible batch dispatch"
                    value={batchNotes}
                    onChange={(e) => setBatchNotes(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="primary-cta" disabled={busy}>
                    <Package size={15} /> Create Flexible Batch
                  </button>
                </div>
              </form>
            )}

            {/* Existing Flexible Batches */}
            <h3>Flexible Off-Slot Delivery Batches ({overview.flexibleBatches.length})</h3>
            {overview.flexibleBatches.length === 0 ? (
              <p className="dashboard-meta">No flexible off-slot batches created yet.</p>
            ) : (
              <div className="wolfy-order-list">
                {overview.flexibleBatches.map((b) => (
                  <div key={b.id} className="wolfy-order-card">
                    <div className="card-header-split">
                      <div>
                        <strong>
                          <Truck size={15} /> {b.batchReference} · {b.deliveryDate} ({b.windowStart.slice(0, 5)}–
                          {b.windowEnd.slice(0, 5)})
                        </strong>
                        <div className="table-sub">
                          Pickup: {b.pickupPointName} · {b.requestCount} request(s) · {formatInr(b.totalEstimatedValueInr)}
                        </div>
                        <div className="table-sub">{b.itemSummary}</div>
                      </div>
                      <span className={statusPillClass(b.status)}>{b.status}</span>
                    </div>
                    {b.allowedNextStatuses.length > 0 && (
                      <div className="wolfy-inline-controls" style={{ marginTop: '0.5rem' }}>
                        {b.allowedNextStatuses.map((nextSt) => (
                          <button
                            key={nextSt}
                            type="button"
                            className={nextSt === 'CANCELLED' ? 'secondary-dark-action small' : 'primary-cta small'}
                            disabled={busy}
                            onClick={() => void handleBatchTransition(b.id, nextSt)}
                          >
                            Move to {nextSt.replace(/_/g, ' ')}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      )}
    </article>
  )
}
