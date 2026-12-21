import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Info,
  Landmark,
  Loader2,
  MapPin,
  ShieldCheck,
  Smartphone,
  Tag,
  Truck,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { VegIndicator } from '../ui/StatusBadge'
import { AnimatedCheckmark, AnimatedNumber, CelebrationBurst, WOLFY_EASE } from '../ui/MotionPrimitives'
import type { DeliveryMode, PaymentMethod, RouteView } from '../../types/app'

export function CheckoutPage({
  onNavigate,
  onOrderCreated,
}: {
  onNavigate: (view: RouteView) => void
  onOrderCreated: (orderId: string) => void
}) {
  const cart = useWolfyStore((s) => s.cart)
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const deliverySlots = useWolfyStore((s) => s.deliverySlots)
  const expressConfig = useWolfyStore((s) => s.expressConfig)
  const expressRequests = useWolfyStore((s) => s.expressRequests)
  const batches = useWolfyStore((s) => s.batches)
  const demoUser = useWolfyStore((s) => s.currentDemoUser)
  const appliedCouponCode = useWolfyStore((s) => s.appliedCouponCode)
  const setAppliedCouponCode = useWolfyStore((s) => s.setAppliedCouponCode)
  const validateCoupon = useWolfyStore((s) => s.validateCoupon)
  const placeOrder = useWolfyStore((s) => s.placeOrder)

  const college = colleges.find((c) => c.id === selectedCollegeId) ?? colleges[0]
  const activeExpress = expressRequests.find((r) => r.collegeId === college.id)

  const [mode, setMode] = useState<DeliveryMode>('SCHEDULED')
  const [slotId, setSlotId] = useState(
    deliverySlots.find((s) => s.name === 'Dinner')?.id ?? deliverySlots[0].id,
  )
  const [deliveryDate, setDeliveryDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [collectionPoint, setCollectionPoint] = useState(college.deliveryLocation)
  const [note, setNote] = useState('')
  const [couponInput, setCouponInput] = useState(appliedCouponCode)
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI')
  const [sandboxModalOpen, setSandboxModalOpen] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [paymentSuccess, setPaymentSuccess] = useState(false)
  const [couponShake, setCouponShake] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-extrabold text-[#17233D]">Nothing in your cart to checkout</h1>
        <p className="mt-2 text-sm text-slate-500">Pick a restaurant and add your favourite campus meals first.</p>
        <button
          type="button"
          onClick={() => onNavigate('restaurants')}
          className="mt-6 rounded-xl bg-[#FC8019] px-6 py-3 text-sm font-bold text-white"
        >
          Browse Restaurants
        </button>
      </div>
    )
  }

  const slot = deliverySlots.find((s) => s.id === slotId) ?? deliverySlots[0]
  const matchingBatch = batches.find((b) => b.collegeId === college.id && b.slotId === slot.id && b.mode === 'SCHEDULED')
  const subtotal = cart.reduce((a, i) => a + i.price * i.quantity, 0)
  const tax = Math.round(subtotal * 0.05)
  const isVerified = Boolean(demoUser?.collegeVerified) && college.approvalStatus === 'APPROVED'

  const couponEval = appliedCouponCode
    ? validateCoupon(appliedCouponCode, subtotal, cart[0].restaurantId)
    : { valid: false, discount: 0, freeDelivery: false, message: '' }

  const scheduledFee = isVerified ? slot.verifiedDeliveryFee : slot.deliveryFee
  const baseDeliveryFee = mode === 'EXPRESS' ? expressConfig.additionalFee : scheduledFee
  const deliveryFee = mode === 'SCHEDULED' && couponEval.freeDelivery ? 0 : baseDeliveryFee
  const discount = couponEval.valid ? couponEval.discount : 0
  const total = Math.max(0, subtotal + tax + deliveryFee - discount)

  const projectedExpressPool = (activeExpress?.currentAmount ?? 0) + subtotal
  const expressRemaining = Math.max(0, expressConfig.minCollectiveOrderValue - projectedExpressPool)

  const applyCoupon = () => {
    const res = validateCoupon(couponInput, subtotal, cart[0].restaurantId)
    if (res.valid) {
      setAppliedCouponCode(couponInput)
      setCouponFeedback({ ok: true, text: res.message })
    } else {
      setAppliedCouponCode('')
      setCouponFeedback({ ok: false, text: res.message })
      setCouponShake((k) => k + 1)
    }
  }

  const finalizeSandboxPayment = (outcome: 'SUCCESS' | 'FAILED') => {
    setProcessing(true)
    setErrorMsg(null)
    window.setTimeout(() => {
      if (outcome === 'FAILED') {
        setProcessing(false)
        setSandboxModalOpen(false)
        setErrorMsg('Sandbox payment declined. No order was created and no amount was charged. Please retry.')
        return
      }
      const ref =
        paymentMethod === 'COD'
          ? `COD-${Date.now().toString().slice(-6)}`
          : `rzp_test_${Math.random().toString(36).slice(2, 10).toUpperCase()}`
      const res = placeOrder({
        deliveryMode: mode,
        slotId,
        deliveryDate,
        collectionPoint,
        paymentMethod,
        paymentStatus: paymentMethod === 'COD' ? 'PENDING' : 'PAID_SANDBOX',
        paymentReference: ref,
        couponCode: couponEval.valid ? appliedCouponCode : undefined,
        note: note.trim() || undefined,
      })
      setProcessing(false)
      setSandboxModalOpen(false)
      if (res.ok && res.order) {
        setPaymentSuccess(true)
        const newOrderId = res.order.id
        window.setTimeout(() => {
          setPaymentSuccess(false)
          onOrderCreated(newOrderId)
        }, 1150)
      } else {
        setErrorMsg(res.error ?? 'Could not create order.')
      }
    }, 650)
  }

  return (
    <div className="wolfy-page">
      <button
        type="button"
        onClick={() => onNavigate('restaurants')}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#17233D] hover:text-[#FC8019]"
      >
        <ArrowLeft className="h-4 w-4" /> Continue Browsing
      </button>

      <div className="wolfy-page-header">
        <div>
          <span className="wolfy-kicker">Transparent Sandbox Checkout</span>
          <h1 className="wolfy-page-title mt-1">Checkout</h1>
          <p className="mt-1 text-sm text-slate-600">
            Ordering from <strong className="text-[#17233D]">{cart[0].restaurantName}</strong> to{' '}
            <strong className="text-[#17233D]">{college.name}</strong>
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
          <ShieldCheck className="h-3.5 w-3.5" /> Razorpay Test Mode / Sandbox
        </span>
      </div>

      {errorMsg && (
        <div className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Delivery Options + Payment */}
        <div className="space-y-5 lg:col-span-7">
          {/* Option A vs Option B */}
          <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
            <h2 className="font-display text-base font-bold text-[#17233D]">1. Choose Delivery Option</h2>
            <p className="mt-0.5 text-xs text-slate-500">All charges are displayed transparently before payment.</p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode('SCHEDULED')}
                className={`rounded-2xl border-2 p-4 text-left transition ${
                  mode === 'SCHEDULED'
                    ? 'border-[#FC8019] bg-[#FFF9F3]'
                    : 'border-[#ECE6DE] bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#17233D]">
                    <Truck className="h-4 w-4 text-[#FC8019]" /> Scheduled Campus
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                    ₹{scheduledFee}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Lowest fee via collective batch. Join other {college.campusCode} students!
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('EXPRESS')}
                disabled={!expressConfig.enabled}
                className={`rounded-2xl border-2 p-4 text-left transition ${
                  mode === 'EXPRESS'
                    ? 'border-[#17233D] bg-slate-50'
                    : 'border-[#ECE6DE] bg-white hover:border-slate-300'
                } disabled:opacity-50`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#17233D]">
                    <Zap className="h-4 w-4 text-[#FC8019]" /> Express Delivery
                  </span>
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    +₹{expressConfig.additionalFee}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Outside slot hours · ETA {expressConfig.estimatedTimeRange} · ₹{expressConfig.minCollectiveOrderValue.toLocaleString('en-IN')} collective min.
                </p>
              </button>
            </div>

            {mode === 'SCHEDULED' ? (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-[#17233D]">Delivery Date</span>
                  <input
                    type="date"
                    value={deliveryDate}
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/50 px-3 py-2.5 text-sm font-medium text-[#17233D]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-[#17233D]">Scheduled Slot</span>
                  <select
                    value={slotId}
                    onChange={(e) => setSlotId(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/50 px-3 py-2.5 text-sm font-medium text-[#17233D]"
                  >
                    {deliverySlots.filter((s) => s.enabled).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.windowLabel}) · Cutoff {s.cutoffLabel}
                      </option>
                    ))}
                  </select>
                </label>
                {matchingBatch && (
                  <div className="rounded-xl border border-[#FCD5B5] bg-[#FFF1E6]/60 p-3 text-xs text-[#17233D] sm:col-span-2">
                    <strong>Batch Preview:</strong> {matchingBatch.participants.length}/{matchingBatch.minParticipants} unique students currently joined {matchingBatch.slotName}.{' '}
                    {matchingBatch.participants.length >= matchingBatch.minParticipants
                      ? 'Threshold already reached — your order will confirm!'
                      : 'Adding your order pushes the campus batch closer to confirmation!'}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-slate-700">
                <p className="flex items-center gap-1.5 font-bold text-[#17233D]">
                  <Info className="h-4 w-4 text-[#FC8019]" /> Express Collective Pool Breakdown
                </p>
                <p className="mt-1">
                  Additional Express Fee: <strong>₹{expressConfig.additionalFee}</strong> (₹{expressConfig.additionalFee - scheduledFee} more than Scheduled ₹{scheduledFee}).
                </p>
                <p className="mt-1">
                  With your ₹{subtotal} cart, collective pool reaches <strong>₹{projectedExpressPool.toLocaleString('en-IN')} / ₹{expressConfig.minCollectiveOrderValue.toLocaleString('en-IN')}</strong>{' '}
                  {expressRemaining === 0 ? (
                    <span className="font-bold text-emerald-700">✓ Eligible for Express dispatch!</span>
                  ) : (
                    <span className="font-bold text-amber-800">(₹{expressRemaining} more needed from peers or your cart)</span>
                  )}
                </p>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1.5 flex items-center gap-1 text-xs font-bold text-[#17233D]">
                  <MapPin className="h-3.5 w-3.5 text-[#FC8019]" /> Campus Collection Point
                </span>
                <input
                  value={collectionPoint}
                  onChange={(e) => setCollectionPoint(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/50 px-3 py-2.5 text-sm text-[#17233D]"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-bold text-[#17233D]">Delivery Note (Optional)</span>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Extra raita, no cutlery please..."
                  className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/50 px-3 py-2.5 text-sm text-[#17233D]"
                />
              </label>
            </div>
          </div>

          {/* Payment Method */}
          <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
            <h2 className="font-display text-base font-bold text-[#17233D]">2. Payment Method (Sandbox)</h2>
            <p className="mt-0.5 text-xs text-slate-500">No real money is charged. Demonstrates Razorpay test-mode verification.</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { id: 'UPI' as PaymentMethod, label: 'UPI', icon: Smartphone },
                { id: 'CARD' as PaymentMethod, label: 'Cards', icon: CreditCard },
                { id: 'NET_BANKING' as PaymentMethod, label: 'Net Banking', icon: Landmark },
                { id: 'COD' as PaymentMethod, label: 'Cash on Pickup', icon: Wallet },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-3 py-3 text-xs font-bold transition ${
                    paymentMethod === id
                      ? 'border-[#FC8019] bg-[#FFF1E6] text-[#D9660A]'
                      : 'border-[#ECE6DE] bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-sm">
            <h2 className="font-display text-base font-bold text-[#17233D]">Order Summary</h2>
            <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.menuItemId} className="flex items-center justify-between gap-2 text-sm">
                  <div className="flex min-w-0 items-center gap-2">
                    <VegIndicator veg={item.veg} />
                    <span className="truncate font-medium text-[#17233D]">
                      {item.name} × {item.quantity}
                    </span>
                  </div>
                  <span className="shrink-0 font-bold text-[#17233D]">₹{item.price * item.quantity}</span>
                </div>
              ))}
            </div>

            {/* Coupon */}
            <div className="border-t border-slate-100 pt-3">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#FC8019]" />
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon code (WOLFY50)"
                    className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/60 py-2 pl-8 pr-3 text-xs font-bold uppercase"
                  />
                </div>
                <button
                  type="button"
                  onClick={applyCoupon}
                  className="rounded-xl bg-[#17233D] px-4 py-2 text-xs font-bold text-white hover:bg-[#223254]"
                >
                  Apply
                </button>
              </div>
              {(couponFeedback || couponEval.message) && (
                <p
                  key={couponShake}
                  className={`mt-1.5 text-xs font-medium ${
                    (couponFeedback?.ok ?? couponEval.valid) ? 'text-emerald-700 wolfy-pop' : 'text-red-600 wolfy-shake'
                  }`}
                >
                  {couponFeedback?.text ?? couponEval.message}
                </p>
              )}
              {!isVerified && (
                <p className="mt-1.5 text-[11px] text-amber-700">
                  Tip: Sign in as the verified demo student (<code>student@iiitt.ac.in</code>) to unlock student coupons & ₹{slot.verifiedDeliveryFee} delivery!
                </p>
              )}
            </div>

            {/* Bill */}
            <div className="space-y-2 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Item Subtotal</span>
                <span className="font-semibold text-[#17233D]">₹{subtotal}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Taxes & Packaging (5%)</span>
                <span className="font-semibold text-[#17233D]">₹{tax}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{mode === 'EXPRESS' ? 'Express Delivery Fee' : `Scheduled Delivery${isVerified ? ' (Verified)' : ''}`}</span>
                <span className={`font-semibold ${deliveryFee === 0 ? 'text-emerald-600' : 'text-[#17233D]'}`}>
                  {deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between font-semibold text-emerald-700">
                  <span>Coupon Discount ({appliedCouponCode})</span>
                  <span>−₹{discount}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#ECE6DE] pt-3 text-lg font-extrabold text-[#17233D]">
                <span>To Pay</span>
                <AnimatedNumber value={total} prefix="₹" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null)
                setSandboxModalOpen(true)
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FC8019] px-5 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#E06B0A]"
            >
              <ShieldCheck className="h-4 w-4" />
              {paymentMethod === 'COD' ? `Confirm Order · ₹${total}` : `Pay ₹${total} (Sandbox)`}
            </button>
            <p className="text-center text-[11px] text-slate-400">
              Clearly labelled prototype sandbox checkout. Orders only confirm after verified payment & batch threshold.
            </p>
          </div>
        </div>
      </div>

      {/* Payment Confirmation Celebration Overlay */}
      {paymentSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17233D]/60 p-4 backdrop-blur-[2px]">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.28, ease: WOLFY_EASE }}
            className="relative flex w-full max-w-sm flex-col items-center rounded-3xl bg-white p-8 text-center shadow-2xl"
          >
            <CelebrationBurst active={true} />
            <AnimatedCheckmark size={64} stroke="#0F8A5F" />
            <h3 className="font-display mt-4 text-xl font-extrabold text-[#17233D]">
              Payment Confirmed!
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Sandbox order placed — redirecting to live tracking...
            </p>
          </motion.div>
        </div>
      )}

      {/* Sandbox Razorpay Modal */}
      {sandboxModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17233D]/60 p-4 backdrop-blur-[2px]">
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.24, ease: WOLFY_EASE }}
            className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-[#17233D] px-6 py-4 text-white">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#FC8019]">
                  Sandbox Payment Gateway
                </p>
                <h3 className="font-display text-lg font-bold">WOLFY Test Checkout</h3>
              </div>
              <button
                type="button"
                disabled={processing}
                onClick={() => setSandboxModalOpen(false)}
                className="rounded-lg p-1 text-slate-300 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div className="flex items-center justify-between rounded-xl bg-[#FFF9F3] p-4">
                <span className="text-sm text-slate-600">Amount Payable ({paymentMethod})</span>
                <span className="font-display text-2xl font-extrabold text-[#17233D]">₹{total}</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-500">
                This is a simulated <strong>Razorpay test-mode</strong> verification flow. No real bank account or card is charged. Choose an outcome below to test payment success or failure handling:
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => finalizeSandboxPayment('SUCCESS')}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {paymentMethod === 'COD' ? 'Confirm COD Order' : 'Simulate Successful Payment'}
                </button>
                {paymentMethod !== 'COD' && (
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => finalizeSandboxPayment('FAILED')}
                    className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                  >
                    Simulate Payment Failure
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
