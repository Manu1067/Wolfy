import { Check, Copy, Lock, ShieldCheck, Tag, TicketPercent } from 'lucide-react'
import { useState } from 'react'
import { useWolfyStore } from '../../store/wolfyStore'
import type { RouteView } from '../../types/app'

export function OffersPage({ onNavigate }: { onNavigate: (view: RouteView) => void }) {
  const coupons = useWolfyStore((s) => s.coupons)
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const demoUser = useWolfyStore((s) => s.currentDemoUser)
  const setAppliedCouponCode = useWolfyStore((s) => s.setAppliedCouponCode)
  const showToast = useWolfyStore((s) => s.showToast)

  const [copiedCode, setCopiedCode] = useState<string | null>(null)
  const college = colleges.find((c) => c.id === selectedCollegeId) ?? colleges[0]
  const verified = Boolean(demoUser?.collegeVerified) && college.approvalStatus === 'APPROVED'

  const handleCopy = (code: string) => {
    void navigator.clipboard?.writeText(code)
    setCopiedCode(code)
    setAppliedCouponCode(code)
    showToast(`Copied & saved coupon ${code}! Apply at checkout.`)
    window.setTimeout(() => setCopiedCode(null), 2000)
  }

  return (
    <div className="wolfy-page">
      <div className="wolfy-page-header">
        <div className="min-w-0 flex-1">
          <span className="wolfy-kicker">
            <TicketPercent className="h-3.5 w-3.5" /> Exclusive Campus Deals
          </span>
          <h1 className="wolfy-page-title mt-1.5">Student Offers & Coupons</h1>
          <p className="mt-1.5 max-w-xl text-sm text-slate-600">
            Save on every collective delivery at <strong className="text-[#17233D]">{college.name}</strong>. Prototype sample coupons validated dynamically against student verification and college eligibility.
          </p>
        </div>

        <div className="shrink-0 rounded-xl border border-[#EAE2D8] bg-[#FFF9F3] p-4 text-xs">
          {verified ? (
            <div className="flex items-center gap-2.5 text-[#0F8A5F]">
              <ShieldCheck className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold text-[#17233D]">Verified Student Active</p>
                <p className="text-slate-600">All eligible campus coupons unlocked</p>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-amber-800">
                <Lock className="h-4 w-4" />
                <span className="font-bold">Verification Required</span>
              </div>
              <p className="max-w-[230px] text-slate-600">
                Sign in with a verified student account to redeem exclusive codes.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="wolfy-btn-primary wolfy-btn-sm"
              >
                Sign In to Unlock
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {coupons.map((coupon) => {
          const collegeEligible =
            coupon.eligibleCollegeIds.length === 0 || coupon.eligibleCollegeIds.includes(college.id)
          const usagePct = Math.min(100, Math.round((coupon.usedCount / Math.max(1, coupon.maxUsage)) * 100))

          return (
            <article
              key={coupon.id}
              className="wolfy-card flex h-full flex-col transition hover:-translate-y-0.5 hover:border-[#FC8019]/50 hover:shadow-[0_10px_26px_rgba(23,35,61,0.09)]"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-full bg-[#FFF1E6] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#D9660A]">
                  {coupon.tag}
                </span>
                <span className="text-[11px] font-semibold text-slate-400">
                  Exp: {coupon.expiryDate}
                </span>
              </div>

              <h2 className="font-display mt-3 text-lg font-extrabold text-[#17233D]">{coupon.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{coupon.description}</p>

              <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-500">
                <span className="rounded-md bg-slate-100 px-2 py-0.5">Min order: ₹{coupon.minOrderValue}</span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5">
                  {collegeEligible ? `Valid at ${college.campusCode}` : 'Select campuses only'}
                </span>
              </div>

              <div className="mt-4">
                <div className="mb-1 flex justify-between text-[10px] font-semibold text-slate-400">
                  <span>{coupon.usedCount} redeemed</span>
                  <span>{coupon.maxUsage} limit</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-[#FC8019]" style={{ width: `${usagePct}%` }} />
                </div>
              </div>

              <div className="mt-auto flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#FC8019]/60 bg-[#FFF9F3] p-2.5">
                <span className="inline-flex items-center gap-1.5 pl-1 font-mono text-sm font-extrabold tracking-wider text-[#17233D]">
                  <Tag className="h-4 w-4 text-[#FC8019]" /> {coupon.code}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(coupon.code)}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold text-white transition ${
                    copiedCode === coupon.code ? 'wolfy-pop bg-[#0F8A5F]' : 'bg-[#FC8019] hover:bg-[#E06B0A]'
                  }`}
                >
                  {copiedCode === coupon.code ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCode === coupon.code ? 'Copied!' : 'Apply'}
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
