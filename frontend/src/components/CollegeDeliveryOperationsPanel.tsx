import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CalendarX2,
  CheckCircle2,
  ClipboardList,
  Loader2,
  MapPin,
  Package,
  PlusCircle,
  RefreshCw,
  Truck,
} from 'lucide-react'
import {
  ApiRequestError,
  assignCollegeOrdersToBatch,
  closeCollegeOccurrence,
  createCollegeDeliveryBatch,
  createCollegeSlotException,
  fetchCollegeDeliveryBatchDetail,
  fetchCollegeDeliveryOverview,
  markCollegeOrderCollected,
  updateCollegeBatchStatus,
} from '../api/authApi'
import type {
  CampusDeliveryBatchDetailResponse,
  CampusDeliveryBatchStatus,
  CampusDeliveryOverviewResponse,
  CampusOrderView,
  SlotExceptionType,
} from '../types/auth'

type OpsTab = 'occurrences' | 'batches' | 'orders'

const ACTION_LABEL: Record<CampusDeliveryBatchStatus, string> = {
  PLANNED: 'Mark Planned',
  PREPARING: 'Start Preparing',
  READY_FOR_DISPATCH: 'Mark Ready for Dispatch',
  DISPATCHED: 'Dispatch to Campus',
  ARRIVED_AT_CAMPUS: 'Record Campus Arrival',
  COMPLETED: 'Complete Batch',
  CANCELLED: 'Cancel Batch',
}

function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—'
  return `₹${amount.toFixed(amount % 1 === 0 ? 0 : 2)}`
}

