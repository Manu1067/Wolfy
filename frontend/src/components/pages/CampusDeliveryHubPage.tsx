import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Coffee,
  Cookie,
  Info,
  MapPin,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Sunrise,
  TrendingUp,
  UserPlus,
  Users,
  UtensilsCrossed,
  Zap,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { CountdownTimer } from '../ui/CountdownTimer'
import { BatchStatusBadge } from '../ui/StatusBadge'
import { AnimatedNumber, CelebrationBurst } from '../ui/MotionPrimitives'
import type { BatchStatus, RouteView } from '../../types/app'

const LIFECYCLE: BatchStatus[] = [
  'COLLECTING_ORDERS',
  'THRESHOLD_REACHED',
  'CONFIRMED',
  'ORDERS_CLOSED',
  'PREPARING',
  'DISPATCHED',
  'ARRIVED_AT_CAMPUS',
  'READY_FOR_COLLECTION',
  'COMPLETED',
]

export function CampusDeliveryHubPage({ onNavigate }: { onNavigate: (view: RouteView) => void }) {
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const setSelectedCollege = useWolfyStore((s) => s.setSelectedCollege)
  const batches = useWolfyStore((s) => s.batches)
  const deliverySlots = useWolfyStore((s) => s.deliverySlots)
  const expressConfig = useWolfyStore((s) => s.expressConfig)
  const expressRequests = useWolfyStore((s) => s.expressRequests)
  const simulatePeerJoinBatch = useWolfyStore((s) => s.simulatePeerJoinBatch)
  const advanceBatchStatus = useWolfyStore((s) => s.advanceBatchStatus)
  const joinExpressPool = useWolfyStore((s) => s.joinExpressPool)
  const resetDemoData = useWolfyStore((s) => s.resetDemoData)
  const showToast = useWolfyStore((s) => s.showToast)

  const college = colleges.find((c) => c.id === selectedCollegeId) ?? colleges[0]
  const collegeBatches = batches.filter((b) => b.collegeId === college.id && b.mode === 'SCHEDULED')
  const heroBatch = collegeBatches.find((b) => b.slotName === 'Dinner') ?? collegeBatches[0]
  const expressPool = expressRequests.find((r) => r.collegeId === college.id)

  const [expressAmount, setExpressAmount] = useState(400)

  const joined = heroBatch?.participants.length ?? 0
  const minReq = heroBatch?.minParticipants ?? college.minParticipants
  const needed = Math.max(0, minReq - joined)
  const pct = Math.min(100, Math.round((joined / Math.max(1, minReq)) * 100))

  // Trigger brief celebration ONLY when live batch transitions to threshold met
  const prevNeededRef = useRef(needed)
  const [showCelebrate, setShowCelebrate] = useState(false)
  useEffect(() => {
    if (prevNeededRef.current > 0 && needed === 0) {
      setShowCelebrate(true)
      const id = window.setTimeout(() => setShowCelebrate(false), 1250)
      prevNeededRef.current = needed
      return () => window.clearTimeout(id)
    }
    prevNeededRef.current = needed
  }, [needed])

  const nextBatchStatus = (status: BatchStatus): BatchStatus | null => {
    const idx = LIFECYCLE.indexOf(status)
    return idx >= 0 && idx < LIFECYCLE.length - 1 ? LIFECYCLE[idx + 1] : null
  }

  return (
    <div className="wolfy-page">
      {/* Header */}
      <div className="wolfy-page-header">
        <div>
          <span className="wolfy-kicker">
            <Users className="h-3.5 w-3.5" /> Live Campus Order Pooling
          </span>
          <h1 className="wolfy-page-title mt-1">Campus Delivery Hub</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track real-time collective batches, unique student participation, cutoffs, and Express pool requests.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={college.id}
            onChange={(e) => setSelectedCollege(e.target.value)}
            className="wolfy-select w-auto min-w-[210px]"
          >
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.approvalStatus === 'APPROVED' ? 'Active' : 'Pending'})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={resetDemoData}
            className="wolfy-btn-secondary"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Reset Demo (14/20)
          </button>
        </div>
      </div>

      {/* Featured Batch Hero Card */}
      {heroBatch ? (
        <section className="overflow-hidden rounded-3xl border border-[#ECE6DE] bg-white shadow-sm">
          <div className="bg-[#17233D] p-6 text-white sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#FC8019] px-3 py-0.5 text-[11px] font-bold">
                    {college.name}
                  </span>
                  <BatchStatusBadge status={heroBatch.status} />
                </div>
                <h2 className="font-display mt-3 text-2xl font-extrabold sm:text-3xl">
                  {heroBatch.slotName} Campus Delivery · {heroBatch.windowLabel}
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#FC8019]" /> {heroBatch.collectionPoint}
                  </span>
                  <span>Date: {heroBatch.deliveryDate}</span>
                  <span>Total pool value: <strong className="text-white">₹{heroBatch.totalOrderValue.toLocaleString('en-IN')}</strong></span>
                </p>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-right backdrop-blur-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-200">Order Cutoff Countdown</p>
                <CountdownTimer targetIso={heroBatch.cutoffIso} className="mt-1 text-lg font-extrabold text-white" />
              </div>
            </div>

            {/* Big Progress Meter */}
            <div className="relative mt-7 rounded-2xl bg-white/10 p-5 backdrop-blur-sm">
              <CelebrationBurst active={showCelebrate} />
              <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="font-display text-4xl font-extrabold tabular-nums text-white">
                    <AnimatedNumber value={joined} />
                  </span>
                  <span className="font-display text-2xl font-bold text-slate-300"> / {minReq}</span>
                  <span className="ml-2 text-sm font-semibold text-slate-200">unique students joined</span>
                </div>
                <span
                  key={needed === 0 ? 'met' : 'collecting'}
                  className={`wolfy-pop rounded-full px-3.5 py-1 text-xs font-extrabold ${needed > 0 ? 'bg-[#FC8019] text-white' : 'bg-emerald-500 text-white'}`}
                >
                  {needed > 0 ? `${needed} more students needed!` : 'Minimum threshold reached!'}
                </span>
              </div>
              <div className="h-4 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className={`wolfy-progress-shimmer h-full rounded-full transition-all duration-500 ${needed === 0 ? 'bg-emerald-400' : 'bg-[#FC8019]'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-2.5 text-[11px] text-slate-300">
                Strict unique-student counting: placing multiple orders from the same account counts once. Only valid/paid orders count toward the threshold.
              </p>
            </div>

            {/* Actions */}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('restaurants')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#E06B0A]"
              >
                <UtensilsCrossed className="h-4 w-4" /> Order & Join Batch <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = simulatePeerJoinBatch(heroBatch.id)
                  showToast(res.message)
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/20"
              >
                <UserPlus className="h-4 w-4 text-[#FC8019]" /> Simulate Peer Join (+1 Demo Student)
              </button>
              {nextBatchStatus(heroBatch.status) && (
                <button
                  type="button"
                  onClick={() => {
                    const next = nextBatchStatus(heroBatch.status)!
                    advanceBatchStatus(heroBatch.id, next)
                    showToast(`Batch moved to ${next.replace(/_/g, ' ')}`)
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-4 py-3 text-xs font-bold text-emerald-100 transition hover:bg-emerald-500/35"
                >
                  <TrendingUp className="h-4 w-4" /> Advance to: {nextBatchStatus(heroBatch.status)!.replace(/_/g, ' ')}
                </button>
              )}
            </div>
          </div>

          {/* Pipeline + Policy */}
          <div className="p-6 sm:p-8">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Batch Status Lifecycle
            </h3>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
              {LIFECYCLE.map((st, idx) => {
                const currentIdx = LIFECYCLE.indexOf(heroBatch.status)
                const done = idx <= currentIdx
                const active = st === heroBatch.status
                return (
                  <span
                    key={st}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
                      active
                        ? 'wolfy-pulse-ring border-[#FC8019] bg-[#FC8019] text-white'
                        : done
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                    }`}
                  >
                    {done && <CheckCircle2 className="h-3 w-3" />}
                    {st.replace(/_/g, ' ')}
                  </span>
                )
              })}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="rounded-2xl border border-[#ECE6DE] bg-[#FFF9F3] p-4 lg:col-span-5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-[#17233D]">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" /> Threshold & Refund Guarantee
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{heroBatch.autoRefundPolicy}</p>
              </div>
              <div className="rounded-2xl border border-[#ECE6DE] bg-white p-4 lg:col-span-7">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#17233D]">
                    Privacy-Protected Batch Participation Summary
                  </p>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    Aggregates Only
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] p-3">
                    <p className="text-[11px] font-medium text-slate-500">Unique Students</p>
                    <p className="font-display mt-0.5 text-lg font-extrabold text-[#17233D]">
                      <AnimatedNumber value={heroBatch.participants.length} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] p-3">
                    <p className="text-[11px] font-medium text-slate-500">Confirmed Orders</p>
                    <p className="font-display mt-0.5 text-lg font-extrabold text-[#17233D]">
                      <AnimatedNumber value={heroBatch.participants.length} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] p-3">
                    <p className="text-[11px] font-medium text-slate-500">Aggregate Pool</p>
                    <p className="font-display mt-0.5 text-lg font-extrabold text-[#17233D]">
                      <AnimatedNumber value={heroBatch.totalOrderValue} prefix="₹" />
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] p-3">
                    <p className="text-[11px] font-medium text-slate-500">Remaining Needed</p>
                    <p className="font-display mt-0.5 text-lg font-extrabold text-[#FC8019]">
                      {needed === 0 ? '0 (Unlocked)' : `${needed} more`}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-[11px] text-slate-500">
                  Student names, individual order values, and personal details are never exposed publicly.
                </p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="rounded-3xl border border-dashed border-[#E5DDD2] bg-white p-12 text-center">
          <h2 className="text-lg font-bold text-[#17233D]">No active scheduled batch for {college.name}</h2>
          <p className="mt-1 text-sm text-slate-500">
            {college.approvalStatus !== 'APPROVED'
              ? 'This college is pending admin approval. Approve it in the Admin Console to activate batches.'
              : 'Place an order to open today’s first campus delivery batch!'}
          </p>
          <button
            type="button"
            onClick={() => onNavigate(college.approvalStatus !== 'APPROVED' ? 'admin' : 'restaurants')}
            className="mt-4 rounded-xl bg-[#FC8019] px-5 py-2.5 text-xs font-bold text-white"
          >
            {college.approvalStatus !== 'APPROVED' ? 'Review in Admin Console' : 'Start Batch'}
          </button>
        </div>
      )}

      {/* All Active Slots for Selected College */}
      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#17233D]">
              Scheduled Daily Delivery Slots
            </h2>
            <p className="text-xs text-slate-500">
              Choose a recurring campus slot to browse restaurants and join today&apos;s delivery window.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {deliverySlots.map((slot) => {
            const batch = collegeBatches.find((b) => b.slotId === slot.id)
            const slotJoined = batch?.participants.length ?? 0
            const slotPct = Math.min(100, Math.round((slotJoined / Math.max(1, slot.minParticipants)) * 100))
            const slotMeta =
              slot.name === 'Breakfast'
                ? { Icon: Sunrise, badgeBg: 'bg-amber-50 text-amber-600' }
                : slot.name === 'Lunch'
                  ? { Icon: Sun, badgeBg: 'bg-[#FFF3E8] text-[#FC8019]' }
                  : slot.name === 'Evening Snacks'
                    ? { Icon: Cookie, badgeBg: 'bg-orange-50 text-orange-600' }
                    : slot.name === 'Dinner'
                      ? { Icon: Moon, badgeBg: 'bg-indigo-50 text-indigo-600' }
                      : { Icon: Coffee, badgeBg: 'bg-slate-100 text-[#17233D]' }
            const SlotIcon = slotMeta.Icon

            return (
              <div
                key={slot.id}
                className="flex flex-col justify-between rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#FC8019]/40 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${slotMeta.badgeBg}`}
                      >
                        <SlotIcon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display truncate text-base font-bold text-[#17233D]">
                          {slot.name}
                        </h3>
                        <p className="text-xs font-semibold text-[#FC8019]">{slot.windowLabel}</p>
                      </div>
                    </div>
                  </div>

                  {batch && (
                    <div className="mt-3">
                      <BatchStatusBadge status={batch.status} />
                    </div>
                  )}

                  <div className="mt-3.5 space-y-1.5 rounded-xl bg-[#FFF9F3] p-3 text-xs text-slate-600">
                    <p className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-slate-400" /> Order Cutoff
                      </span>
                      <strong className="text-[#17233D]">{slot.cutoffLabel}</strong>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Verified Fee</span>
                      <span>
                        <strong className="text-emerald-700">₹{slot.verifiedDeliveryFee}</strong>{' '}
                        <span className="text-[11px] text-slate-400 line-through">₹{slot.deliveryFee}</span>
                      </span>
                    </p>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-[11px] font-bold text-[#17233D]">
                      <span>{slotJoined}/{slot.minParticipants} students</span>
                      <span className="text-[#FC8019]">{slotPct}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          slotJoined >= slot.minParticipants ? 'bg-emerald-500' : 'bg-[#FC8019]'
                        }`}
                        style={{ width: `${slotPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('restaurants')}
                  className="wolfy-btn-soft mt-5 w-full"
                >
                  Order for {slot.name}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* Express / On-Demand Delivery Section */}
      <section className="rounded-3xl border border-[#ECE6DE] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
              <Zap className="h-3.5 w-3.5 text-[#FC8019]" /> Express / On-Demand Delivery
            </span>
            <h2 className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">
              Need Food Outside Scheduled Hours?
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Combine orders with other students to unlock an Express dispatch outside normal slot windows. Additional charges are shown upfront — never charged silently.
            </p>
          </div>
          <div className="rounded-2xl border border-[#ECE6DE] bg-[#FFF9F3] px-4 py-3 text-xs">
            <p className="font-bold text-[#17233D]">Express Terms</p>
            <p className="mt-0.5 text-slate-600">Additional fee: <strong>₹{expressConfig.additionalFee}</strong></p>
            <p className="text-slate-600">Collective min: <strong>₹{expressConfig.minCollectiveOrderValue.toLocaleString('en-IN')}</strong></p>
            <p className="text-slate-600">ETA: <strong>{expressConfig.estimatedTimeRange}</strong></p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-[#17233D]">
                Collective Express Pool ({college.campusCode})
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  (expressPool?.currentAmount ?? 0) >= expressConfig.minCollectiveOrderValue
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-200 text-amber-900'
                }`}
              >
                {(expressPool?.currentAmount ?? 0) >= expressConfig.minCollectiveOrderValue
                  ? 'ELIGIBLE FOR DISPATCH'
                  : 'COLLECTING ORDERS'}
              </span>
            </div>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-display text-3xl font-extrabold text-[#17233D]">
                ₹{(expressPool?.currentAmount ?? 0).toLocaleString('en-IN')}
                <span className="text-base font-semibold text-slate-500">
                  {' '}
                  / ₹{expressConfig.minCollectiveOrderValue.toLocaleString('en-IN')}
                </span>
              </span>
              <span className="text-xs font-bold text-[#D9660A]">
                {Math.max(0, expressConfig.minCollectiveOrderValue - (expressPool?.currentAmount ?? 0)) === 0
                  ? 'Threshold met!'
                  : `₹${expressConfig.minCollectiveOrderValue - (expressPool?.currentAmount ?? 0)} more needed`}
              </span>
            </div>
            <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full bg-amber-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  (expressPool?.currentAmount ?? 0) >= expressConfig.minCollectiveOrderValue
                    ? 'bg-emerald-500'
                    : 'bg-[#17233D]'
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    Math.round(((expressPool?.currentAmount ?? 0) / Math.max(1, expressConfig.minCollectiveOrderValue)) * 100),
                  )}%`,
                }}
              />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-[#ECE6DE] bg-white px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Participating Students
                </p>
                <p className="font-display text-sm font-extrabold text-[#17233D]">
                  {new Set(expressPool?.contributions.map((c) => c.studentId) ?? []).size}
                </p>
              </div>
              <div className="rounded-xl border border-[#ECE6DE] bg-white px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Confirmed Pledges
                </p>
                <p className="font-display text-sm font-extrabold text-[#17233D]">
                  {expressPool?.contributions.length ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-[#ECE6DE] bg-white px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Remaining Target
                </p>
                <p className="font-display text-sm font-extrabold text-[#FC8019]">
                  ₹{Math.max(0, expressConfig.minCollectiveOrderValue - (expressPool?.currentAmount ?? 0)).toLocaleString('en-IN')}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#ECE6DE] bg-[#FFF9F3] p-5 lg:col-span-5">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#17233D]">
                <Info className="h-4 w-4 text-[#FC8019]" /> Simulate Express Pool Contribution
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Test adding a student pledge toward the ₹{expressConfig.minCollectiveOrderValue.toLocaleString('en-IN')} Express threshold.
              </p>
              <div className="mt-3 flex items-center gap-2">
                {[250, 400, 600, 800].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setExpressAmount(amt)}
                    className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                      expressAmount === amt
                        ? 'bg-[#17233D] text-white'
                        : 'border border-[#E5DDD2] bg-white text-[#17233D]'
                    }`}
                  >
                    ₹{amt}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = joinExpressPool(college.id, expressAmount)
                  showToast(res.message)
                }}
                className="flex-1 rounded-xl bg-[#17233D] py-2.5 text-xs font-bold text-white hover:bg-[#223254]"
              >
                + Add ₹{expressAmount} Pledge
              </button>
              <button
                type="button"
                onClick={() => onNavigate('restaurants')}
                className="rounded-xl bg-[#FC8019] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#E06B0A]"
              >
                Order Express
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
