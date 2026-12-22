import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Coffee,
  Cookie,
  CookingPot,
  Flame,
  LayoutGrid,
  Leaf,
  MapPin,
  Percent,
  Pizza,
  Salad,
  Sandwich,
  Search,
  Sparkles,
  Truck,
  Users,
  UtensilsCrossed,
  Zap,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { FOOD_PHOTOS, LOCAL_FALLBACKS } from '../../data/foodImages'
import { RestaurantCard } from '../layout/RestaurantCard'
import { CountdownTimer } from '../ui/CountdownTimer'
import { BatchStatusBadge } from '../ui/StatusBadge'
import { FoodImage } from '../ui/FoodImage'
import { AnimatedNumber, CelebrationBurst, RevealSection, WOLFY_EASE } from '../ui/MotionPrimitives'
import type { RouteView } from '../../types/app'

const HOME_CATEGORIES = [
  { name: 'All', icon: LayoutGrid },
  { name: 'Biryani', icon: CookingPot },
  { name: 'Pizza', icon: Pizza },
  { name: 'Burgers', icon: Sandwich },
  { name: 'South Indian', icon: UtensilsCrossed },
  { name: 'North Indian', icon: Flame },
  { name: 'Chinese', icon: CookingPot },
  { name: 'Fast Food', icon: Zap },
  { name: 'Beverages', icon: Coffee },
  { name: 'Desserts', icon: Cookie },
  { name: 'Healthy Food', icon: Salad },
]