export function CollegeDeliveryOperationsPanel({ accessToken }: { accessToken: string }) {
  const [opsTab, setOpsTab] = useState<OpsTab>('occurrences')
  const [overview, setOverview] = useState<CampusDeliveryOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  // Holiday / Exception form
  const [exDate, setExDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [exSlotId, setExSlotId] = useState('')
  const [exType, setExType] = useState<SlotExceptionType>('HOLIDAY')
  const [exReason, setExReason] = useState('')

  // Close occurrence state
  const [closingOccId, setClosingOccId] = useState<string | null>(null)
  const [closeReason, setCloseReason] = useState('')

  // Create batch state
  const [batchOccurrenceId, setBatchOccurrenceId] = useState('')
  const [batchVendorId, setBatchVendorId] = useState('')
  const [batchNotes, setBatchNotes] = useState('')
  const [selectedOrderIdsForNewBatch, setSelectedOrderIdsForNewBatch] = useState<string[]>([])

  // Batch detail drawer + order assignment
  const [activeBatchDetail, setActiveBatchDetail] = useState<CampusDeliveryBatchDetailResponse | null>(null)
  const [batchTransitionNote, setBatchTransitionNote] = useState('')

  // Order filter
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('ALL')

  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadOverview = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current
    const run = (async () => {
      setLoading(true)
      try {
        const res = await fetchCollegeDeliveryOverview(accessToken, 7)
        setOverview(res)
        if (res.upcomingOccurrences.length > 0) {
          setBatchOccurrenceId((prev) =>
            prev && res.upcomingOccurrences.some((o) => o.id === prev) ? prev : res.upcomingOccurrences[0].id,
          )
        }
      } catch (err) {
        setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load scheduled delivery operations.')
      } finally {
        setLoading(false)
        inFlightRef.current = null
      }
    })()
    inFlightRef.current = run
    return run
  }, [accessToken])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  const handleCloseOccurrence = async (e: FormEvent) => {
    e.preventDefault()
    if (!closingOccId || !closeReason.trim()) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await closeCollegeOccurrence(accessToken, closingOccId, {
        reason: closeReason.trim(),
        targetStatus: 'CLOSED',
      })
      setClosingOccId(null)
      setCloseReason('')
      setStatusMsg('Slot occurrence closed with documented reason.')
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to close occurrence.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateException = async (e: FormEvent) => {
    e.preventDefault()
    if (!exReason.trim()) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await createCollegeSlotException(accessToken, {
        slotId: exSlotId || null,
        exceptionDate: exDate,
        exceptionType: exType,
        reason: exReason.trim(),
      })
      setExReason('')
      setStatusMsg(`Recorded ${exType} exception for ${exDate}. Matching open occurrences closed.`)
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to record holiday/closure exception.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateBatch = async (e: FormEvent) => {
    e.preventDefault()
    if (!batchOccurrenceId) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const created = await createCollegeDeliveryBatch(accessToken, {
        occurrenceId: batchOccurrenceId,
        vendorId: batchVendorId.trim() || undefined,
        operationalNotes: batchNotes.trim() || undefined,
        orderIds: selectedOrderIdsForNewBatch.length > 0 ? selectedOrderIdsForNewBatch : undefined,
      })
      setActiveBatchDetail(created)
      setBatchNotes('')
      setBatchVendorId('')
      setSelectedOrderIdsForNewBatch([])
      setStatusMsg(`Created Wolfy operational batch ${created.batch.batchReference}.`)
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to create delivery batch.')
    } finally {
      setBusy(false)
    }
  }

  const handleOpenBatch = async (batchId: string) => {
    setBusy(true)
    setErrorMsg(null)
    try {
      const detail = await fetchCollegeDeliveryBatchDetail(accessToken, batchId)
      setActiveBatchDetail(detail)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load batch details.')
    } finally {
      setBusy(false)
    }
  }

  const handleTransitionBatch = async (batchId: string, nextStatus: CampusDeliveryBatchStatus) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const updated = await updateCollegeBatchStatus(accessToken, batchId, {
        status: nextStatus,
        operationalNote: batchTransitionNote.trim() || undefined,
      })
      setActiveBatchDetail(updated)
      setBatchTransitionNote('')
      setStatusMsg(`Batch ${updated.batch.batchReference} transitioned to ${updated.batch.status}.`)
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to update batch status.')
    } finally {
      setBusy(false)
    }
  }

  const handleAssignSingleOrderToActiveBatch = async (orderId: string) => {
    if (!activeBatchDetail) return
    setBusy(true)
    setErrorMsg(null)
    try {
      const updated = await assignCollegeOrdersToBatch(accessToken, activeBatchDetail.batch.id, [orderId])
      setActiveBatchDetail(updated)
      setStatusMsg(`Assigned order to batch ${updated.batch.batchReference}.`)
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to assign order to batch.')
    } finally {
      setBusy(false)
    }
  }

  const handleMarkCollected = async (order: CampusOrderView) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const updated = await markCollegeOrderCollected(
        accessToken,
        order.id,
        `Collected by ${order.studentName} at ${order.pickupPointName}`,
      )
      setStatusMsg(`Order ${updated.orderNumber} marked individually collected / delivered.`)
      await loadOverview()
      if (activeBatchDetail && updated.deliveryBatchId === activeBatchDetail.batch.id) {
        const refreshed = await fetchCollegeDeliveryBatchDetail(accessToken, activeBatchDetail.batch.id)
        setActiveBatchDetail(refreshed)
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to mark order collected.')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !overview) {
    return (
      <article className="dashboard-card">
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading Scheduled Campus Delivery Operations...
        </div>
      </article>
    )
  }

  if (!overview) return null

  const eligibleUnassignedForNewBatch = overview.unassignedOrders.filter(
    (o) => !batchOccurrenceId || o.occurrenceId === batchOccurrenceId,
  )

  const filteredCollegeOrders = overview.collegeOrders.filter((ord) => {
    if (orderStatusFilter === 'ALL') return true
    if (orderStatusFilter === 'AWAITING') {
      return ord.status === 'PLACED' || ord.status === 'CONFIRMED' || ord.status === 'OUT_FOR_DELIVERY'
    }
    if (orderStatusFilter === 'AT_PICKUP') return ord.status === 'AT_PICKUP_POINT'
    if (orderStatusFilter === 'COMPLETED') return ord.status === 'DELIVERED'
    if (orderStatusFilter === 'CANCELLED') return ord.status === 'CANCELLED'
    return true
  })

  return (
    <article className="dashboard-card wolfy-ops-panel">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <Truck size={20} />
            <h2>Scheduled Delivery Operations ({overview.collegeName})</h2>
          </div>
          <p className="dashboard-meta">
            Timezone: <b>{overview.timezone}</b> · Operational batches organize Wolfy campus fulfillment cleanly
            without fabricating external provider pooling.
          </p>
        </div>

        <button
          type="button"
          className="secondary-dark-action small"
          disabled={busy}
          onClick={() => void loadOverview()}
        >
          <RefreshCw size={14} /> Refresh Operations
        </button>
      </div>

      {/* KPI Strip */}
      <div className="wolfy-ops-kpi-grid">
        <div className="wolfy-ops-kpi">
          <span>Awaiting Campus Arrival</span>
          <strong>{overview.awaitingCampusArrivalCount}</strong>
        </div>
        <div className="wolfy-ops-kpi accent">
          <span>Ready at Pickup Point</span>
          <strong>{overview.atPickupPointCount}</strong>
        </div>
        <div className="wolfy-ops-kpi ok">
          <span>Collected / Delivered</span>
          <strong>{overview.completedOrderCount}</strong>
        </div>
        <div className="wolfy-ops-kpi">
          <span>Cancelled Orders</span>
          <strong>{overview.cancelledOrderCount}</strong>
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

      <div className="wolfy-campus-tabs" role="tablist" aria-label="College delivery operations tabs">
        <button
          type="button"
          className={opsTab === 'occurrences' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
          onClick={() => setOpsTab('occurrences')}
        >
          Occurrences &amp; Holidays ({overview.upcomingOccurrences.length})
        </button>
        <button
          type="button"
          className={opsTab === 'batches' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
          onClick={() => setOpsTab('batches')}
        >
          Operational Batches ({overview.batches.length})
        </button>
        <button
          type="button"
          className={opsTab === 'orders' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
          onClick={() => setOpsTab('orders')}
        >
          Orders &amp; Pickup Handover ({overview.collegeOrders.length})
        </button>
      </div>

      {/* TAB 1: UPCOMING OCCURRENCES & HOLIDAYS */}
      {opsTab === 'occurrences' && (
        <div className="dashboard-stack">
          <div className="table-scroll">
            <table className="wolfy-table">
              <thead>
                <tr>
                  <th>Date &amp; Slot</th>
                  <th>Window &amp; Cutoff</th>
                  <th>Pickup Point</th>
                  <th>Orders</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {overview.upcomingOccurrences.map((occ) => (
                  <tr key={occ.id}>
                    <td>
                      <b>{occ.deliveryDate}</b>
                      <div className="table-sub">
                        {occ.slotName} ({occ.slotType === 'SCHEDULED_SLOT' ? 'Scheduled' : 'Off-Slot'})
                      </div>
                    </td>
                    <td>
                      {occ.startTime.slice(0, 5)}–{occ.endTime.slice(0, 5)}
                      <div className="table-sub">
                        Cutoff: {new Date(occ.cutoffAt).toLocaleString()}
                      </div>
                    </td>
                    <td>{occ.pickupPointName}</td>
                    <td>{occ.activeOrderCount ?? 0} order(s)</td>
                    <td>
                      <span className={occ.openForOrdering ? 'status-pill ok' : 'status-pill warn'}>
                        {occ.openForOrdering ? 'OPEN' : occ.status}
                      </span>
                      {occ.closureReason && <div className="table-sub">{occ.closureReason}</div>}
                    </td>
                    <td>
                      {occ.status === 'OPEN' && (
                        <button
                          type="button"
                          className="secondary-dark-action small"
                          onClick={() => setClosingOccId(occ.id)}
                        >
                          <CalendarX2 size={13} /> Close Occurrence
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {closingOccId && (
            <form className="ordering-address-form" onSubmit={(e) => void handleCloseOccurrence(e)}>
              <h4>Close Slot Occurrence (Reason Required)</h4>
              <label className="auth-field">
                <span>Closure Reason</span>
                <input
                  required
                  value={closeReason}
                  onChange={(e) => setCloseReason(e.target.value)}
                  placeholder="Campus convocation / maintenance / weather advisory..."
                />
              </label>
              <div className="registration-success-actions">
                <button
                  type="button"
                  className="secondary-dark-action small"
                  onClick={() => setClosingOccId(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="danger-action" disabled={busy}>
                  Confirm Occurrence Closure
                </button>
              </div>
            </form>
          )}

          <form className="ordering-address-form" onSubmit={(e) => void handleCreateException(e)}>
            <h4>Record College Holiday or Exceptional Non-Operating Date</h4>
            <div className="ordering-form-grid">
              <label className="auth-field">
                <span>Date</span>
                <input
                  type="date"
                  required
                  value={exDate}
                  onChange={(e) => setExDate(e.target.value)}
                />
              </label>
              <label className="auth-field">
                <span>Scope</span>
                <select value={exSlotId} onChange={(e) => setExSlotId(e.target.value)}>
                  <option value="">Entire College (All Slots)</option>
                  {Array.from(
                    new Map(overview.upcomingOccurrences.map((o) => [o.slotId, o])).values(),
                  ).map((occ) => (
                    <option key={occ.slotId} value={occ.slotId}>
                      Only {occ.slotName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="auth-field">
                <span>Type</span>
                <select
                  value={exType}
                  onChange={(e) => setExType(e.target.value as SlotExceptionType)}
                >
                  <option value="HOLIDAY">College Holiday</option>
                  <option value="CLOSED">Administrative Closure</option>
                  <option value="SPECIAL_CLOSURE">Special Event Closure</option>
                </select>
              </label>
              <label className="auth-field">
                <span>Reason</span>
                <input
                  required
                  value={exReason}
                  onChange={(e) => setExReason(e.target.value)}
                  placeholder="Republic Day Holiday / Exam Break"
                />
              </label>
            </div>
            <button type="submit" className="primary-action small" disabled={busy}>
              Save College Exception Date
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: DELIVERY BATCHES & LIFECYCLE */}
      {opsTab === 'batches' && (
        <div className="dashboard-stack">
          <form className="ordering-address-form" onSubmit={(e) => void handleCreateBatch(e)}>
            <h4>
              <PlusCircle size={15} style={{ display: 'inline', marginRight: 6 }} />
              Create Wolfy Operational Delivery Batch
            </h4>
            <div className="ordering-form-grid">
              <label className="auth-field">
                <span>Slot Occurrence</span>
                <select
                  value={batchOccurrenceId}
                  onChange={(e) => {
                    setBatchOccurrenceId(e.target.value)
                    setSelectedOrderIdsForNewBatch([])
                  }}
                >
                  {overview.upcomingOccurrences.map((occ) => (
                    <option key={occ.id} value={occ.id}>
                      {occ.deliveryDate} · {occ.slotName} ({occ.startTime.slice(0, 5)}–{occ.endTime.slice(0, 5)}) ·{' '}
                      {occ.activeOrderCount ?? 0} order(s)
                    </option>
                  ))}
                </select>
              </label>
              <label className="auth-field">
                <span>Optional Vendor Scope (blank = mixed batch)</span>
                <input
                  value={batchVendorId}
                  onChange={(e) => setBatchVendorId(e.target.value)}
                  placeholder="e.g. mock-dakshin-tiffins"
                />
              </label>
              <label className="auth-field">
                <span>Operational Notes</span>
                <input
                  value={batchNotes}
                  onChange={(e) => setBatchNotes(e.target.value)}
                  placeholder="Crate check at academic gate..."
                />
              </label>
            </div>

            {eligibleUnassignedForNewBatch.length > 0 && (
              <div className="batch-order-picker">
                <strong>Include unassigned orders for this occurrence:</strong>
                <div className="wolfy-category-strip" style={{ marginTop: 6 }}>
                  {eligibleUnassignedForNewBatch.map((ord) => {
                    const checked = selectedOrderIdsForNewBatch.includes(ord.id)
                    return (
                      <label key={ord.id} className="consent-checkbox">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedOrderIdsForNewBatch((prev) =>
                              prev.includes(ord.id) ? prev.filter((id) => id !== ord.id) : [...prev, ord.id],
                            )
                          }
                        />
                        <span>
                          {ord.orderNumber} ({ord.studentName} · {ord.vendorName})
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}

            <button type="submit" className="primary-action small" disabled={busy || !batchOccurrenceId}>
              Create Operational Batch
            </button>
          </form>

          {overview.batches.length === 0 ? (
            <div className="ordering-empty-state">
              <Package size={24} />
              <strong>No operational delivery batches created yet.</strong>
            </div>
          ) : (
            <div className="wolfy-batch-grid">
              {overview.batches.map((b) => (
                <div key={b.id} className="wolfy-batch-card">
                  <div className="card-header-split">
                    <div>
                      <strong>{b.batchReference}</strong> · {b.slotName}
                      <div className="table-sub">
                        {b.deliveryDate} ({b.windowStart.slice(0, 5)}–{b.windowEnd.slice(0, 5)}) ·{' '}
                        <MapPin size={12} style={{ display: 'inline' }} /> {b.pickupPointName}
                      </div>
                    </div>
                    <span className={b.status === 'CANCELLED' ? 'status-pill warn' : 'status-pill ok'}>
                      {b.status}
                    </span>
                  </div>

                  <p className="dashboard-meta">
                    Orders: <b>{b.orderCount}</b> ({b.totalItemCount} items) · Value: <b>{formatInr(b.totalPayableInr)}</b>
                  </p>
                  <p className="table-sub">{b.itemSummary}</p>

                  <div className="registration-success-actions">
                    <button
                      type="button"
                      className="secondary-dark-action small"
                      disabled={busy}
                      onClick={() => void handleOpenBatch(b.id)}
                    >
                      <ClipboardList size={14} /> Manage Orders &amp; History
                    </button>
                    {b.allowedNextStatuses.map((next) => (
                      <button
                        key={next}
                        type="button"
                        className={next === 'CANCELLED' ? 'danger-action' : 'primary-action small'}
                        disabled={busy}
                        onClick={() => void handleTransitionBatch(b.id, next)}
                      >
                        {ACTION_LABEL[next]}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeBatchDetail && (
            <div className="ordering-address-form">
              <div className="card-header-split">
                <h4>
                  Batch {activeBatchDetail.batch.batchReference} · Status: {activeBatchDetail.batch.status}
                </h4>
                <button
                  type="button"
                  className="secondary-dark-action small"
                  onClick={() => setActiveBatchDetail(null)}
                >
                  Close Detail
                </button>
              </div>

              <label className="auth-field">
                <span>Operational Transition Note (optional for next status change)</span>
                <input
                  value={batchTransitionNote}
                  onChange={(e) => setBatchTransitionNote(e.target.value)}
                  placeholder="Driver reached academic block gate..."
                />
              </label>

              {overview.unassignedOrders.filter((o) => o.occurrenceId === activeBatchDetail.batch.occurrenceId).length >
                0 &&
                ['PLANNED', 'PREPARING', 'READY_FOR_DISPATCH'].includes(activeBatchDetail.batch.status) && (
                  <div>
                    <strong>Assign Eligible Unassigned Orders:</strong>
                    <div className="registration-success-actions" style={{ marginTop: 6 }}>
                      {overview.unassignedOrders
                        .filter((o) => o.occurrenceId === activeBatchDetail.batch.occurrenceId)
                        .map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            className="secondary-dark-action small"
                            disabled={busy}
                            onClick={() => void handleAssignSingleOrderToActiveBatch(u.id)}
                          >
                            + Add {u.orderNumber} ({u.studentName})
                          </button>
                        ))}
                    </div>
                  </div>
                )}

              <strong>Assigned Individual Orders ({activeBatchDetail.orders.length})</strong>
              {activeBatchDetail.orders.length === 0 ? (
                <p className="dashboard-meta">No individual student orders assigned to this batch yet.</p>
              ) : (
                <div className="table-scroll">
                  <table className="wolfy-table">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Student</th>
                        <th>Items &amp; Total</th>
                        <th>Order Status</th>
                        <th>Handover</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeBatchDetail.orders.map((ord) => (
                        <tr key={ord.id}>
                          <td><code>{ord.orderNumber}</code></td>
                          <td>{ord.studentName}</td>
                          <td>
                            {ord.items.map((i) => `${i.quantity}× ${i.itemName}`).join(', ')} ·{' '}
                            {formatInr(ord.totalPayableInr)}
                          </td>
                          <td>{ord.status}</td>
                          <td>
                            {ord.status === 'AT_PICKUP_POINT' && (
                              <button
                                type="button"
                                className="primary-action small"
                                disabled={busy}
                                onClick={() => void handleMarkCollected(ord)}
                              >
                                Mark Collected
                              </button>
                            )}
                            {ord.status === 'DELIVERED' && (
                              <span className="status-pill ok">Collected</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <strong>Batch Audit History</strong>
              <div className="timeline-list">
                {activeBatchDetail.history.map((h) => (
                  <div key={h.id} className="timeline-item">
                    <b>
                      {h.previousStatus ? `${h.previousStatus} → ${h.newStatus}` : h.newStatus}
                    </b>
                    <div className="timeline-meta">
                      By {h.actorEmail} ({h.actorRole}) · {new Date(h.createdAt).toLocaleString()}
                    </div>
                    {h.operationalNote && <p className="timeline-comment">{h.operationalNote}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INDIVIDUAL ORDERS & PICKUP HANDOVER */}
      {opsTab === 'orders' && (
        <div className="dashboard-stack">
          <div className="wolfy-category-strip">
            {[
              { key: 'ALL', label: 'All Orders' },
              { key: 'AWAITING', label: 'Awaiting Arrival' },
              { key: 'AT_PICKUP', label: 'Ready at Pickup Point' },
              { key: 'COMPLETED', label: 'Collected / Completed' },
              { key: 'CANCELLED', label: 'Cancelled' },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                className={orderStatusFilter === f.key ? 'filter-chip active' : 'filter-chip'}
                onClick={() => setOrderStatusFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="table-scroll">
            <table className="wolfy-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Student</th>
                  <th>Date &amp; Slot</th>
                  <th>Pickup &amp; Batch</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredCollegeOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td><code>{ord.orderNumber}</code></td>
                    <td>{ord.studentName}</td>
                    <td>
                      {ord.targetDeliveryDate} · {ord.slotName}
                    </td>
                    <td>
                      {ord.pickupPointName}
                      {ord.deliveryBatchReference && (
                        <div className="table-sub">Batch {ord.deliveryBatchReference}</div>
                      )}
                    </td>
                    <td>{ord.status}</td>
                    <td>
                      {ord.status === 'AT_PICKUP_POINT' ? (
                        <button
                          type="button"
                          className="primary-action small"
                          disabled={busy}
                          onClick={() => void handleMarkCollected(ord)}
                        >
                          Mark Collected
                        </button>
                      ) : ord.collectedAt ? (
                        <span className="table-sub">
                          Collected {new Date(ord.collectedAt).toLocaleTimeString()}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </article>
  )
}
