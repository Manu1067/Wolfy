import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  PlusCircle,
  Settings,
  Sliders,
} from 'lucide-react'
import {
  ApiRequestError,
  createCollegeDeliverySlot,
  createCollegePickupPoint,
  fetchCollegeOrderingOverview,
  fetchPlatformOrderingConfig,
  updateCollegeDeliverySlot,
  updateCollegeOrderStatus,
  updateCollegePickupPoint,
  updatePlatformOrderingConfig,
} from '../api/authApi'
import type {
  CampusFoodProviderMode,
  CampusOrderStatus,
  CampusSlotType,
  CollegeOrderingOverviewResponse,
  DeliverySlotView,
  PlatformOrderingConfigView,
} from '../types/auth'

const ORDER_STATUSES: CampusOrderStatus[] = [
  'PLACED',
  'CONFIRMED',
  'OUT_FOR_DELIVERY',
  'AT_PICKUP_POINT',
  'DELIVERED',
  'CANCELLED',
]

export function CollegeAdminOrderingPanel({
  accessToken,
  collegeId,
}: {
  accessToken: string
  collegeId: string
}) {
  const [overview, setOverview] = useState<CollegeOrderingOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const [newPickupName, setNewPickupName] = useState('')
  const [newPickupLandmark, setNewPickupLandmark] = useState('')
  const [newPickupDefault, setNewPickupDefault] = useState(false)

  // Editable slot modal / inline editor
  const [editingSlot, setEditingSlot] = useState<DeliverySlotView | null>(null)
  const [slotStart, setSlotStart] = useState('12:30')
  const [slotEnd, setSlotEnd] = useState('14:00')
  const [slotBaseFee, setSlotBaseFee] = useState('15')
  const [slotVerifiedFee, setSlotVerifiedFee] = useState('5')
  const [slotDiscountPct, setSlotDiscountPct] = useState('10')
  const [slotThreshold, setSlotThreshold] = useState('')
  const [slotCutoff, setSlotCutoff] = useState('30')
  const [slotOperatingDays, setSlotOperatingDays] = useState('MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY,SATURDAY,SUNDAY')
  const [slotStartDate, setSlotStartDate] = useState('')
  const [slotEndDate, setSlotEndDate] = useState('')
  const [slotDefaultPickupId, setSlotDefaultPickupId] = useState('')
  const [slotPaused, setSlotPaused] = useState(false)

  // New slot form
  const [showNewSlot, setShowNewSlot] = useState(false)
  const [newSlotCode, setNewSlotCode] = useState('')
  const [newSlotName, setNewSlotName] = useState('')
  const [newSlotType, setNewSlotType] = useState<CampusSlotType>('SCHEDULED_SLOT')
  const [newSlotStart, setNewSlotStart] = useState('16:00')
  const [newSlotEnd, setNewSlotEnd] = useState('17:30')

  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadOverview = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current
    const run = (async () => {
      setLoading(true)
      try {
        const res = await fetchCollegeOrderingOverview(accessToken, collegeId)
        setOverview(res)
      } catch (err) {
        setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load campus ordering overview.')
      } finally {
        setLoading(false)
        inFlightRef.current = null
      }
    })()
    inFlightRef.current = run
    return run
  }, [accessToken, collegeId])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  const handleAddPickupPoint = async (e: FormEvent) => {
    e.preventDefault()
    if (!newPickupName.trim()) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await createCollegePickupPoint(accessToken, collegeId, {
        name: newPickupName.trim(),
        landmarkDetails: newPickupLandmark.trim() || undefined,
        defaultPoint: newPickupDefault,
        active: true,
      })
      setNewPickupName('')
      setNewPickupLandmark('')
      setNewPickupDefault(false)
      setStatusMsg('Campus pickup point added.')
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to create pickup point.')
    } finally {
      setBusy(false)
    }
  }

  const handleTogglePickupActive = async (ptId: string, name: string, landmark: string | null, isDefault: boolean, active: boolean) => {
    setBusy(true)
    setErrorMsg(null)
    try {
      await updateCollegePickupPoint(accessToken, collegeId, ptId, {
        name,
        landmarkDetails: landmark ?? undefined,
        defaultPoint: isDefault,
        active,
      })
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to update pickup point.')
    } finally {
      setBusy(false)
    }
  }

  const startEditSlot = (slot: DeliverySlotView) => {
    setEditingSlot(slot)
    setSlotStart(slot.startTime.slice(0, 5))
    setSlotEnd(slot.endTime.slice(0, 5))
    setSlotBaseFee(String(slot.baseDeliveryFeeInr))
    setSlotVerifiedFee(String(slot.verifiedStudentDeliveryFeeInr))
    setSlotDiscountPct(String(slot.verifiedStudentDiscountPct))
    setSlotThreshold(slot.offSlotThresholdInr !== null ? String(slot.offSlotThresholdInr) : '')
    setSlotCutoff(String(slot.cutoffMinutesBefore ?? 30))
    setSlotOperatingDays(slot.operatingDays || 'MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY,SATURDAY,SUNDAY')
    setSlotStartDate(slot.effectiveStartDate ?? '')
    setSlotEndDate(slot.effectiveEndDate ?? '')
    setSlotDefaultPickupId(slot.defaultPickupPointId ?? '')
    setSlotPaused(Boolean(slot.paused))
  }

  const handleSaveSlot = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingSlot) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await updateCollegeDeliverySlot(accessToken, collegeId, editingSlot.id, {
        slotCode: editingSlot.slotCode,
        slotName: editingSlot.slotName,
        slotType: editingSlot.slotType,
        startTime: slotStart.length === 5 ? `${slotStart}:00` : slotStart,
        endTime: slotEnd.length === 5 ? `${slotEnd}:00` : slotEnd,
        cutoffMinutesBefore: Number(slotCutoff),
        baseDeliveryFeeInr: Number(slotBaseFee),
        verifiedStudentDeliveryFeeInr: Number(slotVerifiedFee),
        verifiedStudentDiscountPct: Number(slotDiscountPct),
        offSlotThresholdInr:
          editingSlot.slotType === 'FLEXIBLE_OFF_SLOT' && slotThreshold.trim() !== ''
            ? Number(slotThreshold)
            : null,
        operatingDays: slotOperatingDays.trim(),
        effectiveStartDate: slotStartDate || undefined,
        effectiveEndDate: slotEndDate || null,
        defaultPickupPointId: slotDefaultPickupId || null,
        paused: slotPaused,
        active: editingSlot.active,
      })
      setEditingSlot(null)
      setStatusMsg('Delivery schedule updated and audited.')
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to update delivery slot.')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateSlot = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await createCollegeDeliverySlot(accessToken, collegeId, {
        slotCode: newSlotCode.trim().toUpperCase(),
        slotName: newSlotName.trim(),
        slotType: newSlotType,
        startTime: `${newSlotStart}:00`,
        endTime: `${newSlotEnd}:00`,
        cutoffMinutesBefore: 30,
        baseDeliveryFeeInr: newSlotType === 'SCHEDULED_SLOT' ? 15 : 39,
        verifiedStudentDeliveryFeeInr: newSlotType === 'SCHEDULED_SLOT' ? 5 : 39,
        verifiedStudentDiscountPct: newSlotType === 'SCHEDULED_SLOT' ? 10 : 0,
        offSlotThresholdInr: newSlotType === 'FLEXIBLE_OFF_SLOT' ? 2000 : null,
        active: true,
      })
      setShowNewSlot(false)
      setNewSlotCode('')
      setNewSlotName('')
      setStatusMsg('New college delivery slot created.')
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to create delivery slot.')
    } finally {
      setBusy(false)
    }
  }

  const handleOrderStatusChange = async (orderId: string, status: CampusOrderStatus) => {
    setBusy(true)
    setErrorMsg(null)
    try {
      await updateCollegeOrderStatus(accessToken, collegeId, orderId, status)
      setStatusMsg(`Order status updated to ${status}.`)
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to update order status.')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !overview) {
    return (
      <article className="dashboard-card">
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading campus delivery schedules &amp; pickup points...
        </div>
      </article>
    )
  }

  if (!overview) return null

  return (
    <article className="dashboard-card">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <Clock size={19} />
            <h2>Campus Delivery Schedules, Pickup Points &amp; Demand</h2>
          </div>
          <p className="dashboard-meta">
            Registration: <b>{overview.onboardingStatus}</b> · Swiggy Serviceability:{' '}
            <b>{overview.serviceabilityStatus}</b> (Kept independent)
          </p>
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

      {/* Demand Planning & Scheduled Slots */}
      <div className="dashboard-stack" style={{ marginTop: 14 }}>
        <div className="card-header-split">
          <h3>Configured Delivery Slots &amp; Today&apos;s Demand</h3>
          <button
            type="button"
            className="secondary-dark-action small"
            onClick={() => setShowNewSlot((prev) => !prev)}
          >
            <PlusCircle size={14} /> {showNewSlot ? 'Close' : 'Add Delivery Slot'}
          </button>
        </div>

        {showNewSlot && (
          <form className="ordering-address-form" onSubmit={(e) => void handleCreateSlot(e)}>
            <div className="ordering-form-grid">
              <label className="auth-field">
                <span>Slot Code</span>
                <input
                  required
                  value={newSlotCode}
                  onChange={(e) => setNewSlotCode(e.target.value)}
                  placeholder="SNACK_SLOT"
                />
              </label>
              <label className="auth-field">
                <span>Slot Name</span>
                <input
                  required
                  value={newSlotName}
                  onChange={(e) => setNewSlotName(e.target.value)}
                  placeholder="Afternoon Campus Slot"
                />
              </label>
              <label className="auth-field">
                <span>Slot Type</span>
                <select
                  value={newSlotType}
                  onChange={(e) => setNewSlotType(e.target.value as CampusSlotType)}
                >
                  <option value="SCHEDULED_SLOT">Scheduled Slot (No Minimums)</option>
                  <option value="FLEXIBLE_OFF_SLOT">Flexible Off-Slot (Separate Threshold)</option>
                </select>
              </label>
              <label className="auth-field">
                <span>Start Time</span>
                <input type="time" required value={newSlotStart} onChange={(e) => setNewSlotStart(e.target.value)} />
              </label>
              <label className="auth-field">
                <span>End Time</span>
                <input type="time" required value={newSlotEnd} onChange={(e) => setNewSlotEnd(e.target.value)} />
              </label>
            </div>
            <button type="submit" className="primary-action small" disabled={busy}>
              Save New Slot
            </button>
          </form>
        )}

        <div className="table-scroll">
          <table className="wolfy-table">
            <thead>
              <tr>
                <th>Slot</th>
                <th>Type &amp; Window</th>
                <th>Fees &amp; Verified Discount</th>
                <th>Today Interest / Orders</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {overview.slots.map((slot) => (
                <tr key={slot.id}>
                  <td>
                    <b>{slot.slotName}</b>
                    <div className="table-sub">{slot.slotCode}</div>
                  </td>
                  <td>
                    {slot.slotType} · {slot.startTime.slice(0, 5)}–{slot.endTime.slice(0, 5)}
                    {slot.slotType === 'SCHEDULED_SLOT' && (
                      <div className="table-sub">No min students / no min order</div>
                    )}
                    {slot.offSlotThresholdInr !== null && (
                      <div className="table-sub">Off-slot illustrative threshold: ₹{slot.offSlotThresholdInr}</div>
                    )}
                  </td>
                  <td>
                    Base ₹{slot.baseDeliveryFeeInr} · Verified ₹{slot.verifiedStudentDeliveryFeeInr} ·{' '}
                    {slot.verifiedStudentDiscountPct}% off
                  </td>
                  <td>
                    {slot.todayInterestCount} planning interest · {slot.todayOrderCount} order(s)
                  </td>
                  <td>
                    <button
                      type="button"
                      className="secondary-dark-action small"
                      onClick={() => startEditSlot(slot)}
                    >
                      Edit Timings
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {editingSlot && (
          <form className="ordering-address-form" onSubmit={(e) => void handleSaveSlot(e)}>
            <h4>Update Schedule: {editingSlot.slotName}</h4>
            <div className="ordering-form-grid">
              <label className="auth-field">
                <span>Start Time</span>
                <input type="time" value={slotStart} onChange={(e) => setSlotStart(e.target.value)} />
              </label>
              <label className="auth-field">
                <span>End Time</span>
                <input type="time" value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} />
              </label>
              <label className="auth-field">
                <span>Base Delivery Fee (₹)</span>
                <input type="number" step="0.01" value={slotBaseFee} onChange={(e) => setSlotBaseFee(e.target.value)} />
              </label>
              <label className="auth-field">
                <span>Verified Student Delivery Fee (₹)</span>
                <input
                  type="number"
                  step="0.01"
                  value={slotVerifiedFee}
                  onChange={(e) => setSlotVerifiedFee(e.target.value)}
                />
              </label>
              <label className="auth-field">
                <span>Verified Student Discount (%)</span>
                <input
                  type="number"
                  step="0.01"
                  value={slotDiscountPct}
                  onChange={(e) => setSlotDiscountPct(e.target.value)}
                />
              </label>
              {editingSlot.slotType === 'FLEXIBLE_OFF_SLOT' && (
                <label className="auth-field">
                  <span>Illustrative Off-Slot Threshold (₹)</span>
                  <input
                    type="number"
                    step="0.01"
                    value={slotThreshold}
                    onChange={(e) => setSlotThreshold(e.target.value)}
                  />
                </label>
              )}
              <label className="auth-field">
                <span>Cutoff Minutes Before Start</span>
                <input
                  type="number"
                  min={0}
                  max={360}
                  value={slotCutoff}
                  onChange={(e) => setSlotCutoff(e.target.value)}
                />
              </label>
              <label className="auth-field">
                <span>Operating Days (comma-separated)</span>
                <input
                  value={slotOperatingDays}
                  onChange={(e) => setSlotOperatingDays(e.target.value)}
                  placeholder="MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY"
                />
              </label>
              <label className="auth-field">
                <span>Effective Start Date</span>
                <input type="date" value={slotStartDate} onChange={(e) => setSlotStartDate(e.target.value)} />
              </label>
              <label className="auth-field">
                <span>Effective End Date (optional)</span>
                <input type="date" value={slotEndDate} onChange={(e) => setSlotEndDate(e.target.value)} />
              </label>
              <label className="auth-field">
                <span>Designated Pickup Point</span>
                <select value={slotDefaultPickupId} onChange={(e) => setSlotDefaultPickupId(e.target.value)}>
                  <option value="">College Default Pickup Point</option>
                  {overview.pickupPoints.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="consent-checkbox" style={{ alignSelf: 'end', paddingBottom: 10 }}>
                <input type="checkbox" checked={slotPaused} onChange={(e) => setSlotPaused(e.target.checked)} />
                <span>Pause recurring schedule</span>
              </label>
            </div>
            <div className="registration-success-actions">
              <button type="button" className="secondary-dark-action small" onClick={() => setEditingSlot(null)}>
                Cancel
              </button>
              <button type="submit" className="primary-action small" disabled={busy}>
                Save Changes
              </button>
            </div>
          </form>
        )}

        {/* Pickup Points */}
        <h3>Designated Campus Pickup Points</h3>
        <div className="table-scroll">
          <table className="wolfy-table">
            <thead>
              <tr>
                <th>Pickup Point</th>
                <th>Landmark</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {overview.pickupPoints.map((pt) => (
                <tr key={pt.id}>
                  <td>
                    <MapPin size={13} style={{ display: 'inline' }} /> <b>{pt.name}</b>{' '}
                    {pt.defaultPoint && <span className="status-pill ok">Default</span>}
                  </td>
                  <td>{pt.landmarkDetails ?? '—'}</td>
                  <td>{pt.active ? 'Active' : 'Inactive'}</td>
                  <td>
                    <button
                      type="button"
                      className="secondary-dark-action small"
                      disabled={busy}
                      onClick={() =>
                        void handleTogglePickupActive(pt.id, pt.name, pt.landmarkDetails, pt.defaultPoint, !pt.active)
                      }
                    >
                      {pt.active ? 'Disable' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <form className="ordering-address-form" onSubmit={(e) => void handleAddPickupPoint(e)}>
          <div className="ordering-form-grid">
            <label className="auth-field">
              <span>New Pickup Point Name</span>
              <input
                required
                value={newPickupName}
                onChange={(e) => setNewPickupName(e.target.value)}
                placeholder="Hostel Block B Porch"
              />
            </label>
            <label className="auth-field">
              <span>Landmark Details</span>
              <input
                value={newPickupLandmark}
                onChange={(e) => setNewPickupLandmark(e.target.value)}
                placeholder="Opposite main cafeteria steps"
              />
            </label>
            <label className="consent-checkbox" style={{ alignSelf: 'end', paddingBottom: 10 }}>
              <input
                type="checkbox"
                checked={newPickupDefault}
                onChange={(e) => setNewPickupDefault(e.target.checked)}
              />
              <span>Set as primary pickup point</span>
            </label>
          </div>
          <button type="submit" className="primary-action small" disabled={busy}>
            <MapPin size={14} /> Add Campus Pickup Point
          </button>
        </form>

        {/* College Campus Orders */}
        <h3>College Campus Orders ({overview.recentOrders.length})</h3>
        {overview.recentOrders.length === 0 ? (
          <p className="dashboard-meta">No campus orders have been placed for {overview.collegeName} yet.</p>
        ) : (
          <div className="table-scroll">
            <table className="wolfy-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Student</th>
                  <th>Slot &amp; Pickup</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {overview.recentOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td>
                      <code>{ord.orderNumber}</code>
                      {ord.mockOrder && <div className="table-sub">MOCK_ORDER</div>}
                    </td>
                    <td>{ord.studentName}</td>
                    <td>
                      {ord.slotName} · {ord.pickupPointName}
                    </td>
                    <td>₹{ord.totalPayableInr}</td>
                    <td>
                      <select
                        aria-label={`Order ${ord.orderNumber} status`}
                        value={ord.status}
                        disabled={busy}
                        onChange={(e) =>
                          void handleOrderStatusChange(ord.id, e.target.value as CampusOrderStatus)
                        }
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </article>
  )
}

export function PlatformAdminOrderingPanel({ accessToken }: { accessToken: string }) {
  const [config, setConfig] = useState<PlatformOrderingConfigView | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const [provider, setProvider] = useState<CampusFoodProviderMode>('MOCK_DEV')
  const [lunchStart, setLunchStart] = useState('12:30')
  const [lunchEnd, setLunchEnd] = useState('14:00')
  const [eveningStart, setEveningStart] = useState('18:00')
  const [eveningEnd, setEveningEnd] = useState('20:00')
  const [scheduledFee, setScheduledFee] = useState('15')
  const [verifiedFee, setVerifiedFee] = useState('5')
  const [discountPct, setDiscountPct] = useState('10')
  const [offSlotFee, setOffSlotFee] = useState('39')
  const [offSlotThreshold, setOffSlotThreshold] = useState('2000')

  const loadConfig = useCallback(async () => {
    setLoading(true)
    try {
      const cfg = await fetchPlatformOrderingConfig(accessToken)
      setConfig(cfg)
      setProvider(cfg.activeProvider)
      setLunchStart(cfg.defaultLunchStart.slice(0, 5))
      setLunchEnd(cfg.defaultLunchEnd.slice(0, 5))
      setEveningStart(cfg.defaultEveningStart.slice(0, 5))
      setEveningEnd(cfg.defaultEveningEnd.slice(0, 5))
      setScheduledFee(String(cfg.defaultScheduledDeliveryFeeInr))
      setVerifiedFee(String(cfg.defaultVerifiedStudentDeliveryFeeInr))
      setDiscountPct(String(cfg.defaultVerifiedStudentDiscountPct))
      setOffSlotFee(String(cfg.defaultOffSlotDeliveryFeeInr))
      setOffSlotThreshold(String(cfg.defaultOffSlotDemandThresholdInr))
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load platform ordering configuration.')
    } finally {
      setLoading(false)
    }
  }, [accessToken])

  useEffect(() => {
    void loadConfig()
  }, [loadConfig])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const updated = await updatePlatformOrderingConfig(accessToken, {
        activeProvider: provider,
        defaultLunchStart: `${lunchStart}:00`,
        defaultLunchEnd: `${lunchEnd}:00`,
        defaultEveningStart: `${eveningStart}:00`,
        defaultEveningEnd: `${eveningEnd}:00`,
        defaultScheduledDeliveryFeeInr: Number(scheduledFee),
        defaultVerifiedStudentDeliveryFeeInr: Number(verifiedFee),
        defaultVerifiedStudentDiscountPct: Number(discountPct),
        defaultOffSlotDeliveryFeeInr: Number(offSlotFee),
        defaultOffSlotDemandThresholdInr: Number(offSlotThreshold),
      })
      setConfig(updated)
      setStatusMsg('Platform ordering provider & default rules updated and audited.')
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Failed to update platform configuration.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="dashboard-card">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <Settings size={19} />
            <h2>Platform Food Provider &amp; Default Campus Schedule Settings</h2>
          </div>
          <p className="dashboard-meta">
            Controls active catalog adapter (MOCK_DEV vs optional SWIGGY_MCP), default Lunch/Evening windows, and
            illustrative off-slot threshold.
          </p>
        </div>
        {config && (
          <span className="status-pill info">
            <Sliders size={13} style={{ marginRight: 4 }} /> Provider: {config.activeProvider}
          </span>
        )}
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

      {loading ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading platform configuration...
        </div>
      ) : (
        <form className="ordering-address-form" onSubmit={(e) => void handleSave(e)}>
          <div className="ordering-form-grid">
            <label className="auth-field">
              <span>Active Campus Provider Adapter</span>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as CampusFoodProviderMode)}
              >
                <option value="MOCK_DEV">MOCK_DEV (Development Sample Catalog)</option>
                <option value="SWIGGY_MCP">SWIGGY_MCP (Requires Live Swiggy Serviceability &amp; Approval)</option>
              </select>
            </label>
            <label className="auth-field">
              <span>Default Lunch Start</span>
              <input type="time" value={lunchStart} onChange={(e) => setLunchStart(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Default Lunch End</span>
              <input type="time" value={lunchEnd} onChange={(e) => setLunchEnd(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Default Evening Start</span>
              <input type="time" value={eveningStart} onChange={(e) => setEveningStart(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Default Evening End</span>
              <input type="time" value={eveningEnd} onChange={(e) => setEveningEnd(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Default Scheduled Delivery Fee (₹)</span>
              <input type="number" step="0.01" value={scheduledFee} onChange={(e) => setScheduledFee(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Default Verified Student Fee (₹)</span>
              <input type="number" step="0.01" value={verifiedFee} onChange={(e) => setVerifiedFee(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Default Verified Student Discount (%)</span>
              <input type="number" step="0.01" value={discountPct} onChange={(e) => setDiscountPct(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Default Off-Slot Delivery Fee (₹)</span>
              <input type="number" step="0.01" value={offSlotFee} onChange={(e) => setOffSlotFee(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Illustrative Off-Slot Demand Threshold (₹)</span>
              <input
                type="number"
                step="0.01"
                value={offSlotThreshold}
                onChange={(e) => setOffSlotThreshold(e.target.value)}
              />
            </label>
          </div>
          <button type="submit" className="primary-action small" disabled={saving}>
            {saving ? <Loader2 size={14} className="spin" /> : <CheckCircle2 size={14} />}
            Save Platform Ordering Configuration
          </button>
        </form>
      )}
    </article>
  )
}
