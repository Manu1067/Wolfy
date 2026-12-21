import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Clock,
  MapPin,
  Percent,
  ShieldCheck,
  Store,
  Truck,
  Users,
  UtensilsCrossed,
  Zap,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import type { RouteView } from '../../types/app'

export function HowItWorksPage({ onNavigate }: { onNavigate: (view: RouteView) => void }) {
  const expressConfig = useWolfyStore((s) => s.expressConfig)

  return (
    <div className="mx-auto max-w-[1200px] space-y-12 px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-[#17233D] p-8 text-white sm:p-12">
        <span className="text-xs font-bold uppercase tracking-widest text-[#FC8019]">
          The WOLFY Collective Model
        </span>
        <h1 className="font-display mt-2 text-3xl font-extrabold sm:text-4xl">
          How Scheduled Campus Delivery Unlocks Remote Colleges
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
          Many premier residential campuses like <strong>IIIT Tiruchirappalli</strong> sit 10–15 km outside city centres. Individual deliveries cost too much for students and make poor unit economics for partners. WOLFY groups orders together into predictable daily campus batches.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('campus-delivery')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-5 py-3 text-sm font-bold text-white hover:bg-[#E06B0A]"
          >
            View Live Campus Batch <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('register-college')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white hover:bg-white/20"
          >
            <Building2 className="h-4 w-4 text-[#FC8019]" /> Register Your College
          </button>
        </div>
      </div>

      {/* 5 Steps */}
      <div className="space-y-4">
        <h2 className="font-display text-2xl font-extrabold text-[#17233D]">5 Simple Steps</h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-5">
          {[
            { num: '1', title: 'College Registers', text: 'Admin submits college details, student count, and drop point.', icon: Building2 },
            { num: '2', title: 'Student Verifies', text: 'Verify via college email domain or admin roll-number review.', icon: BadgeCheck },
            { num: '3', title: 'Order Together', text: 'Pick from 18 partner kitchens and choose a delivery slot.', icon: UtensilsCrossed },
            { num: '4', title: 'Batch Confirms', text: 'Once unique student threshold hits (e.g. 20), batch locks in.', icon: Users },
            { num: '5', title: 'Campus Pickup', text: 'Collect your sealed meal at the campus gate with your PIN.', icon: MapPin },
          ].map(({ num, title, text, icon: Icon }) => (
            <div key={num} className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF1E6] text-[#FC8019]">
                <Icon className="h-5 w-5" />
              </div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FC8019]">Step {num}</p>
              <h3 className="mt-1 text-sm font-bold text-[#17233D]">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Scheduled vs Express Comparison */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-3xl border-2 border-[#FC8019] bg-white p-7 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1E6] px-3 py-1 text-xs font-bold text-[#E06B0A]">
              <Clock className="h-3.5 w-3.5" /> Recommended
            </span>
            <span className="text-xs font-bold text-emerald-700">₹10–₹12 verified fee</span>
          </div>
          <h3 className="font-display text-xl font-extrabold text-[#17233D]">Option A: Scheduled Campus Delivery</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Predefined daily slots: Breakfast, Lunch, Snacks & Dinner</li>
            <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Unique students counted transparently toward batch threshold</li>
            <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Live countdown until order cutoff with instant notifications</li>
            <li className="flex items-start gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Configurable reschedule or refund if threshold isn&apos;t reached</li>
          </ul>
        </div>

        <div className="rounded-3xl border border-[#ECE6DE] bg-white p-7 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#17233D]/10 px-3 py-1 text-xs font-bold text-[#17233D]">
              <Zap className="h-3.5 w-3.5 text-[#FC8019]" /> Outside Slot Hours
            </span>
            <span className="text-xs font-bold text-slate-600">+₹{expressConfig.additionalFee} express fee</span>
          </div>
          <h3 className="font-display text-xl font-extrabold text-[#17233D]">Option B: Express / On-Demand Delivery</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li className="flex items-start gap-2"><Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" /> Minimum collective order value: <strong>₹{expressConfig.minCollectiveOrderValue.toLocaleString('en-IN')}</strong></li>
            <li className="flex items-start gap-2"><Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" /> Multiple students can combine contributions into one Express pool</li>
            <li className="flex items-start gap-2"><Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" /> ETA {expressConfig.estimatedTimeRange} subject to partner availability</li>
            <li className="flex items-start gap-2"><Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" /> Additional ₹{expressConfig.additionalFee} fee clearly shown before checkout</li>
          </ul>
        </div>
      </div>

      {/* Win-Win-Win */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          { icon: Percent, title: 'For Students', desc: 'Exclusive discounts, low flat delivery fees, and access to favourite city restaurants right on campus.' },
          { icon: Store, title: 'For Restaurants', desc: 'Predictable bulk prep orders from one campus location — higher volume, zero last-mile chaos.' },
          { icon: Truck, title: 'For Swiggy Ecosystem', desc: 'Opens high-retention residential college markets previously unreachable with unit-economic consolidated delivery.' },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="rounded-2xl border border-[#ECE6DE] bg-[#FFFDF9] p-6">
            <Icon className="h-6 w-6 text-[#FC8019]" />
            <h4 className="mt-3 text-base font-bold text-[#17233D]">{title}</h4>
            <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
