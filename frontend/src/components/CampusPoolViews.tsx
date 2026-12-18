import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react'
import {
  ApiRequestError,
  fetchCollegePoolAnalytics,
  fetchPlatformPoolAnalytics,
  fetchStudentCampusPool,
  submitCampusSlotInterest,
  withdrawCampusSlotInterest,
} from '../api/authApi'
import type {
  CollegePoolAnalyticsResponse,
  PlatformPoolAnalyticsResponse,
  ScheduledSlotPoolView,
  StudentCampusPoolResponse,
} from '../types/auth'

const CATEGORIES = ['Biryani', 'South Indian', 'Burgers', 'Chinese', 'Snacks', 'Beverages', 'Healthy']

function formatTime12(time24: string): string {
  const parts = time24.split(':')
  const hour = Number(parts[0] ?? 0)
  const minute = parts[1] ?? '00'
  const period = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  return `${hour12}:${minute} ${period}`
}

/** Pool capacity per scheduled slot. The backend does not send a capacity value yet, so 20 is a display constant. */
export const POOL_CAPACITY = 20

function CapacityMeter({ confirmed, label }: { confirmed: number; label: string }) {
  const used = Math.max(0, confirmed)
  const remaining = Math.max(0, POOL_CAPACITY - used)
  const pct = Math.min(100, Math.round((used / POOL_CAPACITY) * 100))
  const state = used === 0 ? 'empty' : used >= POOL_CAPACITY ? 'full' : used >= 15 ? 'nearly' : 'filling'
  const stateText = { empty: 'No orders yet', filling: 'Filling', nearly: 'Nearly full', full: 'Pool full' }[state]
  return (
    <div className={`wolfy-capacity wolfy-capacity-${state}`}>
      <div className="wolfy-capacity-head">
        <strong>{used} / {POOL_CAPACITY} confirmed orders</strong>
        <span className="wolfy-capacity-badge">{stateText}</span>
      </div>
      <div
        className="wolfy-progress-track wolfy-capacity-track"
        role="progressbar"
        aria-label={`${label} capacity`}
        aria-valuemin={0}
        aria-valuemax={POOL_CAPACITY}
        aria-valuenow={Math.min(used, POOL_CAPACITY)}
      >
        <div className="wolfy-progress-fill" style={{ width: `${pct}%` }} />
      </div>
      <small>{pct}% capacity filled · {remaining} {remaining === 1 ? 'space' : 'spaces'} remaining · planning interest is not counted</small>
    </div>
  )
}

function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—'
  return `₹${amount.toFixed(amount % 1 === 0 ? 0 : 2)}`
}

