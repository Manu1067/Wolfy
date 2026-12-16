import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Award,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  MapPin,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react'
import { StudentCampusPoolPanel } from './CampusPoolViews'
import { StudentBenefitsWalletPanel } from './CampusBenefitsViews'
import { StudentFlexibleOffSlotPanel } from './FlexibleOffSlotViews'
import {
  ApiRequestError,
  cancelMyCampusOrder,
  fetchCampusOrderDeliveryStatus,
  fetchCampusOrderingContext,
  fetchCampusVendorMenu,
  fetchCampusVendors,
  fetchMyCampusOrders,
  fetchMyCampusSlotInterests,
  fetchUpcomingCampusSlots,
  placeCampusOrder,
  quoteCampusCart,
  submitCampusSlotInterest,
} from '../api/authApi'
import type {
  CampusCartQuoteResponse,
  CampusFoodItemSpec,
  CampusFoodVendorView,
  CampusOrderView,
  CampusVendorMenuView,
  DeliverySlotView,
  SlotInterestView,
  SlotOccurrenceView,
  StudentOrderDeliveryStatusResponse,
  StudentOrderingContextResponse,
} from '../types/auth'

type StudentTab = 'pool' | 'browse' | 'flexible' | 'benefits' | 'interest' | 'orders'

const CATEGORIES = ['All', 'Biryani', 'South Indian', 'Burgers', 'Chinese', 'Snacks', 'Beverages', 'Healthy']

function formatTime12(time24: string): string {
  const parts = time24.split(':')
  const hour = Number(parts[0] ?? 0)
  const minute = parts[1] ?? '00'
  const period = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  return `${hour12}:${minute} ${period}`
}

function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—'
  return `₹${amount.toFixed(amount % 1 === 0 ? 0 : 2)}`
}

