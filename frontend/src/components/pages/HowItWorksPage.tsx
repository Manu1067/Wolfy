import { motion } from 'framer-motion'
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ChefHat,
  Clock,
  MapPin,
  Percent,
  ShieldCheck,
  Sparkles,
  Store,
  Truck,
  Users,
  UtensilsCrossed,
  Zap,
} from 'lucide-react'
import { FOOD_PHOTOS, LOCAL_FALLBACKS } from '../../data/foodImages'
import { useWolfyStore } from '../../store/wolfyStore'
import { FoodImage } from '../ui/FoodImage'
import { WOLFY_EASE } from '../ui/MotionPrimitives'
import {
  CampusGateIllustration,
  CampusOrderingIllustration,
  GroupKitchenIllustration,
  ScheduledSlotIllustration,
  StudentPickupIllustration,
} from '../illustrations/CampusFlowIllustrations'
import type { RouteView } from '../../types/app'

export function HowItWorksPage({ onNavigate }: { onNavigate: (view: RouteView) => void }) {
  const expressConfig = useWolfyStore((s) => s.expressConfig)

  const journeySteps = [
    {
      num: '01',
      title: 'Campus Food Ordering',
      subtitle: 'College & kitchen curation',
      text: 'Colleges register pickup points and students browse verified city partner kitchens curated for campus slots.',
      icon: Building2,
      Illustration: CampusOrderingIllustration,
    },
    {
      num: '02',
      title: 'Scheduled Slot Orders',
      subtitle: 'Predictable daily windows',
      text: 'Verified students place individual orders before cutoff for Breakfast, Lunch, Evening Snacks, or Dinner.',
      icon: UtensilsCrossed,
      Illustration: ScheduledSlotIllustration,
    },
    {
      num: '03',
      title: 'Group Kitchen Prep',
      subtitle: 'Fresh batched preparation',
      text: 'Partner kitchens receive organized campus slot orders together so meals are freshly packed on schedule.',
      icon: ChefHat,
      Illustration: GroupKitchenIllustration,
    },
    {
      num: '04',
      title: 'Campus Gate Delivery',
      subtitle: 'Single consolidated drop',
      text: 'Orders arrive together at the designated campus collection point, cutting 10–15 km last-mile delivery costs.',
      icon: Truck,
      Illustration: CampusGateIllustration,
    },
    {
      num: '05',
      title: 'Student Benefits & Pickup',
      subtitle: 'Privacy-safe collection',
      text: 'Verified students unlock flat campus delivery fees (₹10–₹12) and collect sealed meals using a private pickup code.',
      icon: BadgeCheck,
      Illustration: StudentPickupIllustration,
    },
  ]

  return (
    <div className="wolfy-page">
      {/* Upgraded Hero Section */}
      <section className="relative overflow-hidden rounded-[24px] bg-[#17233D] p-7 text-white shadow-[0_12px_36px_rgba(23,35,61,0.16)] sm:p-10">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#FC8019]/20 blur-3xl" />
        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/20 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFB477]">
              <Sparkles className="h-3.5 w-3.5" /> The WOLFY Collective Model
            </span>
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
              Scheduled Campus Delivery Built for{' '}
              <span className="text-[#FC8019]">Remote Residential Colleges</span>
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Many residential campuses sit 10–15 km outside city food hubs. WOLFY aligns student demand into scheduled campus delivery windows so restaurants prepare in organized batches and verified students enjoy low delivery fees without exposing personal order details.
            </p>

            <div className="grid grid-cols-3 gap-3 pt-1 sm:max-w-lg">
              {[
                { label: 'Daily Slots', value: '4 Windows' },
                { label: 'Verified Fee', value: '₹10 – ₹12' },
                { label: 'Drop Model', value: 'Campus Gate' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-xs"
                >
                  <p className="font-display text-base font-extrabold text-white sm:text-lg">
                    {stat.value}
                  </p>
                  <p className="text-[11px] text-slate-300">{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('campus-delivery')}
                className="wolfy-btn-primary"
              >
                View Live Campus Batch <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register-college')}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <Building2 className="h-4 w-4 text-[#FC8019]" /> Register College
              </button>
            </div>
          </div>

          {/* Right Curated Food Collage */}
          <div className="grid grid-cols-2 gap-3 lg:col-span-5">
            <div className="space-y-3">
              <div className="overflow-hidden rounded-2xl border border-white/10 shadow-lg">
                <FoodImage
                  src={FOOD_PHOTOS.biryani1}
                  fallback={LOCAL_FALLBACKS.biryani}
                  alt="Authentic Hyderabadi chicken dum biryani"
                  className="h-36 w-full object-cover transition duration-300 hover:scale-105"
                />
              </div>
              <div className="overflow-hidden rounded-2xl border border-white/10 shadow-lg">
                <FoodImage
                  src={FOOD_PHOTOS.dosa1}
                  fallback={LOCAL_FALLBACKS.dosa}
                  alt="Crispy masala dosa with chutneys"
                  className="h-28 w-full object-cover transition duration-300 hover:scale-105"
                />
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <div className="overflow-hidden rounded-2xl border border-white/10 shadow-lg">
                <FoodImage
                  src={FOOD_PHOTOS.pizza1}
                  fallback={LOCAL_FALLBACKS.pizza}
                  alt="Wood-fired margherita pizza"
                  className="h-28 w-full object-cover transition duration-300 hover:scale-105"
                />
              </div>
              <div className="overflow-hidden rounded-2xl border border-white/10 shadow-lg">
                <FoodImage
                  src={FOOD_PHOTOS.roll1}
                  fallback={LOCAL_FALLBACKS.wrap}
                  alt="Flaky paratha chicken kathi roll"
                  className="h-36 w-full object-cover transition duration-300 hover:scale-105"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Visual Journey Steps (Privacy-Conscious Aggregate Flow) */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="wolfy-kicker">End-to-End Campus Flow</span>
            <h2 className="font-display mt-1 text-2xl font-extrabold text-[#17233D]">
              From Kitchen Prep to Campus Gate in 5 Clear Stages
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            Batch progress uses aggregate student counts only — personal order details stay private.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-5">
          {journeySteps.map(({ num, title, subtitle, text, icon: Icon, Illustration }, index) => (
            <motion.article
              key={num}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.36, delay: index * 0.08, ease: WOLFY_EASE }}
              className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#ECE6DE] bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#FC8019]/40 hover:shadow-md"
            >
              <div className="relative h-40 w-full shrink-0 overflow-hidden border-b border-[#F2E6D8] bg-[#FFF6EC]">
                <Illustration />
                <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-full bg-[#17233D]/90 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-white shadow-xs">
                  STEP {num}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="mb-2.5 flex items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF1E6] text-[#FC8019]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[#17233D]">{title}</h3>
                    <p className="truncate text-[11px] font-medium text-[#FC8019]">{subtitle}</p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">{text}</p>
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      {/* Scheduled vs Express Comparison */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-3xl border-2 border-[#FC8019] bg-white p-7 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1E6] px-3 py-1 text-xs font-bold text-[#E06B0A]">
              <Clock className="h-3.5 w-3.5" /> Recommended Daily Slots
            </span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
              ₹10–₹12 verified fee
            </span>
          </div>
          <h3 className="font-display text-xl font-extrabold text-[#17233D]">
            Option A: Scheduled Campus Delivery
          </h3>
          <p className="mt-1.5 text-xs text-slate-500">
            Ideal for everyday meals with transparent slot timing and aggregate batch tracking.
          </p>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Predefined daily slots: Breakfast, Lunch, Evening Snacks &amp; Dinner
            </li>
            <li className="flex items-start gap-2">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Only aggregate campus participation counts are displayed publicly
            </li>
            <li className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Live countdown until order cutoff with instant status alerts
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Configurable reschedule or refund protection if batch conditions aren&apos;t met
            </li>
          </ul>
        </div>

        <div className="rounded-3xl border border-[#ECE6DE] bg-white p-7 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#17233D]/10 px-3 py-1 text-xs font-bold text-[#17233D]">
              <Zap className="h-3.5 w-3.5 text-[#FC8019]" /> Outside Slot Hours
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
              +₹{expressConfig.additionalFee} express fee
            </span>
          </div>
          <h3 className="font-display text-xl font-extrabold text-[#17233D]">
            Option B: Express / On-Demand Delivery
          </h3>
          <p className="mt-1.5 text-xs text-slate-500">
            Optional off-slot coordination when orders fall outside regular campus windows.
          </p>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            <li className="flex items-start gap-2">
              <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" /> Minimum collective pool condition:{' '}
              <strong>₹{expressConfig.minCollectiveOrderValue.toLocaleString('en-IN')}</strong>
            </li>
            <li className="flex items-start gap-2">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" /> Aggregate demand tracking keeps student identities confidential
            </li>
            <li className="flex items-start gap-2">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" /> ETA {expressConfig.estimatedTimeRange} subject to partner availability
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" /> Additional ₹{expressConfig.additionalFee} fee clearly disclosed before checkout
            </li>
          </ul>
        </div>
      </section>

      {/* Win-Win-Win */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          {
            icon: Percent,
            title: 'For Verified Students',
            desc: 'Exclusive student discounts, flat low delivery fees, and reliable meal arrival at designated campus gates.',
          },
          {
            icon: Store,
            title: 'For Partner Restaurants',
            desc: 'Predictable batched kitchen preparation with one drop point — higher volume and zero scattered last-mile friction.',
          },
          {
            icon: Truck,
            title: 'For Campus Logistics',
            desc: 'Makes city dining practical for remote residential colleges through structured delivery schedules and verified campus zones.',
          },
        ].map(({ icon: Icon, title, desc }) => (
          <div
            key={title}
            className="rounded-2xl border border-[#ECE6DE] bg-white p-6 shadow-xs transition hover:border-[#FC8019]/35"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#FC8019]">
              <Icon className="h-5 w-5" />
            </div>
            <h4 className="mt-3.5 text-base font-bold text-[#17233D]">{title}</h4>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{desc}</p>
          </div>
        ))}
      </section>
    </div>
  )
}