export function HomePage({
  onNavigate,
  onOpenRestaurant,
  onOpenFoxy,
}: {
  onNavigate: (view: RouteView) => void
  onOpenRestaurant: (id: string) => void
  onOpenFoxy: () => void
}) {
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const restaurants = useWolfyStore((s) => s.restaurants)
  const batches = useWolfyStore((s) => s.batches)
  const simulatePeerJoinBatch = useWolfyStore((s) => s.simulatePeerJoinBatch)
  const showToast = useWolfyStore((s) => s.showToast)

  const [category, setCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'time' | 'price'>('popular')

  const college = colleges.find((c) => c.id === selectedCollegeId) ?? colleges[0]
  const collegeBatches = batches.filter((b) => b.collegeId === college.id && b.mode === 'SCHEDULED')
  const featuredBatch = collegeBatches.find((b) => b.slotName === 'Dinner') ?? collegeBatches[0]

  const joined = featuredBatch?.participants.length ?? 0
  const target = featuredBatch?.minParticipants ?? college.minParticipants
  const needed = Math.max(0, target - joined)
  const pct = Math.min(100, Math.round((joined / Math.max(1, target)) * 100))

  // Trigger brief celebration ONLY when real state crosses threshold (never on mount)
  const prevNeededRef = useRef(needed)
  const [celebrate, setCelebrate] = useState(false)
  useEffect(() => {
    if (prevNeededRef.current > 0 && needed === 0) {
      setCelebrate(true)
      const id = window.setTimeout(() => setCelebrate(false), 1200)
      prevNeededRef.current = needed
      return () => window.clearTimeout(id)
    }
    prevNeededRef.current = needed
  }, [needed])

  const visibleRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const filtered = restaurants.filter((r) => {
      const catMatch = category === 'All' || r.categories.includes(category) || r.cuisines.includes(category)
      const qMatch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.cuisines.some((c) => c.toLowerCase().includes(q)) ||
        r.studentOffer.toLowerCase().includes(q)
      return catMatch && qMatch
    })
    const sorted = [...filtered].sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating
      if (sortBy === 'time') return a.prepTimeMins - b.prepTimeMins
      if (sortBy === 'price') return a.avgPriceForTwo - b.avgPriceForTwo
      return (b.campusSpecial ? 1 : 0) - (a.campusSpecial ? 1 : 0) || b.rating - a.rating
    })
    return sorted.slice(0, 8)
  }, [restaurants, category, searchQuery, sortBy])

  return (
    <div className="space-y-12 pb-8">
      {/* HERO SECTION */}
      <section className="relative overflow-x-clip bg-[#17233D] text-white">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#FC8019]/15 blur-3xl" />
        </div>
        <div className="wolfy-container relative grid grid-cols-1 items-center gap-8 py-10 lg:grid-cols-12 lg:gap-12 lg:py-12">
          <div className="relative z-10 lg:col-span-5 xl:col-span-5">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease: WOLFY_EASE }}
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-amber-200"
            >
              <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
              <span>Pilot Campus: {college.name}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.06, ease: WOLFY_EASE }}
              className="wolfy-hero-title text-white"
            >
              Your Campus. Your Food.{' '}
              <span className="text-[#FC8019]">Delivered Together.</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, delay: 0.14, ease: WOLFY_EASE }}
              className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-300"
            >
              Bringing your favourite restaurants closer to campus. Order together, save more and enjoy scheduled food delivery directly to your college.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.34, delay: 0.22, ease: WOLFY_EASE }}
              className="mt-7 flex flex-wrap gap-3"
            >
              <button
                type="button"
                onClick={() => onNavigate('restaurants')}
                className="wolfy-btn-primary wolfy-btn-lg"
              >
                <UtensilsCrossed className="h-4 w-4" /> Order Food <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('campus-delivery')}
                className="inline-flex h-[44px] items-center justify-center gap-2 rounded-[10px] border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <Users className="h-4 w-4 text-[#FC8019]" /> Explore Campus Delivery
              </button>
            </motion.div>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> ₹12 flat verified delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> {restaurants.length} partner kitchens
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Student-exclusive coupons
              </span>
            </div>
          </div>

          {/* Authentic Restaurant Food Mosaic */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.1, ease: WOLFY_EASE }}
            className="relative z-10 flex flex-col gap-4 lg:col-span-7 xl:col-span-7"
          >
            <div className="wolfy-hero-float relative z-0 grid shrink-0 grid-cols-12 gap-3.5 sm:h-[320px] sm:grid-rows-1 md:h-[350px] lg:h-[364px] xl:h-[380px]">
              {/* Primary Biryani: copper handi dum biryani w/ egg, raita & salan */}
              <div className="col-span-12 aspect-[3/2] min-h-0 overflow-hidden rounded-2xl border border-white/12 bg-[#111A2E] shadow-xl sm:col-span-8 sm:aspect-auto sm:h-full">
                <FoodImage
                  src={FOOD_PHOTOS.heroBiryani}
                  fallback={LOCAL_FALLBACKS.biryani}
                  alt="Copper handi chicken dum biryani served with egg, raita and salan"
                  loading="eager"
                  className="h-full w-full object-cover [object-position:50%_40%] [filter:brightness(1.03)_contrast(1.02)]"
                />
              </div>
              {/* Secondary Stack: equal-height Pizza & Complete Burger */}
              <div className="col-span-12 grid min-h-0 grid-cols-2 gap-3.5 sm:col-span-4 sm:h-full sm:grid-cols-1 sm:grid-rows-2">
                <div className="aspect-[4/3] min-h-0 overflow-hidden rounded-2xl border border-white/12 bg-[#111A2E] shadow-lg sm:aspect-auto sm:h-full">
                  <FoodImage
                    src={FOOD_PHOTOS.pizza1}
                    fallback={LOCAL_FALLBACKS.pizza}
                    alt="Wood-fired Neapolitan margherita pizza"
                    loading="eager"
                    className="h-full w-full object-cover [object-position:50%_58%] [filter:brightness(0.98)_contrast(1.03)]"
                  />
                </div>
                <div className="aspect-[4/3] min-h-0 overflow-hidden rounded-2xl border border-white/12 bg-[#111A2E] shadow-lg sm:aspect-auto sm:h-full">
                  <FoodImage
                    src={FOOD_PHOTOS.heroBurger}
                    fallback={LOCAL_FALLBACKS.burger}
                    alt="Double cheeseburger served with fries on dark wooden board"
                    loading="eager"
                    className="h-full w-full object-cover [object-position:42%_50%] [filter:brightness(1.02)_contrast(1.02)]"
                  />
                </div>
              </div>
            </div>

            {featuredBatch && (
              <button
                type="button"
                onClick={() => onNavigate('campus-delivery')}
                className="relative z-10 flex w-full shrink-0 items-center justify-between gap-3 rounded-2xl border border-[#EAE2D8] bg-white px-4 py-3.5 text-left text-[#17233D] shadow-[0_12px_28px_rgba(0,0,0,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_32px_rgba(0,0,0,0.26)] sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1E6] text-[#FC8019]">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
                      Live {featuredBatch.slotName} Batch
                    </p>
                    <p className="truncate text-sm font-bold text-[#17233D]">
                      {joined}/{target} students joined
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-[#FFF1E6] px-3 py-1.5 text-xs font-bold text-[#D9660A]">
                  {needed > 0 ? `${needed} more` : 'Confirmed'}
                </span>
              </button>
            )}
          </motion.div>
        </div>
      </section>

      {/* CAMPUS AVAILABILITY */}
      <section className="wolfy-container">
        <div className="overflow-hidden rounded-[20px] border border-[#EAE2D8] bg-white shadow-[0_2px_10px_rgba(23,35,61,0.04)]">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="border-b border-[#EAE2D8] p-6 sm:p-7 lg:col-span-7 lg:border-b-0 lg:border-r">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#0F8A5F]">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      college.campusDeliveryEnabled ? 'bg-[#0F8A5F] animate-pulse-soft' : 'bg-amber-500'
                    }`}
                  />
                  {college.campusDeliveryEnabled ? 'Campus delivery available' : 'Pending college approval'}
                </span>
                {featuredBatch && <BatchStatusBadge status={featuredBatch.status} />}
              </div>

              <h2 className="wolfy-section-title mt-4">{college.name}</h2>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#FC8019]" /> {college.deliveryLocation}
                </span>
                <span className="text-slate-300">•</span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#17233D]">
                  <Clock className="h-4 w-4 text-[#FC8019]" /> Next delivery:{' '}
                  {featuredBatch ? featuredBatch.windowLabel.split('–')[0].trim() : '8:00 PM'}
                </span>
              </p>

              <div className="relative mt-5 rounded-2xl border border-[#F3E5D7] bg-[#FFF9F3] p-5">
                <CelebrationBurst active={celebrate} />
                <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-display text-2xl font-extrabold tabular-nums text-[#17233D]">
                      <AnimatedNumber value={joined} /> / {target}
                    </span>
                    <span className="ml-2 text-xs font-semibold text-slate-600">participating students</span>
                  </div>
                  <span className={`text-xs font-bold transition-colors ${needed > 0 ? 'text-[#E06B0A]' : 'text-[#0F8A5F]'}`}>
                    {needed > 0 ? `${needed} more orders needed` : 'Minimum threshold reached'}
                  </span>
                </div>
                <div
                  className="h-3 w-full overflow-hidden rounded-full bg-[#EFE5DA]"
                  role="progressbar"
                  aria-valuenow={joined}
                  aria-valuemin={0}
                  aria-valuemax={target}
                >
                  <div
                    className={`wolfy-progress-shimmer h-full rounded-full transition-all duration-500 ${
                      needed === 0 ? 'bg-[#0F8A5F]' : 'bg-[#FC8019]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {featuredBatch && (
                    <CountdownTimer targetIso={featuredBatch.cutoffIso} className="font-semibold text-[#17233D]" />
                  )}
                  <span className="font-semibold text-[#0F8A5F]">{college.studentOfferBanner}</span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('campus-delivery')}
                  className="wolfy-btn-primary"
                >
                  Open Campus Delivery Hub <ArrowRight className="h-4 w-4" />
                </button>
                {featuredBatch && needed > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const res = simulatePeerJoinBatch(featuredBatch.id)
                      showToast(res.message)
                    }}
                    className="wolfy-btn-secondary"
                  >
                    + Simulate Student Join (Demo)
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3.5 bg-[#FFFDF9] p-6 sm:p-7 lg:col-span-5">
              {[
                { label: 'Verified Students', value: college.verifiedStudents.toLocaleString('en-IN'), sub: `${college.registeredStudents} registered`, icon: BadgeCheck },
                { label: 'Daily Orders', value: String(college.dailyOrders), sub: `${college.deliveryFrequency} schedule`, icon: UtensilsCrossed },
                { label: 'Delivery Slots', value: String(college.scheduledSlots.length), sub: college.scheduledSlots.slice(0, 2).join(' & '), icon: CalendarClock },
                { label: 'Batch Threshold', value: `${target} min`, sub: 'Unique students', icon: Users },
              ].map(({ label, value, sub, icon: Icon }) => (
                <div key={label} className="flex flex-col justify-between rounded-xl border border-[#EAE2D8] bg-white p-4">
                  <div className="wolfy-stat-icon">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="mt-3">
                    <p className="font-display text-xl font-bold tabular-nums text-[#17233D]">{value}</p>
                    <p className="text-xs font-semibold text-slate-700">{label}</p>
                    <p className="text-[11px] text-slate-500">{sub}</p>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => onNavigate('register-college')}
                className="col-span-2 flex h-10 items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#FC8019]/50 bg-[#FFF1E6]/50 px-4 text-xs font-semibold text-[#D9660A] transition hover:bg-[#FFF1E6]"
              >
                <Building2 className="h-4 w-4" /> Don&apos;t see your college? Register your campus
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* RESTAURANT DISCOVERY */}
      <section className="wolfy-container" id="restaurants">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="wolfy-kicker">Curated Campus Kitchens</span>
            <h2 className="wolfy-section-title mt-1">Discover Food Around You</h2>
            <p className="mt-1 text-sm text-slate-600">
              {restaurants.length} restaurants delivering to {college.name} via collective scheduled slots.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('restaurants')}
            className="wolfy-btn-soft w-fit"
          >
            View All {restaurants.length} Restaurants <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Sort */}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurants, biryani, dosa, pizza, student offers..."
              className="wolfy-input pl-10"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="wolfy-select sm:w-56"
          >
            <option value="popular">Sort: Campus Popular</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="time">Sort: Fastest Prep</option>
            <option value="price">Sort: Price Low to High</option>
          </select>
        </div>

        {/* Category Strip */}
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto pb-1">
          {HOME_CATEGORIES.map(({ name, icon: Icon }) => {
            const active = category === name
            return (
              <button
                key={name}
                type="button"
                onClick={() => setCategory(name)}
                className={`wolfy-chip ${active ? 'wolfy-chip-orange' : ''}`}
              >
                <Icon className="h-3.5 w-3.5" />
                {name}
              </button>
            )
          })}
        </div>

        {/* Grid */}
        {visibleRestaurants.length === 0 ? (
          <div className="wolfy-card mt-5 py-12 text-center">
            <p className="font-semibold text-[#17233D]">No matching restaurants found</p>
            <p className="mt-1 text-sm text-slate-500">Try clearing your search or selecting another category.</p>
            <button
              type="button"
              onClick={() => {
                setCategory('All')
                setSearchQuery('')
              }}
              className="wolfy-btn-primary mt-4"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleRestaurants.map((r, idx) => (
              <RevealSection key={r.id} delay={Math.min(idx * 0.04, 0.24)} className="h-full">
                <RestaurantCard restaurant={r} onViewMenu={onOpenRestaurant} />
              </RevealSection>
            ))}
          </div>
        )}
      </section>

      {/* HOW CAMPUS DELIVERY WORKS */}
      <section className="wolfy-container">
        <div className="wolfy-card-lg">
          <div className="max-w-xl">
            <span className="wolfy-kicker">Collective Delivery Model</span>
            <h2 className="wolfy-section-title mt-1">How Campus Delivery Works</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              One coordinated campus drop replaces 20 expensive long-distance rides — unlocking city restaurants for remote colleges.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { step: '01', title: 'Register your college', desc: 'Colleges onboard their campus, timings, and drop point.', icon: Building2 },
              { step: '02', title: 'Verify student account', desc: 'Verify via college email or admin approval for perks.', icon: BadgeCheck },
              { step: '03', title: 'Explore & order meals', desc: 'Browse partner kitchens and pick your meal slot.', icon: UtensilsCrossed },
              { step: '04', title: 'Orders grouped together', desc: 'Hit the student threshold before cutoff to confirm.', icon: Users },
              { step: '05', title: 'Collect food at campus', desc: 'Pick up at the campus gate with your 4-digit PIN.', icon: MapPin },
            ].map(({ step, title, desc, icon: Icon }) => (
              <div
                key={step}
                className="flex h-full flex-col rounded-xl border border-[#EAE2D8] bg-[#FFF9F3] p-5 transition hover:border-[#FC8019]/50"
              >
                <div className="mb-3.5 flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FC8019] text-white">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-display text-lg font-extrabold text-[#17233D]/20">{step}</span>
                </div>
                <h3 className="text-sm font-bold text-[#17233D]">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY WOLFY */}
      <section className="wolfy-container">
        <div className="mb-5">
          <span className="wolfy-kicker">Built For Students</span>
          <h2 className="wolfy-section-title mt-1">Why WOLFY?</h2>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Percent, title: 'Exclusive Student Discounts', desc: 'Verified students unlock flat ₹50 off, 10% campus savings, and free batch delivery codes.' },
            { icon: Truck, title: 'Affordable Collective Deliveries', desc: 'Splitting logistics across 20+ orders drops campus delivery fees to ₹10–₹12.' },
            { icon: Leaf, title: 'Restaurants Beyond Your Zone', desc: 'Brings top-rated city kitchens straight to remote campuses like IIIT Tiruchirappalli.' },
            { icon: CalendarClock, title: 'Convenient Scheduled Delivery', desc: 'Predictable Breakfast, Lunch, Snacks, and Dinner slots timed around classes.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="wolfy-card flex h-full flex-col">
              <div className="wolfy-stat-icon mb-3.5">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-[15px] font-bold text-[#17233D]">{title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FOXY AI SECTION */}
      <section className="wolfy-container">
        <div className="grid grid-cols-1 items-center gap-8 rounded-[20px] bg-[#17233D] p-7 text-white sm:p-9 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FC8019]">
              <Sparkles className="h-3.5 w-3.5" /> Powered by Live Campus Data
            </span>
            <h2 className="font-display mt-3.5 text-2xl font-bold leading-tight sm:text-3xl">
              Meet FOXY – Your Campus Food Assistant
            </h2>
            <p className="mt-2.5 max-w-lg text-sm leading-relaxed text-slate-300">
              Not sure what to eat? FOXY helps you discover restaurants, compare menus, find affordable meals and coordinate group orders.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['“I have ₹150. What can I order?”', '“Is biryani available tonight?”', '“How many more students needed?”'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={onOpenFoxy}
                  className="rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:border-[#FC8019] hover:bg-[#FC8019]"
                >
                  {chip}
                </button>
              ))}
            </div>
            <button type="button" onClick={onOpenFoxy} className="wolfy-btn-primary wolfy-btn-lg mt-6">
              <Sparkles className="h-4 w-4" /> Chat with FOXY Now
            </button>
          </div>
          <div className="flex justify-center lg:col-span-5">
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0B0F1A] p-5 shadow-xl">
              <div className="mb-4 flex items-center gap-3">
                <img
                  src="/brand/foxy-ai-logo.jpg"
                  alt="FOXY AI"
                  className="h-12 w-12 rounded-xl object-cover ring-2 ring-[#FC8019]/50"
                />
                <div>
                  <p className="font-display text-base font-bold text-white">FOXY AI</p>
                  <p className="text-[11px] text-emerald-400">● Online · Grounded in {college.campusCode}</p>
                </div>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="ml-auto max-w-[85%] rounded-xl rounded-tr-sm bg-[#FC8019] px-3 py-2 font-medium text-white">
                  How many more students are required for dinner?
                </div>
                <div className="max-w-[92%] rounded-xl rounded-tl-sm bg-white/10 px-3 py-2 leading-relaxed text-slate-200">
                  {college.name}&apos;s Dinner batch currently has <strong className="text-white">{joined}/{target}</strong> unique students.{' '}
                  {needed > 0 ? `Just ${needed} more to lock ₹12 delivery!` : 'Threshold reached!'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
