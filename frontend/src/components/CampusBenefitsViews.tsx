import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Award,
  BadgeCheck,
  CheckCircle2,
  Gift,
  Loader2,
  PlusCircle,
  RefreshCw,
  Tag,
} from 'lucide-react'
import {
  ApiRequestError,
  createCollegeBenefitOffer,
  createPlatformBenefitOffer,
  fetchCollegeBenefitsOverview,
  fetchPlatformBenefitsOverview,
  fetchStudentBenefitsWallet,
  updateCollegeBenefitStatus,
  updatePlatformBenefitStatus,
} from '../api/authApi'
import type {
  AdminBenefitsOverviewResponse,
  CampusBenefitScope,
  CampusBenefitStatus,
  CampusBenefitType,
  CampusSlotType,
  CollegeSummary,
  StudentBenefitsWalletResponse,
  UpsertBenefitOfferPayload,
} from '../types/auth'

function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '—'
  return `₹${amount.toFixed(amount % 1 === 0 ? 0 : 2)}`
}

export function StudentBenefitsWalletPanel({
  accessToken,
  onApplyCouponCode,
}: {
  accessToken: string
  onApplyCouponCode: (couponCode: string) => void
}) {
  const [wallet, setWallet] = useState<StudentBenefitsWalletResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadWallet = useCallback(async () => {
    if (inFlightRef.current) return inFlightRef.current
    const run = (async () => {
      setLoading(true)
      setErrorMsg(null)
      try {
        const res = await fetchStudentBenefitsWallet(accessToken)
        setWallet(res)
      } catch (err) {
        setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load student benefits wallet.')
      } finally {
        setLoading(false)
        inFlightRef.current = null
      }
    })()
    inFlightRef.current = run
    return run
  }, [accessToken])

  useEffect(() => {
    void loadWallet()
  }, [loadWallet])

  return (
    <div className="dashboard-stack">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <Award size={19} />
            <h3>Student Campus Benefits Wallet &amp; Redemption History</h3>
          </div>
          <p className="dashboard-meta">
            All eligibility, discounts, and usage limits are enforced strictly on the Wolfy backend.
          </p>
        </div>
        <button type="button" className="secondary-dark-action small" disabled={loading} onClick={() => void loadWallet()}>
          <RefreshCw size={14} /> Refresh Wallet
        </button>
      </div>

      {errorMsg && (
        <div className="auth-alert error" role="alert">
          <AlertCircle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading && !wallet ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading eligible student benefits...
        </div>
      ) : (
        wallet && (
          <>
            <div className={wallet.eligibleForVerifiedBenefits ? 'auth-alert success' : 'rule-note'}>
              <BadgeCheck size={17} />
              <span>{wallet.eligibilitySummary}</span>
            </div>

            <div className="wolfy-ops-kpi-grid">
              <div className="wolfy-ops-kpi ok">
                <span>Total Food Savings</span>
                <strong>{formatInr(wallet.totalFoodSavingsInr)}</strong>
              </div>
              <div className="wolfy-ops-kpi accent">
                <span>Delivery Charges Saved</span>
                <strong>{formatInr(wallet.totalDeliverySavingsInr)}</strong>
              </div>
              <div className="wolfy-ops-kpi">
                <span>Available Eligible Offers</span>
                <strong>{wallet.availableOffers.length}</strong>
              </div>
              <div className="wolfy-ops-kpi">
                <span>Redemptions Used</span>
                <strong>{wallet.redemptionHistory.length}</strong>
              </div>
            </div>

            {/* AVAILABLE OFFERS */}
            <h4>Eligible &amp; Redeemable Offers ({wallet.availableOffers.length})</h4>
            {wallet.availableOffers.length === 0 ? (
              <div className="ordering-empty-state">
                <Gift size={22} />
                <strong>No redeemable offers currently unlocked for your account status.</strong>
                <p>Complete college ID verification or check back for upcoming campus campaigns.</p>
              </div>
            ) : (
              <div className="wolfy-pool-grid">
                {wallet.availableOffers.map((offer) => (
                  <div key={offer.id} className="wolfy-pool-card">
                    <div className="card-header-split">
                      <div>
                        <strong>{offer.title}</strong>
                        <div className="table-sub">
                          Code: <code>{offer.offerCode}</code> · {offer.scope}
                          {offer.targetCollegeName ? ` (${offer.targetCollegeName})` : ''}
                        </div>
                      </div>
                      <span className="status-pill ok">Eligible</span>
                    </div>
                    {offer.description && <p className="dashboard-meta">{offer.description}</p>}
                    <div className="table-sub">
                      {offer.discountPercentage ? `${offer.discountPercentage}% food discount` : ''}
                      {offer.fixedDiscountInr ? `₹${offer.fixedDiscountInr} off` : ''}
                      {offer.reducedDeliveryFeeInr !== null ? ` Delivery fee capped at ₹${offer.reducedDeliveryFeeInr}` : ''}
                      {offer.minOrderSubtotalInr ? ` · Min food subtotal ₹${offer.minOrderSubtotalInr}` : ''}
                      {' · Valid until '}
                      {offer.validUntil}
                    </div>
                    {offer.eligibilityNote && <div className="table-sub">{offer.eligibilityNote}</div>}
                    {offer.requiresCouponCode && (
                      <div className="registration-success-actions">
                        <button
                          type="button"
                          className="primary-action small"
                          onClick={() => onApplyCouponCode(offer.offerCode)}
                        >
                          <Tag size={13} /> Use Code at Checkout
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* RESTRICTED / LOCKED OFFERS */}
            {wallet.ineligibleOffers.length > 0 && (
              <>
                <h4>Locked Offers (Eligibility Required — {wallet.ineligibleOffers.length})</h4>
                <div className="table-scroll">
                  <table className="wolfy-table">
                    <thead>
                      <tr>
                        <th>Offer</th>
                        <th>Scope</th>
                        <th>Why Locked</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wallet.ineligibleOffers.map((offer) => (
                        <tr key={offer.id}>
                          <td>
                            <b>{offer.title}</b> (<code>{offer.offerCode}</code>)
                          </td>
                          <td>{offer.scope}</td>
                          <td>{offer.eligibilityNote ?? 'Eligibility requirements not met'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* EXPIRED / SUSPENDED OFFERS */}
            {wallet.expiredOffers.length > 0 && (
              <>
                <h4>Expired or Suspended Offers ({wallet.expiredOffers.length})</h4>
                <div className="table-scroll">
                  <table className="wolfy-table">
                    <thead>
                      <tr>
                        <th>Offer</th>
                        <th>Status</th>
                        <th>Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {wallet.expiredOffers.map((offer) => (
                        <tr key={offer.id}>
                          <td>
                            <b>{offer.title}</b> (<code>{offer.offerCode}</code>)
                          </td>
                          <td>{offer.status}</td>
                          <td>{offer.eligibilityNote ?? `Expired ${offer.validUntil}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* REDEMPTION HISTORY */}
            <h4>Redemption History ({wallet.redemptionHistory.length})</h4>
            {wallet.redemptionHistory.length === 0 ? (
              <p className="dashboard-meta">No promotional benefit redemptions recorded on your orders yet.</p>
            ) : (
              <div className="table-scroll">
                <table className="wolfy-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Offer</th>
                      <th>Food Discount</th>
                      <th>Delivery Saved</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wallet.redemptionHistory.map((r) => (
                      <tr key={r.id}>
                        <td><code>{r.orderNumber}</code></td>
                        <td>
                          <b>{r.offerTitle}</b> ({r.offerCode})
                        </td>
                        <td>{formatInr(r.discountAppliedInr)}</td>
                        <td>{formatInr(r.deliveryFeeSavedInr)}</td>
                        <td>
                          <span className={r.redemptionStatus === 'APPLIED' ? 'status-pill ok' : 'status-pill warn'}>
                            {r.redemptionStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )
      )}
    </div>
  )
}

export function AdminBenefitsManagementPanel({
  accessToken,
  mode,
  collegeId,
  colleges = [],
}: {
  accessToken: string
  mode: 'PLATFORM_ADMIN' | 'COLLEGE_ADMIN'
  collegeId?: string
  colleges?: CollegeSummary[]
}) {
  const [overview, setOverview] = useState<AdminBenefitsOverviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  // Form state
  const [offerCode, setOfferCode] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [benefitType, setBenefitType] = useState<CampusBenefitType>('PERCENTAGE_FOOD_DISCOUNT')
  const [scope, setScope] = useState<CampusBenefitScope>(
    mode === 'COLLEGE_ADMIN' ? 'COLLEGE_SPECIFIC' : 'PLATFORM_WIDE',
  )
  const [targetCollegeId, setTargetCollegeId] = useState(collegeId ?? '')
  const [applicableSlotType, setApplicableSlotType] = useState<string>('SCHEDULED_SLOT')
  const [requiresCollegeVerified, setRequiresCollegeVerified] = useState(true)
  const [requiresCouponCode, setRequiresCouponCode] = useState(true)
  const [discountPercentage, setDiscountPercentage] = useState('15')
  const [maxDiscountInr, setMaxDiscountInr] = useState('75')
  const [fixedDiscountInr, setFixedDiscountInr] = useState('40')
  const [reducedDeliveryFeeInr, setReducedDeliveryFeeInr] = useState('0')
  const [minOrderSubtotalInr, setMinOrderSubtotalInr] = useState('')
  const [validFrom, setValidFrom] = useState(() => new Date().toISOString().slice(0, 10))
  const [validUntil, setValidUntil] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 30)
    return d.toISOString().slice(0, 10)
  })
  const [totalUsageLimit, setTotalUsageLimit] = useState('100')
  const [perStudentUsageLimit, setPerStudentUsageLimit] = useState('3')

  const inFlightRef = useRef<Promise<void> | null>(null)

  const loadOverview = useCallback(async () => {
    if (mode === 'COLLEGE_ADMIN' && !collegeId) return
    if (inFlightRef.current) return inFlightRef.current
    const run = (async () => {
      setLoading(true)
      setErrorMsg(null)
      try {
        const res =
          mode === 'PLATFORM_ADMIN'
            ? await fetchPlatformBenefitsOverview(accessToken)
            : await fetchCollegeBenefitsOverview(accessToken, collegeId!)
        setOverview(res)
      } catch (err) {
        setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to load benefits configuration.')
      } finally {
        setLoading(false)
        inFlightRef.current = null
      }
    })()
    inFlightRef.current = run
    return run
  }, [accessToken, collegeId, mode])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      const payload: UpsertBenefitOfferPayload = {
        offerCode: offerCode.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim() || undefined,
        benefitType,
        scope: mode === 'COLLEGE_ADMIN' ? 'COLLEGE_SPECIFIC' : scope,
        targetCollegeId:
          mode === 'COLLEGE_ADMIN' ? collegeId : scope === 'COLLEGE_SPECIFIC' ? targetCollegeId || null : null,
        applicableSlotType: applicableSlotType ? (applicableSlotType as CampusSlotType) : null,
        requiresCollegeVerified,
        requiresCouponCode,
        discountPercentage:
          benefitType === 'PERCENTAGE_FOOD_DISCOUNT' || benefitType === 'CAMPAIGN_PROMO'
            ? Number(discountPercentage)
            : null,
        maxDiscountInr: maxDiscountInr ? Number(maxDiscountInr) : null,
        fixedDiscountInr: benefitType === 'FIXED_VALUE_DISCOUNT' ? Number(fixedDiscountInr) : null,
        reducedDeliveryFeeInr:
          benefitType === 'DELIVERY_FEE_REDUCTION' || benefitType === 'CAMPAIGN_PROMO'
            ? Number(reducedDeliveryFeeInr)
            : null,
        minOrderSubtotalInr: minOrderSubtotalInr ? Number(minOrderSubtotalInr) : null,
        validFrom,
        validUntil,
        totalUsageLimit: totalUsageLimit ? Number(totalUsageLimit) : null,
        perStudentUsageLimit: perStudentUsageLimit ? Number(perStudentUsageLimit) : null,
      }

      if (mode === 'PLATFORM_ADMIN') {
        await createPlatformBenefitOffer(accessToken, payload)
      } else {
        await createCollegeBenefitOffer(accessToken, collegeId!, payload)
      }
      setShowCreate(false)
      setOfferCode('')
      setTitle('')
      setDescription('')
      setStatusMsg('Student benefit rule created and audited.')
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to create benefit offer.')
    } finally {
      setBusy(false)
    }
  }

  const handleUpdateStatus = async (offerId: string, nextStatus: CampusBenefitStatus) => {
    setBusy(true)
    setErrorMsg(null)
    setStatusMsg(null)
    try {
      if (mode === 'PLATFORM_ADMIN') {
        await updatePlatformBenefitStatus(accessToken, offerId, nextStatus)
      } else {
        await updateCollegeBenefitStatus(accessToken, collegeId!, offerId, nextStatus)
      }
      setStatusMsg(`Offer status updated to ${nextStatus}.`)
      await loadOverview()
    } catch (err) {
      setErrorMsg(err instanceof ApiRequestError ? err.message : 'Unable to update benefit status.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="dashboard-card wolfy-ops-panel">
      <div className="card-header-split">
        <div>
          <div className="card-heading">
            <Award size={20} />
            <h2>
              {mode === 'PLATFORM_ADMIN'
                ? 'Platform Student Benefits, Coupons & Rewards'
                : 'College-Specific Student Offers & Redemptions'}
            </h2>
          </div>
          <p className="dashboard-meta">
            All benefit discounts are validated server-side against student verification status, dates, slots, and limits.
          </p>
        </div>

        <button
          type="button"
          className="secondary-dark-action small"
          onClick={() => setShowCreate((prev) => !prev)}
        >
          <PlusCircle size={14} /> {showCreate ? 'Cancel' : 'Create Benefit Offer'}
        </button>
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

      {showCreate && (
        <form className="ordering-address-form" onSubmit={(e) => void handleCreate(e)}>
          <h4>Create New Campus Benefit Rule</h4>
          <div className="ordering-form-grid">
            <label className="auth-field">
              <span>Offer Code</span>
              <input
                required
                value={offerCode}
                onChange={(e) => setOfferCode(e.target.value)}
                placeholder="WOLFYVERIFIED20"
              />
            </label>
            <label className="auth-field">
              <span>Offer Title</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Verified Campus Lunch Reward"
              />
            </label>
            <label className="auth-field">
              <span>Benefit Type</span>
              <select
                value={benefitType}
                onChange={(e) => setBenefitType(e.target.value as CampusBenefitType)}
              >
                <option value="PERCENTAGE_FOOD_DISCOUNT">Percentage Food Discount</option>
                <option value="FIXED_VALUE_DISCOUNT">Fixed Value Discount (₹)</option>
                <option value="DELIVERY_FEE_REDUCTION">Verified Student Delivery-Fee Cap (₹)</option>
                <option value="CAMPAIGN_PROMO">Limited-Time Campus Campaign</option>
              </select>
            </label>

            {mode === 'PLATFORM_ADMIN' && (
              <>
                <label className="auth-field">
                  <span>Scope</span>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value as CampusBenefitScope)}
                  >
                    <option value="PLATFORM_WIDE">Platform-Wide</option>
                    <option value="COLLEGE_SPECIFIC">College-Specific</option>
                  </select>
                </label>
                {scope === 'COLLEGE_SPECIFIC' && (
                  <label className="auth-field">
                    <span>Target College</span>
                    <select value={targetCollegeId} onChange={(e) => setTargetCollegeId(e.target.value)} required>
                      <option value="">Select college...</option>
                      {colleges.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}

            <label className="auth-field">
              <span>Slot Mode Restriction</span>
              <select value={applicableSlotType} onChange={(e) => setApplicableSlotType(e.target.value)}>
                <option value="SCHEDULED_SLOT">Scheduled Slots Only</option>
                <option value="">All Modes</option>
                <option value="FLEXIBLE_OFF_SLOT">Flexible Off-Slot Only</option>
              </select>
            </label>

            {(benefitType === 'PERCENTAGE_FOOD_DISCOUNT' || benefitType === 'CAMPAIGN_PROMO') && (
              <>
                <label className="auth-field">
                  <span>Discount Percentage (%)</span>
                  <input
                    type="number"
                    step="0.01"
                    value={discountPercentage}
                    onChange={(e) => setDiscountPercentage(e.target.value)}
                  />
                </label>
                <label className="auth-field">
                  <span>Max Discount Cap (₹)</span>
                  <input
                    type="number"
                    step="0.01"
                    value={maxDiscountInr}
                    onChange={(e) => setMaxDiscountInr(e.target.value)}
                  />
                </label>
              </>
            )}

            {benefitType === 'FIXED_VALUE_DISCOUNT' && (
              <label className="auth-field">
                <span>Fixed Discount (₹)</span>
                <input
                  type="number"
                  step="0.01"
                  value={fixedDiscountInr}
                  onChange={(e) => setFixedDiscountInr(e.target.value)}
                />
              </label>
            )}

            {(benefitType === 'DELIVERY_FEE_REDUCTION' || benefitType === 'CAMPAIGN_PROMO') && (
              <label className="auth-field">
                <span>Reduced Delivery Fee (₹)</span>
                <input
                  type="number"
                  step="0.01"
                  value={reducedDeliveryFeeInr}
                  onChange={(e) => setReducedDeliveryFeeInr(e.target.value)}
                />
              </label>
            )}

            <label className="auth-field">
              <span>Min Qualifying Subtotal (₹, optional)</span>
              <input
                type="number"
                step="0.01"
                value={minOrderSubtotalInr}
                onChange={(e) => setMinOrderSubtotalInr(e.target.value)}
                placeholder="Optional (offer rule only)"
              />
            </label>
            <label className="auth-field">
              <span>Valid From</span>
              <input type="date" required value={validFrom} onChange={(e) => setValidFrom(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Valid Until</span>
              <input type="date" required value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Total Usage Limit</span>
              <input type="number" min={1} value={totalUsageLimit} onChange={(e) => setTotalUsageLimit(e.target.value)} />
            </label>
            <label className="auth-field">
              <span>Per-Student Limit</span>
              <input
                type="number"
                min={1}
                value={perStudentUsageLimit}
                onChange={(e) => setPerStudentUsageLimit(e.target.value)}
              />
            </label>
            <label className="auth-field">
              <span>Description (optional)</span>
              <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details..." />
            </label>
          </div>

          <div className="registration-success-actions">
            <label className="consent-checkbox">
              <input
                type="checkbox"
                checked={requiresCollegeVerified}
                onChange={(e) => setRequiresCollegeVerified(e.target.checked)}
              />
              <span>Require verified college student status</span>
            </label>
            <label className="consent-checkbox">
              <input
                type="checkbox"
                checked={requiresCouponCode}
                onChange={(e) => setRequiresCouponCode(e.target.checked)}
              />
              <span>Requires explicit coupon code entry</span>
            </label>
          </div>

          <button type="submit" className="primary-action small" disabled={busy}>
            Save Benefit Offer
          </button>
        </form>
      )}

      {loading && !overview ? (
        <div className="dashboard-loading">
          <Loader2 size={18} className="spin" /> Loading benefits data...
        </div>
      ) : (
        overview && (
          <div className="dashboard-stack">
            <div className="wolfy-ops-kpi-grid">
              <div className="wolfy-ops-kpi">
                <span>Active / Total Offers</span>
                <strong>
                  {overview.activeOffersCount} / {overview.totalOffersCount}
                </strong>
              </div>
              <div className="wolfy-ops-kpi accent">
                <span>Total Redemptions</span>
                <strong>{overview.totalActiveRedemptions}</strong>
              </div>
              <div className="wolfy-ops-kpi ok">
                <span>Food Discounts Given</span>
                <strong>{formatInr(overview.totalFoodDiscountGivenInr)}</strong>
              </div>
              <div className="wolfy-ops-kpi">
                <span>Delivery Savings Given</span>
                <strong>{formatInr(overview.totalDeliverySavingsGivenInr)}</strong>
              </div>
              {overview.verifiedStudentsCount !== null && overview.totalStudentsCount !== null && (
                <div className="wolfy-ops-kpi">
                  <span>Eligible Verified Students</span>
                  <strong>
                    {overview.verifiedStudentsCount} / {overview.totalStudentsCount}
                  </strong>
                </div>
              )}
            </div>

            {overview.offers.length === 0 ? (
              <p className="dashboard-meta">No benefit offers configured yet.</p>
            ) : (
              <div className="table-scroll">
                <table className="wolfy-table">
                  <thead>
                    <tr>
                      <th>Code &amp; Title</th>
                      <th>Type &amp; Scope</th>
                      <th>Validity</th>
                      <th>Redemptions</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.offers.map((offer) => (
                      <tr key={offer.id}>
                        <td>
                          <code>{offer.offerCode}</code> · <b>{offer.title}</b>
                          <div className="table-sub">
                            {offer.requiresCouponCode ? 'Coupon required' : 'Auto-applied'} ·{' '}
                            {offer.requiresCollegeVerified ? 'Verified students only' : 'Open'}
                          </div>
                        </td>
                        <td>
                          {offer.benefitType}
                          <div className="table-sub">
                            {offer.scope} {offer.targetCollegeName ? `(${offer.targetCollegeName})` : ''}
                          </div>
                        </td>
                        <td>
                          {offer.validFrom} → {offer.validUntil}
                        </td>
                        <td>
                          {offer.currentUsageCount}
                          {offer.totalUsageLimit ? ` / ${offer.totalUsageLimit}` : ' (unlimited)'}
                        </td>
                        <td>
                          <span className={offer.status === 'ACTIVE' ? 'status-pill ok' : 'status-pill warn'}>
                            {offer.status}
                          </span>
                        </td>
                        <td>
                          <div className="registration-success-actions">
                            {offer.status === 'ACTIVE' && (
                              <button
                                type="button"
                                className="secondary-dark-action small"
                                disabled={busy}
                                onClick={() => void handleUpdateStatus(offer.id, 'SUSPENDED')}
                              >
                                Suspend
                              </button>
                            )}
                            {offer.status === 'SUSPENDED' && (
                              <button
                                type="button"
                                className="primary-action small"
                                disabled={busy}
                                onClick={() => void handleUpdateStatus(offer.id, 'ACTIVE')}
                              >
                                Reactivate
                              </button>
                            )}
                            {offer.status !== 'EXPIRED' && (
                              <button
                                type="button"
                                className="danger-action"
                                disabled={busy}
                                onClick={() => void handleUpdateStatus(offer.id, 'EXPIRED')}
                              >
                                Expire
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )
      )}
    </article>
  )
}