export function StudentCampusPoolPanel({
  accessToken,
  onSelectSlotForOrdering,
}: {
  accessToken: string
  onSelectSlotForOrdering: (
    slotId: string,
    mode: 'SCHEDULED_SLOT' | 'FLEXIBLE_OFF_SLOT',
    deliveryDate: string,
    pickupPointId?: string | null,
  ) => void
}) {
  const [pool, setPool] = useState<StudentCampusPoolResponse | null>(null)
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [slotFilter, setSlotFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const [editingInterestSlot, setEditingInterestSlot] = useState<ScheduledSlotPoolView | null>(null)
  const [interestCat, setInterestCat] = useState('Biryani')
  const [interestNote, setInterestNote] = useState('')

  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadPool = useCallback(
    async (dateOverride?: string, slotOverride?: string) => {
      if (inFlightRef.current) return inFlightRef.current
      const run = (async () => {
        setLoading(true)
        setErrorMsg(null)
        try {
          const data = await fetchStudentCampusPool(
            accessToken,
            dateOverride ?? selectedDate,
            (slotOverride !== undefined ? slotOverride : slotFilter) || undefined,
          )
          setPool(data)
        } catch (err) {
          setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load Wolfy Campus Pool.')
        } finally {
          setLoading(false)
          inFlightRef.current = null
        }
      })()
      inFlightRef.current = run
      return run
    },
    [accessToken, selectedDate, slotFilter],
  )

  useEffect(() => {
    void loadPool()
  }, [loadPool])

  const handleSaveInterest = async (e: FormEvent) => {
    e.preventDefault()
    if (!editingInterestSlot) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await submitCampusSlotInterest(accessToken, {
        slotId: editingInterestSlot.slotId,
        targetDate: selectedDate,
        preferredCategory: interestCat,
        note: interestNote.trim() || undefined,
      })
      setEditingInterestSlot(null)
      setInterestNote('')
      setStatusMsg('Planning interest saved. Scheduled slots continue to run regardless of minimum participation.')
      await loadPool()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to save planning interest.')
    } finally {
      setBusy(false)
    }
  }

  const handleWithdrawInterest = async (interestId: string) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      await withdrawCampusSlotInterest(accessToken, interestId)
      setStatusMsg('Planning interest withdrawn.')
      await loadPool()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to withdraw planning interest.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="dashboard-stack">
      <div className="wolfy-slot-selector-box">
        <div className="card-header-split">
          <div>
            <div className="card-heading">
              <Users size={18} />
              <h3>Live Wolfy Campus Pool — {pool?.collegeName ?? 'Your Campus'}</h3>
            </div>
            <p className="dashboard-meta">
              Aggregated, privacy-safe view of confirmed campus orders and planning interest separately. No student names
              or individual peer orders are ever shown.
            </p>
          </div>
          <button type="button" className="secondary-dark-action small" disabled={loading} onClick={() => void loadPool()}>
            <RefreshCw size={14} /> Refresh Pool
          </button>
        </div>

        <div className="wolfy-campus-controls-grid">
          <label className="auth-field">
            <span>Pool Date</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSelectedDate(e.target.value)
                void loadPool(e.target.value, slotFilter)
              }}
            />
          </label>
          <label className="auth-field">
            <span>Filter Campus Slot</span>
            <select
              value={slotFilter}
              onChange={(e) => {
                setSlotFilter(e.target.value)
                void loadPool(selectedDate, e.target.value)
              }}
            >
              <option value="">All Scheduled Slots + Flexible Off-Slot</option>
              {pool?.scheduledSlots.map((s) => (
                <option key={s.slotId} value={s.slotId}>
                  {s.slotName} ({formatTime12(s.startTime)}–{formatTime12(s.endTime)})
                </option>
              ))}
            </select>
          </label>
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

      {loading && !pool ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading Campus Pool aggregations...
        </div>
      ) : (
        pool && (
          <>
            {/* SECTION A: REGULAR SCHEDULED CAMPUS POOL */}
            <div className="dashboard-stack">
              <div className="rule-note">
                <CalendarDays size={16} />{' '}
                <b>Regular Scheduled Campus Pool:</b> Confirmed orders and planning interests are counted separately.
                Scheduled Lunch and Evening slots <b>never require minimum student count or ₹2,000 minimum order value</b>.
              </div>

              <h4 className="wolfy-pool-title">WOLFY CAMPUS ORDER POOL</h4>
              <p className="dashboard-meta">
                {pool.collegeName}
                {pool.scheduledSlots[0] ? ` · ${pool.scheduledSlots[0].deliveryDate}` : ''}
              </p>
              {pool.scheduledSlots.length === 0 && (
                <p className="dashboard-meta">No delivery slots are scheduled for this date.</p>
              )}
              <div className="wolfy-pool-grid">
                {pool.scheduledSlots.map((slot) => (
                  <div key={slot.slotId} className="wolfy-pool-card">
                    <div className="card-header-split">
                      <div>
                        <strong>{slot.slotName}</strong>
                        <div className="table-sub">
                          {slot.deliveryDate} · {formatTime12(slot.startTime)} – {formatTime12(slot.endTime)}
                        </div>
                      </div>
                      <span className={slot.openForOrdering ? 'status-pill ok' : 'status-pill warn'}>
                        {slot.openForOrdering ? 'Open for Orders' : slot.occurrenceStatus}
                      </span>
                    </div>

                    <div className="wolfy-pool-pickup-line">
                      <MapPin size={14} />
                      <span>
                        Pickup Point: <b>{slot.pickupPointName ?? 'Campus Gate'}</b>
                        {slot.pickupPointLandmark ? ` (${slot.pickupPointLandmark})` : ''}
                      </span>
                    </div>

                    <CapacityMeter confirmed={slot.confirmedOrdersCount} label={slot.slotName} />

                    {/* Strictly separate counters */}
                    <div className="wolfy-pool-metrics-row">
                      <div className="wolfy-pool-stat">
                        <span>Confirmed Orders</span>
                        <strong>{slot.confirmedOrdersCount}</strong>
                      </div>
                      <div className="wolfy-pool-stat">
                        <span>Planning Interest</span>
                        <strong>{slot.planningInterestCount}</strong>
                      </div>
                      <div className="wolfy-pool-stat">
                        <span>Pool Food Value</span>
                        <strong>{formatInr(slot.aggregateOrderValueInr)}</strong>
                      </div>
                    </div>

                    {slot.categoryDemand.length > 0 && (
                      <div className="tool-chip-list">
                        {slot.categoryDemand.map((cat) => (
                          <span key={cat.category} className="tool-chip">
                            {cat.category}: {cat.confirmedOrderItemCount} ordered · {cat.planningInterestCount} interested
                          </span>
                        ))}
                      </div>
                    )}

                    {slot.batchProgress.length > 0 && (
                      <div className="table-sub">
                        Operational batch progress:{' '}
                        {slot.batchProgress.map((b) => `${b.batchReference} (${b.status})`).join(' · ')}
                      </div>
                    )}

                    <p className="table-sub">{slot.scheduledRuleSummary}</p>

                    <div className="registration-success-actions">
                      {slot.openForOrdering && (
                        <button
                          type="button"
                          className="primary-action small"
                          onClick={() =>
                            onSelectSlotForOrdering(slot.slotId, 'SCHEDULED_SLOT', slot.deliveryDate, slot.pickupPointId)
                          }
                        >
                          <ShoppingBag size={14} />{' '}
                          {slot.studentHasConfirmedOrder ? 'Place Another Order' : 'Place Scheduled Order'}
                        </button>
                      )}

                      <button
                        type="button"
                        className="secondary-dark-action small"
                        disabled={busy}
                        onClick={() => {
                          setEditingInterestSlot(slot)
                          setInterestCat(slot.studentInterestCategory ?? 'Biryani')
                          setInterestNote(slot.studentInterestNote ?? '')
                        }}
                      >
                        <Sparkles size={14} />{' '}
                        {slot.studentInterestId ? 'Update My Interest' : 'Express Planning Interest'}
                      </button>

                      {slot.studentInterestId && (
                        <button
                          type="button"
                          className="danger-action"
                          disabled={busy}
                          onClick={() => void handleWithdrawInterest(slot.studentInterestId!)}
                        >
                          <Trash2 size={13} /> Withdraw
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {editingInterestSlot && (
              <form className="ordering-address-form" onSubmit={(e) => void handleSaveInterest(e)}>
                <h4>
                  {editingInterestSlot.studentInterestId ? 'Update' : 'Submit'} Planning Interest for{' '}
                  {editingInterestSlot.slotName} ({selectedDate})
                </h4>
                <div className="ordering-form-grid">
                  <label className="auth-field">
                    <span>Preferred Cuisine / Category</span>
                    <select value={interestCat} onChange={(e) => setInterestCat(e.target.value)}>
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="auth-field">
                    <span>Planning Note (optional)</span>
                    <input
                      value={interestNote}
                      onChange={(e) => setInterestNote(e.target.value)}
                      placeholder="Helps campus kitchen planning (does not place an order)..."
                    />
                  </label>
                </div>
                <div className="registration-success-actions">
                  <button
                    type="button"
                    className="secondary-dark-action small"
                    onClick={() => setEditingInterestSlot(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="primary-action small" disabled={busy}>
                    Save Planning Interest
                  </button>
                </div>
              </form>
            )}

            {/* SECTION B: SEPARATE FLEXIBLE OFF-SLOT DEMAND POOL */}
            {pool.flexibleOffSlotPool && (
              <div className="wolfy-offslot-pool-card">
                <div className="card-header-split">
                  <div>
                    <span className="status-pill neutral">Separate Off-Slot Workflow</span>
                    <h3 style={{ margin: '6px 0 2px' }}>{pool.flexibleOffSlotPool.slotName}</h3>
                    <p className="dashboard-meta">
                      {pool.flexibleOffSlotPool.deliveryDate} ·{' '}
                      {formatTime12(pool.flexibleOffSlotPool.startTime)} –{' '}
                      {formatTime12(pool.flexibleOffSlotPool.endTime)} · Pickup:{' '}
                      {pool.flexibleOffSlotPool.pickupPointName ?? 'Campus Gate'}
                    </p>
                  </div>
                  <span className="status-pill info">Individual eligibility</span>
                </div>

                <p className="dashboard-meta">Flexible Off-Slot delivery is available for individual orders above ₹2,000. Regular scheduled campus delivery has no minimum order value.</p>

                <div className="wolfy-provider-notice">
                  <Info size={16} />
                  <div>
                    <strong>
                      Optional Extra Delivery Fee: {formatInr(pool.flexibleOffSlotPool.optionalAdditionalDeliveryChargeInr)}
                    </strong>
                    <span>{pool.flexibleOffSlotPool.disclaimer}</span>
                  </div>
                </div>

                {pool.flexibleOffSlotPool.openForOrdering && (
                  <div className="registration-success-actions">
                    <button
                      type="button"
                      className="secondary-dark-action small"
                      onClick={() =>
                        onSelectSlotForOrdering(
                          pool.flexibleOffSlotPool!.slotId,
                          'FLEXIBLE_OFF_SLOT',
                          pool.flexibleOffSlotPool!.deliveryDate,
                          null,
                        )
                      }
                    >
                      <Clock size={14} /> Place Flexible Off-Slot Order
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )
      )}
    </div>
  )
}

export function CollegePoolAnalyticsPanel({
  accessToken,
  collegeId,
}: {
  accessToken: string
  collegeId: string
}) {
  const [analytics, setAnalytics] = useState<CollegePoolAnalyticsResponse | null>(null)
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadAnalytics = useCallback(
    async (dateOverride?: string) => {
      if (inFlightRef.current) return inFlightRef.current
      const run = (async () => {
        setLoading(true)
        setErrorMsg(null)
        try {
          const data = await fetchCollegePoolAnalytics(accessToken, collegeId, dateOverride ?? selectedDate)
          setAnalytics(data)
        } catch (err) {
          setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load Campus Pool analytics.')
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
    void loadAnalytics()
  }, [loadAnalytics])

  return (
    <article className="dashboard-card wolfy-ops-panel">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <BarChart3 size={20} />
            <h2>Campus Pool &amp; Demand Analytics</h2>
          </div>
          <p className="dashboard-meta">
            Daily &amp; 7-day college metrics separating confirmed campus orders from student planning interest.
          </p>
        </div>

        <div className="registration-success-actions">
          <input
            aria-label="Analytics date"
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value)
              void loadAnalytics(e.target.value)
            }}
          />
          <button
            type="button"
            className="secondary-dark-action small"
            disabled={loading}
            onClick={() => void loadAnalytics()}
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

      {loading && !analytics ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading Campus Pool analytics...
        </div>
      ) : (
        analytics && (
          <div className="dashboard-stack">
            <div className="wolfy-ops-kpi-grid">
              <div className="wolfy-ops-kpi accent">
                <span>Today Orders / Value</span>
                <strong>
                  {analytics.todayConfirmedOrdersCount} ({formatInr(analytics.todayConfirmedOrderValueInr)})
                </strong>
              </div>
              <div className="wolfy-ops-kpi">
                <span>Today Planning Interest</span>
                <strong>{analytics.todayPlanningInterestsCount}</strong>
              </div>
              <div className="wolfy-ops-kpi ok">
                <span>7-Day Orders / Value</span>
                <strong>
                  {analytics.weeklyConfirmedOrdersCount} ({formatInr(analytics.weeklyConfirmedOrderValueInr)})
                </strong>
              </div>
              <div className="wolfy-ops-kpi">
                <span>Batches (Active / Completed)</span>
                <strong>
                  {analytics.activeDeliveryBatchesCount} / {analytics.completedDeliveriesCount}
                </strong>
              </div>
            </div>

            <h3>Confirmed Orders vs. Planning Interest by Slot ({analytics.selectedDate})</h3>
            <div className="table-scroll">
              <table className="wolfy-table">
                <thead>
                  <tr>
                    <th>Slot</th>
                    <th>Type</th>
                    <th>Confirmed Orders</th>
                    <th>Planning Interest</th>
                    <th>Order Value</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.demandBySlot.map((row) => (
                    <tr key={row.slotId}>
                      <td>
                        <b>{row.slotName}</b>
                        <div className="table-sub">
                          {row.startTime.slice(0, 5)}–{row.endTime.slice(0, 5)}
                        </div>
                      </td>
                      <td>{row.slotType}</td>
                      <td>{row.confirmedOrdersCount}</td>
                      <td>{row.planningInterestCount}</td>
                      <td>{formatInr(row.aggregateOrderValueInr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {analytics.todayOffSlotPool && (
              <div className="wolfy-offslot-progress">
                <strong>
                  Flexible Off-Slot Demand ({analytics.selectedDate}):{' '}
                  {formatInr(analytics.todayOffSlotPool.combinedOffSlotDemandInr)} /{' '}
                  {formatInr(analytics.todayOffSlotPool.illustrativeThresholdInr)} (
                  {analytics.todayOffSlotPool.participatingStudentsCount} student(s))
                </strong>
                <span>Scheduled Lunch/Evening slots remain completely independent of off-slot demand.</span>
              </div>
            )}

            {analytics.categoryPreferences.length > 0 && (
              <div className="tool-chip-list">
                {analytics.categoryPreferences.map((cat) => (
                  <span key={cat.category} className="tool-chip">
                    {cat.category}: {cat.confirmedOrderItemCount} items ordered · {cat.planningInterestCount} planning interest
                  </span>
                ))}
              </div>
            )}

            <h3>7-Day Historical Demand Trend</h3>
            <div className="table-scroll">
              <table className="wolfy-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Confirmed Orders</th>
                    <th>Planning Interests</th>
                    <th>Scheduled Value</th>
                    <th>Off-Slot Value</th>
                    <th>Total Order Value</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.historicalTrend.map((day) => (
                    <tr key={day.date}>
                      <td>{day.date}</td>
                      <td>{day.confirmedOrdersCount}</td>
                      <td>{day.planningInterestsCount}</td>
                      <td>{formatInr(day.scheduledOrderValueInr)}</td>
                      <td>{formatInr(day.offSlotOrderValueInr)}</td>
                      <td><b>{formatInr(day.confirmedOrderValueInr)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </article>
  )
}

export function PlatformPoolAnalyticsPanel({ accessToken }: { accessToken: string }) {
  const [data, setData] = useState<PlatformPoolAnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadPlatformAnalytics = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current
    const run = (async () => {
      setLoading(true)
      setErrorMsg(null)
      try {
        const res = await fetchPlatformPoolAnalytics(accessToken)
        setData(res)
      } catch (err) {
        setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load platform pool analytics.')
      } finally {
        setLoading(false)
        inFlightRef.current = null
      }
    })()
    inFlightRef.current = run
    return run
  }, [accessToken])

  useEffect(() => {
    void loadPlatformAnalytics()
  }, [loadPlatformAnalytics])

  return (
    <article className="dashboard-card wolfy-ops-panel">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <TrendingUp size={20} />
            <h2>Platform-Wide Campus Pool &amp; Demand Analytics (7-Day Window)</h2>
          </div>
          <p className="dashboard-meta">
            Aggregated view across participating colleges. Scheduled delivery volume and flexible off-slot demand remain
            separately tracked.
          </p>
        </div>
        <button
          type="button"
          className="secondary-dark-action small"
          disabled={loading}
          onClick={() => void loadPlatformAnalytics()}
        >
          <RefreshCw size={14} /> Refresh Analytics
        </button>
      </div>

      {errorMsg && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading platform analytics...
        </div>
      ) : (
        data && (
          <div className="dashboard-stack">
            <div className="wolfy-ops-kpi-grid">
              <div className="wolfy-ops-kpi">
                <span>Colleges (Verified / Total)</span>
                <strong>
                  {data.verifiedCollegesCount} / {data.totalCollegesCount}
                </strong>
              </div>
              <div className="wolfy-ops-kpi">
                <span>Active Campus Slots</span>
                <strong>{data.activeCampusDeliverySlotsCount}</strong>
              </div>
              <div className="wolfy-ops-kpi ok">
                <span>7-Day Confirmed Orders</span>
                <strong>
                  {data.totalConfirmedOrdersLast7Days} ({formatInr(data.totalOrderValueLast7DaysInr)})
                </strong>
              </div>
              <div className="wolfy-ops-kpi">
                <span>7-Day Planning Interests</span>
                <strong>{data.totalPlanningInterestsLast7Days}</strong>
              </div>
              <div className="wolfy-ops-kpi accent">
                <span>7-Day Flexible Off-Slot Demand</span>
                <strong>{formatInr(data.totalFlexibleOffSlotDemandLast7DaysInr)}</strong>
              </div>
            </div>

            {data.topCategoriesLast7Days.length > 0 && (
              <div className="tool-chip-list">
                {data.topCategoriesLast7Days.map((cat) => (
                  <span key={cat.category} className="tool-chip">
                    {cat.category}: {cat.confirmedOrderItemCount} ordered · {cat.planningInterestCount} interested
                  </span>
                ))}
              </div>
            )}

            <h3>Campus Delivery Activity by College (Last 7 Days)</h3>
            <div className="table-scroll">
              <table className="wolfy-table">
                <thead>
                  <tr>
                    <th>College</th>
                    <th>Registration / Serviceability</th>
                    <th>Active Slots</th>
                    <th>Confirmed Orders</th>
                    <th>Planning Interests</th>
                    <th>Order Value</th>
                    <th>Completed Batches</th>
                  </tr>
                </thead>
                <tbody>
                  {data.collegeActivity.map((row) => (
                    <tr key={row.collegeId}>
                      <td>
                        <b>{row.collegeName}</b>
                        <div className="table-sub">{row.campusCode}</div>
                      </td>
                      <td>
                        {row.onboardingStatus} · {row.serviceabilityStatus}
                      </td>
                      <td>{row.activeSlotCount}</td>
                      <td>{row.confirmedOrdersLast7Days}</td>
                      <td>{row.planningInterestsLast7Days}</td>
                      <td>
                        {formatInr(row.orderValueLast7DaysInr)}
                        {row.offSlotDemandLast7DaysInr > 0 && (
                          <div className="table-sub">Off-slot: {formatInr(row.offSlotDemandLast7DaysInr)}</div>
                        )}
                      </td>
                      <td>{row.completedDeliveriesTotal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </article>
  )
}
