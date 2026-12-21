import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { OrderStatusBadge } from '../ui/StatusBadge'
import { CelebrationBurst, WOLFY_EASE } from '../ui/MotionPrimitives'
import type { OrderStatus, RouteView } from '../../types/app'

const TRACKING_STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: 'PLACED', label: 'Order Placed' },
  { status: 'CONFIRMED', label: 'Confirmed' },
  { status: 'PREPARING', label: 'Preparing' },
  { status: 'DISPATCHED', label: 'Dispatched' },
  { status: 'ARRIVED_AT_CAMPUS', label: 'Arrived at Campus' },
  { status: 'READY_FOR_COLLECTION', label: 'Ready for Collection' },
  { status: 'COMPLETED', label: 'Completed' },
]

export function OrdersPage({
  selectedOrderId,
  onSelectOrder,
  onNavigate,
}: {
  selectedOrderId: string | null
  onSelectOrder: (id: string) => void
  onNavigate: (view: RouteView) => void
}) {
  const orders = useWolfyStore((s) => s.orders)
  const reorderItems = useWolfyStore((s) => s.reorderItems)
  const advanceOrderStatus = useWolfyStore((s) => s.advanceOrderStatus)
  const cancelOrderWithRefund = useWolfyStore((s) => s.cancelOrderWithRefund)

  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL')

  const filtered = orders.filter((o) => {
    if (filter === 'ACTIVE') return !['COMPLETED', 'CANCELLED'].includes(o.status)
    if (filter === 'COMPLETED') return ['COMPLETED', 'CANCELLED'].includes(o.status)
    return true
  })

  const activeOrder =
    orders.find((o) => o.id === selectedOrderId) ?? filtered[0] ?? orders[0] ?? null

  const activeStepIdx = activeOrder
    ? TRACKING_STEPS.findIndex((s) => s.status === activeOrder.status)
    : -1

  // Trigger brief celebration ONLY when active order transitions to COMPLETED
  const prevStatusRef = useRef(activeOrder?.status)
  const [completedCelebrate, setCompletedCelebrate] = useState(false)
  useEffect(() => {
    if (
      prevStatusRef.current &&
      prevStatusRef.current !== 'COMPLETED' &&
      activeOrder?.status === 'COMPLETED'
    ) {
      setCompletedCelebrate(true)
      const id = window.setTimeout(() => setCompletedCelebrate(false), 1200)
      prevStatusRef.current = activeOrder?.status
      return () => window.clearTimeout(id)
    }
    prevStatusRef.current = activeOrder?.status
  }, [activeOrder?.status])

  const nextDemoStep =
    activeOrder && activeStepIdx >= 0 && activeStepIdx < TRACKING_STEPS.length - 1
      ? TRACKING_STEPS[activeStepIdx + 1]
      : null

  return (
    <div className="wolfy-page">
      <div className="wolfy-page-header">
        <div>
          <span className="wolfy-kicker">Live Order Tracking</span>
          <h1 className="wolfy-page-title mt-1">My Orders</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track individual meals inside collective campus batches and view your pickup PIN.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(['ALL', 'ACTIVE', 'COMPLETED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`wolfy-chip h-9 ${filter === tab ? 'wolfy-chip-active' : ''}`}
            >
              {tab === 'ALL' ? `All (${orders.length})` : tab === 'ACTIVE' ? 'Active' : 'Past'}
            </button>
          ))}
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#E5DDD2] bg-white p-14 text-center">
          <Package className="mx-auto h-10 w-10 text-[#FC8019]" />
          <h2 className="mt-3 text-lg font-bold text-[#17233D]">No orders yet</h2>
          <p className="mt-1 text-sm text-slate-500">Place your first campus batch order to track it live here.</p>
          <button
            type="button"
            onClick={() => onNavigate('restaurants')}
            className="mt-5 rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white"
          >
            Explore Restaurants
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left list */}
          <div className="space-y-3 lg:col-span-5">
            {filtered.map((order) => {
              const selected = activeOrder?.id === order.id
              return (
                <button
                  key={order.id}
                  type="button"
                  onClick={() => onSelectOrder(order.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    selected
                      ? 'border-[#FC8019] bg-[#FFF9F3] shadow-sm'
                      : 'border-[#ECE6DE] bg-white hover:border-[#FC8019]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#FC8019]">{order.orderCode}</p>
                      <h3 className="mt-0.5 text-sm font-bold text-[#17233D]">{order.restaurantName}</h3>
                    </div>
                    <OrderStatusBadge status={order.status} />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {order.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                    <span className="font-medium text-slate-500">
                      {order.slotName} · {order.deliveryDate}
                    </span>
                    <span className="font-extrabold text-[#17233D]">₹{order.total}</span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Right detail & timeline */}
          {activeOrder && (
            <div className="space-y-5 lg:col-span-7">
              <div className="rounded-3xl border border-[#ECE6DE] bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#17233D] px-2.5 py-1 text-xs font-bold text-white">
                        {activeOrder.orderCode}
                      </span>
                      <OrderStatusBadge status={activeOrder.status} />
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                        {activeOrder.isSandbox ? 'Sandbox Demo' : 'Live'}
                      </span>
                    </div>
                    <h2 className="font-display mt-2.5 text-2xl font-extrabold text-[#17233D]">
                      {activeOrder.restaurantName}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Batch ID: <strong className="text-[#17233D]">{activeOrder.batchId}</strong> · {activeOrder.collegeName}
                    </p>
                  </div>

                  {/* Pickup Code / QR Card */}
                  <motion.div
                    key={activeOrder.pickupCode}
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, ease: WOLFY_EASE }}
                    className="relative flex items-center gap-3 rounded-2xl border border-[#FCD5B5] bg-[#FFF1E6] px-4 py-3"
                  >
                    <CelebrationBurst active={completedCelebrate} />
                    <QrCode className="h-9 w-9 text-[#17233D]" />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#D9660A]">Pickup PIN</p>
                      <p className="font-mono text-2xl font-extrabold tracking-widest text-[#17233D]">
                        {activeOrder.pickupCode}
                      </p>
                    </div>
                  </motion.div>
                </div>

                {/* Key Info */}
                <div className="grid grid-cols-2 gap-3 border-b border-slate-100 py-4 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-slate-400">Delivery Slot</span>
                    <p className="mt-0.5 font-bold text-[#17233D]">{activeOrder.slotName}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Expected Arrival</span>
                    <p className="mt-0.5 inline-flex items-center gap-1 font-bold text-[#17233D]">
                      <Clock className="h-3.5 w-3.5 text-[#FC8019]" /> {activeOrder.expectedArrival}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-slate-400">Collection Point</span>
                    <p className="mt-0.5 inline-flex items-center gap-1 font-bold text-[#17233D]">
                      <MapPin className="h-3.5 w-3.5 text-[#FC8019]" /> {activeOrder.collectionPoint}
                    </p>
                  </div>
                </div>

                {/* Visual Order Timeline */}
                <div className="py-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#17233D]">Delivery Timeline</h3>
                    {nextDemoStep && activeOrder.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={() =>
                          advanceOrderStatus(
                            activeOrder.id,
                            nextDemoStep.status,
                            `Simulated demo update to ${nextDemoStep.label}`,
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#FFF1E6] px-3 py-1.5 text-[11px] font-bold text-[#D9660A] transition hover:bg-[#FC8019] hover:text-white"
                      >
                        <Truck className="h-3.5 w-3.5" /> Simulate: {nextDemoStep.label}
                      </button>
                    )}
                  </div>

                  {activeOrder.status === 'CANCELLED' ? (
                    <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                      <XCircle className="h-6 w-6 shrink-0" />
                      <div>
                        <p className="font-bold">Order Cancelled</p>
                        <p className="text-xs">
                          Payment status: <strong>{activeOrder.paymentStatus}</strong>
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {TRACKING_STEPS.map((step, idx) => {
                        const completed = idx <= activeStepIdx
                        const current = idx === activeStepIdx
                        const log = activeOrder.timeline.find((t) => t.status === step.status)
                        return (
                          <div key={step.status} className="flex items-start gap-3">
                            <div className="flex flex-col items-center">
                              <div
                                className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors ${
                                  current
                                    ? 'wolfy-pulse-ring border-[#FC8019] bg-[#FC8019] text-white'
                                    : completed
                                      ? 'wolfy-pop border-emerald-600 bg-emerald-600 text-white'
                                      : 'border-slate-200 bg-white text-slate-300'
                                }`}
                              >
                                {completed ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                              </div>
                              {idx < TRACKING_STEPS.length - 1 && (
                                <div className={`my-0.5 h-5 w-0.5 ${idx < activeStepIdx ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                              )}
                            </div>
                            <div className="flex-1 pt-0.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className={`text-sm font-bold ${completed ? 'text-[#17233D]' : 'text-slate-400'}`}>
                                  {step.label}
                                </p>
                                {log && (
                                  <span className="text-[11px] text-slate-400">
                                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                )}
                              </div>
                              {log?.note && <p className="text-xs text-slate-500">{log.note}</p>}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* Items & Payment */}
                <div className="rounded-2xl border border-[#ECE6DE] bg-[#FFF9F3] p-4 text-sm">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Ordered Items</h4>
                  <div className="space-y-1.5">
                    {activeOrder.items.map((item) => (
                      <div key={item.menuItemId} className="flex justify-between text-xs font-medium text-[#17233D]">
                        <span>{item.name} × {item.quantity}</span>
                        <span className="font-bold">₹{item.price * item.quantity}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 space-y-1 border-t border-[#E5DDD2] pt-2.5 text-xs text-slate-600">
                    <div className="flex justify-between"><span>Subtotal</span><span>₹{activeOrder.subtotal}</span></div>
                    <div className="flex justify-between"><span>Tax</span><span>₹{activeOrder.tax}</span></div>
                    <div className="flex justify-between"><span>Delivery Fee</span><span>{activeOrder.deliveryFee === 0 ? 'FREE' : `₹${activeOrder.deliveryFee}`}</span></div>
                    {activeOrder.discount > 0 && (
                      <div className="flex justify-between text-emerald-700"><span>Discount ({activeOrder.couponCode})</span><span>−₹{activeOrder.discount}</span></div>
                    )}
                    <div className="flex justify-between pt-1 text-sm font-extrabold text-[#17233D]"><span>Total Paid</span><span>₹{activeOrder.total}</span></div>
                  </div>
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    {activeOrder.paymentMethod} · {activeOrder.paymentStatus} · Ref: {activeOrder.paymentReference}
                  </p>
                </div>

                {/* Actions */}
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => reorderItems(activeOrder)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#E06B0A]"
                  >
                    <RotateCcw className="h-4 w-4" /> Reorder Items
                  </button>
                  {['PLACED', 'CONFIRMED'].includes(activeOrder.status) && (
                    <button
                      type="button"
                      onClick={() => cancelOrderWithRefund(activeOrder.id)}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      Cancel & Refund (Sandbox)
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
