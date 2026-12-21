import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { FoodImage } from '../ui/FoodImage'
import { AnimatedNumber, WOLFY_EASE } from '../ui/MotionPrimitives'
import { VegIndicator } from '../ui/StatusBadge'
import type { RouteView } from '../../types/app'

export function CartDrawer({ onNavigate }: { onNavigate: (view: RouteView) => void }) {
  const open = useWolfyStore((s) => s.cartDrawerOpen)
  const setOpen = useWolfyStore((s) => s.setCartDrawerOpen)
  const cart = useWolfyStore((s) => s.cart)
  const updateCartQty = useWolfyStore((s) => s.updateCartQty)
  const removeFromCart = useWolfyStore((s) => s.removeFromCart)
  const clearCart = useWolfyStore((s) => s.clearCart)
  const appliedCouponCode = useWolfyStore((s) => s.appliedCouponCode)
  const setAppliedCouponCode = useWolfyStore((s) => s.setAppliedCouponCode)
  const validateCoupon = useWolfyStore((s) => s.validateCoupon)
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const deliverySlots = useWolfyStore((s) => s.deliverySlots)
  const demoUser = useWolfyStore((s) => s.currentDemoUser)

  const [couponInput, setCouponInput] = useState(appliedCouponCode)
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [shakeKey, setShakeKey] = useState(0)

  const subtotal = cart.reduce((acc, i) => acc + i.price * i.quantity, 0)
  const tax = Math.round(subtotal * 0.05)
  const college = colleges.find((c) => c.id === selectedCollegeId)
  const dinnerSlot = deliverySlots.find((s) => s.name === 'Dinner') ?? deliverySlots[0]
  const isVerified = Boolean(demoUser?.collegeVerified) && college?.approvalStatus === 'APPROVED'
  const restaurantId = cart[0]?.restaurantId

  const couponEval = appliedCouponCode
    ? validateCoupon(appliedCouponCode, subtotal, restaurantId)
    : { valid: false, discount: 0, freeDelivery: false, message: '' }

  const deliveryFee =
    cart.length === 0 ? 0 : couponEval.freeDelivery ? 0 : isVerified ? dinnerSlot.verifiedDeliveryFee : dinnerSlot.deliveryFee
  const discount = couponEval.valid ? couponEval.discount : 0
  const total = Math.max(0, subtotal + tax + deliveryFee - discount)

  const handleApplyCoupon = () => {
    const res = validateCoupon(couponInput, subtotal, restaurantId)
    if (res.valid) {
      setAppliedCouponCode(couponInput)
      setCouponMsg({ ok: true, text: res.message })
    } else {
      setAppliedCouponCode('')
      setCouponMsg({ ok: false, text: res.message })
      setShakeKey((k) => k + 1)
    }
  }

  return (
    <AnimatePresence>
    {open && (
    <div className="fixed inset-0 z-50 flex justify-end">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="absolute inset-0 bg-[#17233D]/50 backdrop-blur-[2px]"
        onClick={() => setOpen(false)}
      />
      <motion.aside
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.28, ease: WOLFY_EASE }}
        className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ECE6DE] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#FC8019]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#17233D]">Your Campus Cart</h2>
              {cart[0] && <p className="text-xs text-slate-500">{cart[0].restaurantName}</p>}
            </div>
          </div>
          <div className="flex items-center gap-1">
            {cart.length > 0 && (
              <button
                type="button"
                onClick={clearCart}
                className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close cart"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFF1E6] text-[#FC8019]">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <h3 className="text-base font-bold text-[#17233D]">Your cart is empty</h3>
              <p className="mt-1 max-w-xs text-sm text-slate-500">
                Add meals from your favourite restaurants and join today&apos;s campus delivery batch!
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onNavigate('restaurants')
                }}
                className="mt-5 rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#E06B0A]"
              >
                Explore Restaurants
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.menuItemId}
                    className="flex items-center gap-3 rounded-xl border border-[#ECE6DE] bg-[#FFF9F3]/60 p-3"
                  >
                    <FoodImage
                      src={item.image}
                      fallback={item.fallbackImage}
                      alt={item.name}
                      className="h-14 w-14 shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <VegIndicator veg={item.veg} />
                        <p className="truncate text-sm font-semibold text-[#17233D]">{item.name}</p>
                      </div>
                      <p className="mt-0.5 text-xs font-bold text-slate-700">₹{item.price * item.quantity}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center rounded-lg border border-[#E5DDD2] bg-white">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.menuItemId, -1)}
                          aria-label="Decrease quantity"
                          className="flex h-7 w-7 items-center justify-center text-[#17233D] hover:bg-slate-50"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[20px] text-center text-xs font-bold text-[#17233D]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.menuItemId, 1)}
                          aria-label="Increase quantity"
                          className="flex h-7 w-7 items-center justify-center text-[#FC8019] hover:bg-[#FFF1E6]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.menuItemId)}
                        aria-label={`Remove ${item.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon box */}
              <div className="rounded-xl border border-dashed border-[#E5DDD2] bg-slate-50/70 p-3">
                <label className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#17233D]">
                  <Tag className="h-3.5 w-3.5 text-[#FC8019]" /> Apply Campus Coupon
                </label>
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="e.g. WOLFY50, CAMPUS10"
                    className="flex-1 rounded-lg border border-[#E5DDD2] bg-white px-3 py-2 text-xs font-semibold uppercase tracking-wide text-[#17233D]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="rounded-lg bg-[#17233D] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#223254]"
                  >
                    Apply
                  </button>
                </div>
                {(couponMsg || couponEval.message) && (
                  <p
                    key={shakeKey}
                    className={`mt-2 text-xs font-medium ${
                      (couponMsg?.ok ?? couponEval.valid) ? 'text-emerald-700 wolfy-pop' : 'text-red-600 wolfy-shake'
                    }`}
                  >
                    {couponMsg?.text ?? couponEval.message}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    onNavigate('offers')
                  }}
                  className="mt-2 text-[11px] font-bold text-[#FC8019] hover:underline"
                >
                  View all student offers →
                </button>
              </div>

              {/* Bill Summary */}
              <div className="space-y-2 rounded-xl border border-[#ECE6DE] bg-white p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Item Subtotal</span>
                  <span className="font-semibold text-[#17233D]">₹{subtotal}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Taxes & Packaging (5%)</span>
                  <span className="font-semibold text-[#17233D]">₹{tax}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Scheduled Delivery Fee {isVerified ? '(Verified)' : ''}</span>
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
                <div className="flex justify-between border-t border-[#ECE6DE] pt-2.5 text-base font-extrabold text-[#17233D]">
                  <span>Estimated Total</span>
                  <AnimatedNumber value={total} prefix="₹" />
                </div>
                <p className="text-[11px] text-slate-400">
                  Final delivery slot (Scheduled vs Express) & transparent fee breakdown shown before payment.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {cart.length > 0 && (
          <div className="border-t border-[#ECE6DE] bg-white p-4">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                onNavigate('checkout')
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FC8019] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E06B0A]"
            >
              Proceed to Checkout · ₹{total} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </motion.aside>
    </div>
    )}
    </AnimatePresence>
  )
}