export function CampusOrderingWorkspace({ accessToken }: { accessToken: string }) {
  const [tab, setTab] = useState<StudentTab>('browse')
  const [context, setContext] = useState<StudentOrderingContextResponse | null>(null)
  const [vendors, setVendors] = useState<CampusFoodVendorView[]>([])
  const [activeVendorMenu, setActiveVendorMenu] = useState<CampusVendorMenuView | null>(null)
  const [orders, setOrders] = useState<CampusOrderView[]>([])
  const [interests, setInterests] = useState<SlotInterestView[]>([])
  const [upcomingOccurrences, setUpcomingOccurrences] = useState<SlotOccurrenceView[]>([])
  const [selectedOrderStatus, setSelectedOrderStatus] = useState<StudentOrderDeliveryStatusResponse | null>(null)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  // Filters & Delivery Selection
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [selectedModeTab, setSelectedModeTab] = useState<'SCHEDULED_SLOT' | 'FLEXIBLE_OFF_SLOT'>('SCHEDULED_SLOT')
  const [selectedSlotId, setSelectedSlotId] = useState('')
  const [selectedPickupId, setSelectedPickupId] = useState('')
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10))

  // Local item quantities per vendor before server-side quote
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>({})
  const [couponCode, setCouponCode] = useState('')
  const [orderNote, setOrderNote] = useState('')
  const [quote, setQuote] = useState<CampusCartQuoteResponse | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Interest form state
  const [interestSlotId, setInterestSlotId] = useState('')
  const [interestCategory, setInterestCategory] = useState('Biryani')
  const [interestNote, setInterestNote] = useState('')

  const inFlightRef = useRef<Promise<void> | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const loadWorkspaceData = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current
    const run = (async () => {
      setLoading(true)
      setErrorMsg(null)
      try {
        const [ctx, vendorList, orderList, interestList, upcomingList] = await Promise.all([
          fetchCampusOrderingContext(accessToken),
          fetchCampusVendors(accessToken),
          fetchMyCampusOrders(accessToken),
          fetchMyCampusSlotInterests(accessToken),
          fetchUpcomingCampusSlots(accessToken, 7),
        ])
        if (!mountedRef.current) return
        setContext(ctx)
        setVendors(vendorList)
        setOrders(orderList)
        setInterests(interestList)
        setUpcomingOccurrences(upcomingList)

        const firstOpenScheduled = upcomingList.find((o) => o.openForOrdering && o.slotType === 'SCHEDULED_SLOT')
        if (firstOpenScheduled) {
          setSelectedSlotId((prev) => prev || firstOpenScheduled.slotId)
          setSelectedPickupId((prev) => prev || firstOpenScheduled.pickupPointId)
          setTargetDate(firstOpenScheduled.deliveryDate)
        }

        const defaultPickup = ctx.pickupPoints.find((p) => p.defaultPoint) ?? ctx.pickupPoints[0]
        if (defaultPickup) {
          setSelectedPickupId((prev) => (prev && ctx.pickupPoints.some((p) => p.id === prev) ? prev : defaultPickup.id))
        }

        const scheduledSlots = ctx.deliverySlots.filter((s) => s.slotType === 'SCHEDULED_SLOT')
        const firstScheduled = scheduledSlots[0] ?? ctx.deliverySlots[0]
        if (firstScheduled) {
          setSelectedSlotId((prev) =>
            prev && ctx.deliverySlots.some((s) => s.id === prev) ? prev : firstScheduled.id,
          )
          setInterestSlotId((prev) =>
            prev && ctx.deliverySlots.some((s) => s.id === prev) ? prev : firstScheduled.id,
          )
        }

        if (vendorList.length > 0 && vendorList[0].id) {
          const menu = await fetchCampusVendorMenu(accessToken, vendorList[0].id)
          if (mountedRef.current) {
            setActiveVendorMenu(menu)
          }
        }
      } catch (err) {
        if (mountedRef.current) {
          setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load Wolfy campus food ordering.')
        }
      } finally {
        if (mountedRef.current) setLoading(false)
        inFlightRef.current = null
      }
    })()

    inFlightRef.current = run
    return run
  }, [accessToken])

  useEffect(() => {
    void loadWorkspaceData()
  }, [loadWorkspaceData])

  const slotsForSelectedMode = useMemo(() => {
    if (!context) return []
    return context.deliverySlots.filter((s) => s.slotType === selectedModeTab)
  }, [context, selectedModeTab])

  const selectedSlot: DeliverySlotView | undefined = useMemo(() => {
    if (!context) return undefined
    return (
      slotsForSelectedMode.find((s) => s.id === selectedSlotId) ??
      slotsForSelectedMode[0] ??
      context.deliverySlots[0]
    )
  }, [context, selectedSlotId, slotsForSelectedMode])

  const handleModeSwitch = (mode: 'SCHEDULED_SLOT' | 'FLEXIBLE_OFF_SLOT') => {
    setSelectedModeTab(mode)
    setQuote(null)
    if (!context) return
    const match = context.deliverySlots.find((s) => s.slotType === mode)
    if (match) setSelectedSlotId(match.id)
  }

  const handleSearchVendors = async (e?: FormEvent, categoryOverride?: string) => {
    if (e) e.preventDefault()
    const cat = categoryOverride ?? selectedCategory
    setBusy(true)
    setErrorMsg(null)
    try {
      const list = await fetchCampusVendors(accessToken, searchQuery.trim() || undefined, cat)
      setVendors(list)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to filter campus food vendors.')
    } finally {
      setBusy(false)
    }
  }

  const handleSelectVendor = async (vendorId: string) => {
    setBusy(true)
    setErrorMsg(null)
    setQuote(null)
    try {
      const menu = await fetchCampusVendorMenu(accessToken, vendorId)
      setActiveVendorMenu(menu)
      setCartQuantities({})
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load vendor menu.')
    } finally {
      setBusy(false)
    }
  }

  const updateItemQty = (item: CampusFoodItemSpec, delta: number) => {
    if (!item.inStock && delta > 0) return
    setQuote(null)
    setCartQuantities((prev) => {
      const next = (prev[item.id] ?? 0) + delta
      const updated = { ...prev }
      if (next <= 0) {
        delete updated[item.id]
      } else {
        updated[item.id] = next
      }
      return updated
    })
  }

  const cartLines = useMemo(() => {
    return Object.entries(cartQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([itemId, quantity]) => ({ itemId, quantity }))
  }, [cartQuantities])

  const totalSelectedCount = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.quantity, 0),
    [cartLines],
  )

  const handleQuoteCart = async () => {
    if (!selectedSlot || !selectedPickupId || !activeVendorMenu || cartLines.length === 0) {
      setErrorMsg('Select food items, a delivery slot, and a campus pickup point to calculate your server quote.')
      return
    }
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const q = await quoteCampusCart(accessToken, {
        slotId: selectedSlot.id,
        pickupPointId: selectedPickupId,
        vendorId: activeVendorMenu.vendor.id,
        targetDeliveryDate: targetDate,
        couponCode: couponCode.trim() || undefined,
        items: cartLines,
      })
      setQuote(q)
      if (!q.validForOrder) {
        setErrorMsg(`Unavailable item(s) detected: ${q.unavailableItems.join(', ')}.`)
      } else {
        setStatusMsg('Server quote verified cleanly against your college eligibility and slot rules.')
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to compute campus order quote.')
    } finally {
      setBusy(false)
    }
  }

  const handlePlaceOrderConfirmed = async () => {
    if (!selectedSlot || !selectedPickupId || !activeVendorMenu || cartLines.length === 0) return
    setConfirmOpen(false)
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const created = await placeCampusOrder(accessToken, {
        slotId: selectedSlot.id,
        pickupPointId: selectedPickupId,
        vendorId: activeVendorMenu.vendor.id,
        targetDeliveryDate: targetDate,
        couponCode: couponCode.trim() || undefined,
        items: cartLines,
        note: orderNote.trim() || undefined,
        userConfirmed: true,
      })
      setOrders((prev) => [created, ...prev])
      setCartQuantities({})
      setCouponCode('')
      setOrderNote('')
      setQuote(null)
      setStatusMsg(`Order ${created.orderNumber} placed for ${created.slotName} at ${created.pickupPointName}.`)
      setTab('orders')
      await loadWorkspaceData()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to place Wolfy campus order.')
    } finally {
      setBusy(false)
    }
  }

  const handleInspectOrderDelivery = async (orderId: string) => {
    setBusy(true)
    setErrorMsg(null)
    try {
      const res = await fetchCampusOrderDeliveryStatus(accessToken, orderId)
      setSelectedOrderStatus(res)
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load order delivery progress.')
    } finally {
      setBusy(false)
    }
  }

  const handleCancelOrder = async (orderId: string) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const updated = await cancelMyCampusOrder(accessToken, orderId)
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)))
      setStatusMsg(`Order ${updated.orderNumber} cancelled.`)
      await loadWorkspaceData()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to cancel order.')
    } finally {
      setBusy(false)
    }
  }

  const handleSubmitInterest = async (e: FormEvent) => {
    e.preventDefault()
    if (!interestSlotId) return
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const saved = await submitCampusSlotInterest(accessToken, {
        slotId: interestSlotId,
        targetDate,
        preferredCategory: interestCategory,
        note: interestNote.trim() || undefined,
      })
      setInterests((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)])
      setInterestNote('')
      setStatusMsg(`Demand planning interest recorded for ${saved.slotName} (${saved.targetDate}).`)
      await loadWorkspaceData()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to submit slot interest.')
    } finally {
      setBusy(false)
    }
  }

  if (loading && !context) {
    return (
      <article className="dashboard-card">
        <div className="dashboard-loading">
          <Loader2 size={19} className="spin" /> Loading Wolfy campus delivery slots &amp; food options...
        </div>
      </article>
    )
  }

  return (
    <article className="dashboard-card wolfy-campus-shell">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <UtensilsCrossed size={20} />
            <h2>Wolfy Scheduled Campus Food Ordering</h2>
          </div>
          {context && (
            <p className="dashboard-meta">
              Campus: <b>{context.collegeName}</b> ({context.campusCode}) · College Registration:{' '}
              <b>{context.collegeOnboardingStatus}</b> · External Swiggy Serviceability:{' '}
              <b>{context.collegeServiceabilityStatus}</b>
            </p>
          )}
        </div>

        <div className="wolfy-campus-tabs" role="tablist" aria-label="Wolfy campus ordering views">
          <button
            type="button"
            className={tab === 'pool' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
            onClick={() => setTab('pool')}
          >
            <Users size={15} /> Campus Pool
          </button>
          <button
            type="button"
            className={tab === 'browse' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
            onClick={() => setTab('browse')}
          >
            <ShoppingBag size={15} /> Scheduled Ordering {totalSelectedCount > 0 ? `(${totalSelectedCount})` : ''}
          </button>
          <button
            type="button"
            className={tab === 'flexible' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
            onClick={() => setTab('flexible')}
          >
            <Clock size={15} /> Flexible Off-Slot
          </button>
          <button
            type="button"
            className={tab === 'benefits' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
            onClick={() => setTab('benefits')}
          >
            <Award size={15} /> Benefits Wallet
          </button>
          <button
            type="button"
            className={tab === 'interest' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
            onClick={() => setTab('interest')}
          >
            <Sparkles size={15} /> Slot Interest (Planning)
          </button>
          <button
            type="button"
            className={tab === 'orders' ? 'wolfy-campus-tab active' : 'wolfy-campus-tab'}
            onClick={() => setTab('orders')}
          >
            <Clock size={15} /> My Campus Orders ({orders.length})
          </button>
        </div>
      </div>

      {/* Transparent Provider & Verification Banners */}
      {context && (
        <div className="wolfy-campus-banners">
          <div className={context.eligibleForVerifiedBenefits ? 'auth-alert success' : 'rule-note'}>
            <BadgeCheck size={17} />
            <span>{context.benefitStatusMessage}</span>
          </div>

          <div className="wolfy-provider-notice">
            <Info size={16} />
            <div>
              <strong>
                Active Catalog Provider: {context.activeProvider}
                {context.mockCatalogActive ? ' (MOCK / DEVELOPMENT SAMPLE DATA)' : ''}
              </strong>
              <span>{context.providerDisclaimer}</span>
            </div>
          </div>
        </div>
      )}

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

      {/* TAB 0: STUDENT CAMPUS POOL */}
      {tab === 'pool' && (
        <StudentCampusPoolPanel
          accessToken={accessToken}
          onSelectSlotForOrdering={(slotId, mode, deliveryDate, pickupPointId) => {
            setSelectedModeTab(mode)
            setSelectedSlotId(slotId)
            setTargetDate(deliveryDate)
            if (pickupPointId) setSelectedPickupId(pickupPointId)
            setQuote(null)
            setTab('browse')
          }}
        />
      )}

      {/* TAB 1: CAMPUS FOOD BROWSING, SLOTS, PICKUP & CHECKOUT */}
      {tab === 'browse' && context && (
        <div className="dashboard-stack">
          {/* Delivery Mode & Slot Config */}
          <div className="wolfy-slot-selector-box">
            <div className="wolfy-mode-toggle">
              <button
                type="button"
                className={selectedModeTab === 'SCHEDULED_SLOT' ? 'wolfy-mode-btn active' : 'wolfy-mode-btn'}
                onClick={() => handleModeSwitch('SCHEDULED_SLOT')}
              >
                <strong>Recurring Scheduled Campus Slots</strong>
                <span>No minimum student count · No ₹2,000 minimum order</span>
              </button>
              <button
                type="button"
                className={selectedModeTab === 'FLEXIBLE_OFF_SLOT' ? 'wolfy-mode-btn active' : 'wolfy-mode-btn'}
                onClick={() => handleModeSwitch('FLEXIBLE_OFF_SLOT')}
              >
                <strong>Flexible Off-Slot Delivery (Separate Workflow)</strong>
                <span>
                  Additional delivery charge or illustrative{' '}
                  {formatInr(context.todayOffSlotDemand.thresholdInr ?? 2000)} combined demand
                </span>
              </button>
            </div>

            {selectedModeTab === 'FLEXIBLE_OFF_SLOT' && (
              <div className="wolfy-offslot-progress">
                <div>
                  <strong>Today&apos;s Illustrative Combined Off-Slot Campus Demand:</strong>{' '}
                  {formatInr(context.todayOffSlotDemand.combinedDemandInr)} /{' '}
                  {formatInr(context.todayOffSlotDemand.thresholdInr ?? 2000)}{' '}
                  ({context.todayOffSlotDemand.orderCount} off-slot order(s))
                </div>
                <span>
                  {context.todayOffSlotDemand.thresholdMet
                    ? 'Illustrative combined demand condition reached for today.'
                    : 'Below combined demand target: standard off-slot delivery charges apply. Scheduled Lunch/Evening slots remain unaffected.'}
                </span>
              </div>
            )}

            {selectedModeTab === 'SCHEDULED_SLOT' && upcomingOccurrences.length > 0 && (
              <div className="wolfy-upcoming-strip">
                {upcomingOccurrences
                  .filter((occ) => occ.slotType === 'SCHEDULED_SLOT')
                  .slice(0, 6)
                  .map((occ) => {
                    const isSelected = selectedSlotId === occ.slotId && targetDate === occ.deliveryDate
                    return (
                      <button
                        key={occ.id}
                        type="button"
                        disabled={!occ.openForOrdering}
                        className={isSelected ? 'wolfy-occurrence-pill active' : 'wolfy-occurrence-pill'}
                        onClick={() => {
                          setSelectedSlotId(occ.slotId)
                          setSelectedPickupId(occ.pickupPointId)
                          setTargetDate(occ.deliveryDate)
                          setQuote(null)
                        }}
                      >
                        <div>
                          <strong>
                            {occ.deliveryDate} · {occ.slotName}
                          </strong>
                          <span>
                            {formatTime12(occ.startTime)} – {formatTime12(occ.endTime)} · {occ.pickupPointName}
                          </span>
                        </div>
                        <small>
                          {occ.openForOrdering
                            ? `Open until ${new Date(occ.cutoffAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                            : occ.closureReason ?? 'Cutoff Closed'}
                        </small>
                      </button>
                    )
                  })}
              </div>
            )}

            <div className="wolfy-campus-controls-grid">
              <label className="auth-field">
                <span>Delivery Slot Window</span>
                <select
                  value={selectedSlot?.id ?? ''}
                  onChange={(e) => {
                    setSelectedSlotId(e.target.value)
                    setQuote(null)
                  }}
                >
                  {slotsForSelectedMode.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.slotName} ({formatTime12(slot.startTime)} – {formatTime12(slot.endTime)})
                      {slot.slotType === 'SCHEDULED_SLOT' ? ' · No minimums' : ' · Off-slot'}
                    </option>
                  ))}
                </select>
              </label>

              <label className="auth-field">
                <span>Designated Campus Pickup Point</span>
                <select
                  value={selectedPickupId}
                  onChange={(e) => {
                    setSelectedPickupId(e.target.value)
                    setQuote(null)
                  }}
                >
                  {context.pickupPoints.map((pt) => (
                    <option key={pt.id} value={pt.id}>
                      {pt.name} {pt.defaultPoint ? '(Default)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="auth-field">
                <span>Delivery Date</span>
                <input
                  type="date"
                  value={targetDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => {
                    setTargetDate(e.target.value)
                    setQuote(null)
                  }}
                />
              </label>
            </div>
          </div>

          {/* Vendor Filter & Categories */}
          <form className="swiggy-search-bar" onSubmit={(e) => void handleSearchVendors(e)}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search campus food kitchens or dishes..."
              aria-label="Search campus food vendors"
            />
            <button type="submit" className="primary-action" disabled={busy}>
              {busy ? <Loader2 size={15} className="spin" /> : <Search size={15} />}
              Filter
            </button>
          </form>

          <div className="wolfy-category-strip">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={selectedCategory === cat ? 'filter-chip active' : 'filter-chip'}
                onClick={() => {
                  setSelectedCategory(cat)
                  void handleSearchVendors(undefined, cat)
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Vendors + Menu + Server Quote Cart */}
          <div className="wolfy-campus-ordering-layout">
            <div className="wolfy-campus-catalog-col">
              {vendors.length === 0 ? (
                <div className="ordering-empty-state">
                  <UtensilsCrossed size={24} />
                  <strong>No campus food vendors returned for the active provider ({context.activeProvider}).</strong>
                  <p>
                    {context.activeProvider === 'SWIGGY_MCP'
                      ? 'Swiggy campus-level catalog requires verified campus serviceability and live Swiggy adapter approval.'
                      : 'Try clearing the category or search filter.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="wolfy-vendor-strip">
                    {vendors.map((v) => {
                      const active = activeVendorMenu?.vendor.id === v.id
                      return (
                        <button
                          key={v.id}
                          type="button"
                          className={active ? 'wolfy-vendor-pill active' : 'wolfy-vendor-pill'}
                          onClick={() => void handleSelectVendor(v.id)}
                        >
                          <div>
                            <strong>{v.name}</strong>
                            <span>{v.cuisines.join(' · ')}</span>
                          </div>
                          {v.mockData && <em className="mock-tag">MOCK_DEV</em>}
                        </button>
                      )
                    })}
                  </div>

                  {activeVendorMenu && (
                    <div className="menu-category-block">
                      <div className="card-header-split">
                        <h4>
                          {activeVendorMenu.vendor.name} — {activeVendorMenu.vendor.prepTimeLabel}
                        </h4>
                        {activeVendorMenu.vendor.mockData && (
                          <span className="status-pill neutral">MOCK CATALOG</span>
                        )}
                      </div>
                      <div className="menu-item-list">
                        {activeVendorMenu.items.map((item) => {
                          const qty = cartQuantities[item.id] ?? 0
                          return (
                            <div
                              key={item.id}
                              className={item.inStock ? 'menu-item-row' : 'menu-item-row unavailable'}
                            >
                              <div className="menu-item-info">
                                <div className="menu-item-title-line">
                                  <span
                                    className={item.veg ? 'veg-badge veg' : 'veg-badge nonveg'}
                                    title={item.veg ? 'Veg' : 'Non-Veg'}
                                  />
                                  <strong>{item.name}</strong>
                                  {!item.inStock && <span className="status-pill warn">Unavailable</span>}
                                </div>
                                <div className="menu-item-price">{formatInr(item.priceInr)}</div>
                                <p className="table-sub">{item.description}</p>
                              </div>

                              <div className="menu-item-action">
                                {qty === 0 ? (
                                  <button
                                    type="button"
                                    className={item.inStock ? 'primary-action small' : 'secondary-dark-action small'}
                                    disabled={!item.inStock || busy}
                                    onClick={() => updateItemQty(item, 1)}
                                  >
                                    {item.inStock ? 'Add +' : 'Sold Out'}
                                  </button>
                                ) : (
                                  <div className="qty-stepper">
                                    <button type="button" onClick={() => updateItemQty(item, -1)}>
                                      <Minus size={14} />
                                    </button>
                                    <span>{qty}</span>
                                    <button type="button" onClick={() => updateItemQty(item, 1)}>
                                      <Plus size={14} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Checkout & Quote Column */}
            <div className="ordering-checkout-panel">
              <h3>Campus Order Summary</h3>
              <p className="dashboard-meta">
                All prices, student discounts, and slot fees are computed strictly on the Wolfy backend.
              </p>

              {cartLines.length === 0 ? (
                <div className="ordering-empty-state">
                  <ShoppingBag size={22} />
                  <strong>Select dishes from the menu to calculate your slot quote.</strong>
                </div>
              ) : (
                <>
                  <div className="cart-items-list">
                    {cartLines.map((line) => {
                      const item = activeVendorMenu?.items.find((i) => i.id === line.itemId)
                      if (!item) return null
                      return (
                        <div key={line.itemId} className="cart-item-row">
                          <div>
                            <strong>{item.name}</strong>
                            <div className="table-sub">
                              {line.quantity} × {formatInr(item.priceInr)}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="secondary-dark-action small"
                            onClick={() => updateItemQty(item, -line.quantity)}
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )
                    })}
                  </div>

                  <label className="auth-field">
                    <span>Wolfy Promo / Benefit Code (optional)</span>
                    <input
                      value={couponCode}
                      onChange={(e) => {
                        setCouponCode(e.target.value)
                        setQuote(null)
                      }}
                      placeholder="Enter eligible Wolfy offer code (if required)"
                    />
                  </label>

                  <label className="auth-field">
                    <span>Pickup / Prep Note (optional)</span>
                    <input
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      placeholder="Call upon reaching campus gate pickup point..."
                    />
                  </label>

                  <button
                    type="button"
                    className="secondary-dark-action"
                    disabled={busy}
                    onClick={() => void handleQuoteCart()}
                  >
                    {busy ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
                    Calculate Verified Quote
                  </button>

                  {quote && (
                    <div className="bill-breakdown">
                      <div className="bill-line">
                        <span>Delivery Mode</span>
                        <strong>{quote.orderMode === 'SCHEDULED_SLOT' ? 'Scheduled Slot' : 'Flexible Off-Slot'}</strong>
                      </div>
                      <div className="bill-line">
                        <span>Pickup Point</span>
                        <span>{quote.pickupPointName}</span>
                      </div>
                      <div className="bill-line">
                        <span>Item Subtotal</span>
                        <span>{formatInr(quote.itemSubtotalInr)}</span>
                      </div>
                      <div className="bill-line">
                        <span>Slot Delivery Fee</span>
                        <span>{formatInr(quote.deliveryFeeInr)}</span>
                      </div>
                      {quote.benefitDiscountInr > 0 && (
                        <div className="bill-line discount">
                          <span>Verified Student Benefit</span>
                          <span>-{formatInr(quote.benefitDiscountInr)}</span>
                        </div>
                      )}
                      {quote.appliedOfferCode && quote.deliveryFeeSavedInr > 0 && (
                        <div className="bill-line discount">
                          <span>Delivery Fee Saved ({quote.appliedOfferCode})</span>
                          <span>-{formatInr(quote.deliveryFeeSavedInr)}</span>
                        </div>
                      )}
                      <div className="bill-line total">
                        <span>Total Payable</span>
                        <span>{formatInr(quote.totalPayableInr)}</span>
                      </div>
                      <p className="table-sub" style={{ marginTop: 4 }}>{quote.benefitSummary}</p>
                      {quote.thresholdApplicable && (
                        <p className="table-sub">
                          Projected off-slot demand after order: {formatInr(quote.projectedOffSlotDemandInr)} /{' '}
                          {formatInr(quote.offSlotThresholdInr)}
                        </p>
                      )}
                    </div>
                  )}

                  {quote?.validForOrder && (
                    <button
                      type="button"
                      className="primary-action"
                      disabled={busy}
                      onClick={() => setConfirmOpen(true)}
                    >
                      Confirm &amp; Place Campus Order ({formatInr(quote.totalPayableInr)})
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: DEDICATED FLEXIBLE OFF-SLOT WORKFLOW */}
      {tab === 'flexible' && context && (
        <StudentFlexibleOffSlotPanel
          accessToken={accessToken}
          pickupPoints={context.pickupPoints}
          vendors={vendors}
          isVerifiedCampus={context.collegeOnboardingStatus === 'VERIFIED'}
          onSwitchToScheduledTab={() => {
            handleModeSwitch('SCHEDULED_SLOT')
            setTab('browse')
          }}
        />
      )}

      {/* TAB 2: STUDENT BENEFITS WALLET */}
      {tab === 'benefits' && (
        <StudentBenefitsWalletPanel
          accessToken={accessToken}
          onApplyCouponCode={(code) => {
            setCouponCode(code)
            setQuote(null)
            setTab('browse')
            setStatusMsg(`Selected code ${code}. Choose food items and click Calculate Verified Quote to validate.`)
          }}
        />
      )}

      {/* TAB 3: DEMAND PLANNING INTEREST (DOES NOT GATE SCHEDULED SLOTS) */}
      {tab === 'interest' && context && (
        <div className="dashboard-stack">
          <div className="rule-note">
            <CalendarDays size={16} /> Expressing slot interest helps your college and Wolfy plan meal capacity.{' '}
            <b>Regular scheduled Lunch and Evening slots never require a minimum number of students to run.</b>
          </div>

          <form className="ordering-address-form" onSubmit={(e) => void handleSubmitInterest(e)}>
            <h4>Record Slot Interest for Demand Planning</h4>
            <div className="ordering-form-grid">
              <label className="auth-field">
                <span>Target Slot</span>
                <select value={interestSlotId} onChange={(e) => setInterestSlotId(e.target.value)}>
                  {context.deliverySlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.slotName} ({formatTime12(slot.startTime)} – {formatTime12(slot.endTime)})
                    </option>
                  ))}
                </select>
              </label>

              <label className="auth-field">
                <span>Date</span>
                <input
                  type="date"
                  value={targetDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setTargetDate(e.target.value)}
                />
              </label>

              <label className="auth-field">
                <span>Preferred Food Category</span>
                <select value={interestCategory} onChange={(e) => setInterestCategory(e.target.value)}>
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="auth-field">
                <span>Optional Note</span>
                <input
                  value={interestNote}
                  onChange={(e) => setInterestNote(e.target.value)}
                  placeholder="Preferred cuisines or hostel timing..."
                />
              </label>
            </div>

            <div className="registration-success-actions">
              <button type="submit" className="primary-action" disabled={busy}>
                {busy ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                Submit Planning Interest
              </button>
            </div>
          </form>

          {interests.length > 0 && (
            <div className="table-scroll">
              <table className="wolfy-table">
                <thead>
                  <tr>
                    <th>Slot</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {interests.map((interest) => (
                    <tr key={interest.id}>
                      <td><b>{interest.slotName}</b></td>
                      <td>{interest.slotType}</td>
                      <td>{interest.targetDate}</td>
                      <td>{interest.preferredCategory ?? '—'}</td>
                      <td>{interest.note ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CAMPUS ORDERS */}
      {tab === 'orders' && (
        <div className="dashboard-stack">
          <div className="registration-success-actions">
            <button
              type="button"
              className="secondary-dark-action small"
              disabled={busy}
              onClick={() => void loadWorkspaceData()}
            >
              <RefreshCw size={14} /> Refresh Orders
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="ordering-empty-state">
              <Clock size={24} />
              <strong>No campus orders placed yet.</strong>
              <p>Place an order in the Browse &amp; Order tab using any scheduled or flexible slot.</p>
            </div>
          ) : (
            <div className="wolfy-orders-list">
              {orders.map((ord) => (
                <div key={ord.id} className="wolfy-order-card">
                  <div className="card-header-split">
                    <div>
                      <strong>{ord.orderNumber}</strong> · {ord.vendorName}{' '}
                      {ord.mockOrder && <span className="status-pill neutral">MOCK ORDER</span>}
                      <div className="table-sub">
                        {ord.slotName} ({formatTime12(ord.slotStartTime)}–{formatTime12(ord.slotEndTime)}) · Date:{' '}
                        {ord.targetDeliveryDate} · <MapPin size={12} style={{ display: 'inline' }} />{' '}
                        {ord.pickupPointName}
                      </div>
                    </div>
                    <span className={ord.status === 'CANCELLED' ? 'status-pill warn' : 'status-pill ok'}>
                      {ord.status}
                    </span>
                  </div>

                  <div className="wolfy-order-items-mini">
                    {ord.items.map((item) => (
                      <span key={item.id}>
                        {item.quantity}× {item.itemName} ({formatInr(item.lineTotalInr)})
                      </span>
                    ))}
                  </div>

                  <div className="card-header-split">
                    <span className="dashboard-meta">
                      Subtotal {formatInr(ord.itemSubtotalInr)} · Delivery {formatInr(ord.deliveryFeeInr)} · Benefit
                      Discount -{formatInr(ord.benefitDiscountInr)} · <b>Total {formatInr(ord.totalPayableInr)}</b>
                    </span>
                    <div className="registration-success-actions">
                      <button
                        type="button"
                        className="secondary-dark-action small"
                        disabled={busy}
                        onClick={() => void handleInspectOrderDelivery(ord.id)}
                      >
                        View Status Timeline
                      </button>
                      {(ord.status === 'PLACED' || ord.status === 'CONFIRMED') && (
                        <button
                          type="button"
                          className="danger-action"
                          disabled={busy}
                          onClick={() => void handleCancelOrder(ord.id)}
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {selectedOrderStatus && (
            <div className="ordering-address-form">
              <div className="card-header-split">
                <div>
                  <h4>
                    {selectedOrderStatus.order.orderNumber} — {selectedOrderStatus.friendlyStatusTitle}
                  </h4>
                  <p className="dashboard-meta">{selectedOrderStatus.friendlyStatusDescription}</p>
                </div>
                <button
                  type="button"
                  className="secondary-dark-action small"
                  onClick={() => setSelectedOrderStatus(null)}
                >
                  Close Timeline
                </button>
              </div>

              <div className={selectedOrderStatus.readyForCollection ? 'auth-alert success' : 'rule-note'}>
                <MapPin size={16} />
                <span>
                  Pickup Point: <b>{selectedOrderStatus.pickupInstructions}</b>
                </span>
              </div>

              {selectedOrderStatus.batchProgress && (
                <div className="dashboard-meta">
                  Operational Batch: <b>{selectedOrderStatus.batchProgress.batchReference}</b> ·{' '}
                  {selectedOrderStatus.batchProgress.friendlyStageLabel} (
                  {formatTime12(selectedOrderStatus.batchProgress.windowStart)}–
                  {formatTime12(selectedOrderStatus.batchProgress.windowEnd)})
                </div>
              )}

              <div className="timeline-list">
                {selectedOrderStatus.timeline.map((step) => (
                  <div key={step.id} className="timeline-item">
                    <b>{step.milestoneLabel}</b> ({step.newStatus})
                    <div className="timeline-meta">{new Date(step.createdAt).toLocaleString()}</div>
                    {step.note && <p className="timeline-comment">{step.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* EXPLICIT CONFIRMATION MODAL */}
      {confirmOpen && quote && (
        <div className="wolfy-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm campus order">
          <div className="wolfy-modal-card">
            <h3>Confirm Wolfy Campus Order</h3>
            <p className="dashboard-meta">
              {quote.mockData
                ? 'This submits a clearly marked MOCK_DEV campus order for development verification.'
                : 'Confirm order submission for your designated campus delivery slot.'}
            </p>
            <div className="detail-grid">
              <div>
                <span>Vendor</span>
                <strong>{quote.vendorName}</strong>
              </div>
              <div>
                <span>Slot</span>
                <strong>{quote.slotName}</strong>
              </div>
              <div>
                <span>Pickup Point</span>
                <strong>{quote.pickupPointName}</strong>
              </div>
              <div>
                <span>Total Payable</span>
                <strong>{formatInr(quote.totalPayableInr)}</strong>
              </div>
            </div>
            <div className="registration-success-actions" style={{ marginTop: 14 }}>
              <button
                type="button"
                className="secondary-dark-action"
                onClick={() => setConfirmOpen(false)}
              >
                Back
              </button>
              <button
                type="button"
                className="primary-action"
                disabled={busy}
                onClick={() => void handlePlaceOrderConfirmed()}
              >
                {busy ? <Loader2 size={15} className="spin" /> : <CheckCircle2 size={15} />}
                Place Wolfy Campus Order
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  )
}
