import { useMemo, useState } from 'react'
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
import { RestaurantCard } from '../layout/RestaurantCard'
import { CountdownTimer } from '../ui/CountdownTimer'
import { BatchStatusBadge } from '../ui/StatusBadge'
import { FoodImage } from '../ui/FoodImage'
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
  const featuredBatch =
    collegeBatches.find((b) => b.slotName === 'Dinner') ?? collegeBatches[0]

  const joined = featuredBatch?.participants.length ?? 0
  const target = featuredBatch?.minParticipants ?? college.minParticipants
  const needed = Math.max(0, target - joined)
  const pct = Math.min(100, Math.round((joined / Math.max(1, target)) * 100))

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
    return sorted.slice(0, 9)
  }, [restaurants, category, searchQuery, sortBy])

  return (
    <div className="space-y-12 pb-8">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-[#17233D] text-white">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#FC8019]/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="mx-auto grid max-w-[1380px] grid-cols-1 items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-16">
          <div className="relative z-10 lg:col-span-6">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-sm">
              <MapPin className="h-3.5 w-3.5 text-[#FC8019]" />
              <span>Pilot Campus: {college.name}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </div>
            <h1 className="font-display text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[54px]">
              Your Campus. Your Food.{' '}
              <span className="text-[#FC8019]">Delivered Together.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Bringing your favourite restaurants closer to campus. Order together, save more and enjoy scheduled food delivery directly to your college.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('restaurants')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#FC8019]/25 transition hover:bg-[#E06B0A]"
              >
                <UtensilsCrossed className="h-4 w-4" /> Order Food
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('campus-delivery')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                <Users className="h-4 w-4 text-[#FC8019]" /> Explore Campus Delivery
              </button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-slate-300">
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

          {/* Realistic Food Mosaic */}
          <div className="relative z-10 lg:col-span-6">
            <div className="grid grid-cols-12 gap-3 sm:gap-4">
              <div className="col-span-7 overflow-hidden rounded-2xl border border-white/10 shadow-2xl">
                <FoodImage
                  src="/food/hero-biryani.jpg"
                  fallback="/food/biryani.jpg"
                  alt="Authentic Hyderabadi biryani bowl"
                  loading="eager"
                  className="h-64 w-full object-cover sm:h-80"
                />
              </div>
              <div className="col-span-5 flex flex-col gap-3 sm:gap-4">
                <div className="overflow-hidden rounded-2xl border border-white/10 shadow-xl">
                  <FoodImage
                    src="/food/hero-pizza.jpg"
                    fallback="/food/hero-pizza.jpg"
                    alt="Wood-fired campus pizza"
                    loading="eager"
                    className="h-[122px] w-full object-cover sm:h-[152px]"
                  />
                </div>
                <div className="overflow-hidden rounded-2xl border border-white/10 shadow-xl">
                  <FoodImage
                    src="/food/hero-burger.jpg"
                    fallback="/food/burger.jpg"
                    alt="Smash cheeseburger"
                    loading="eager"
                    className="h-[122px] w-full object-cover sm:h-[152px]"
                  />
                </div>
              </div>
            </div>
            {/* Floating Live Batch Pill */}
            {featuredBatch && (
              <button
                type="button"
                onClick={() => onNavigate('campus-delivery')}
                className="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white p-3.5 text-left text-[#17233D] shadow-xl transition hover:-translate-y-0.5 sm:absolute sm:-bottom-5 sm:left-4 sm:mt-0 sm:w-auto sm:min-w-[300px]"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1E6] text-[#FC8019]">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Live {featuredBatch.slotName} Batch
                    </p>
                    <p className="text-sm font-extrabold text-[#17233D]">
                      {joined}/{target} students joined
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-[#FFF1E6] px-2.5 py-1 text-xs font-bold text-[#E06B0A]">
                  {needed > 0 ? `${needed} more` : 'Confirmed'}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* CAMPUS AVAILABILITY SECTION */}
      <section className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-[#ECE6DE] bg-white shadow-sm">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="border-b border-[#ECE6DE] p-6 sm:p-8 lg:col-span-7 lg:border-b-0 lg:border-r">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  <span className={`h-2 w-2 rounded-full ${college.campusDeliveryEnabled ? 'bg-emerald-500 animate-pulse-soft' : 'bg-amber-500'}`} />
                  {college.campusDeliveryEnabled ? 'Campus delivery available' : 'Pending college approval'}
                </span>
                {featuredBatch && <BatchStatusBadge status={featuredBatch.status} />}
              </div>

              <h2 className="font-display mt-4 text-2xl font-extrabold text-[#17233D] sm:text-3xl">
                {college.name}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-4 w-4 text-[#FC8019]" /> {college.deliveryLocation}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#17233D]">
                  <Clock className="h-4 w-4 text-[#FC8019]" /> Next delivery: {featuredBatch ? featuredBatch.windowLabel.split('–')[0].trim() : '8:00 PM'}
                </span>
              </p>

              {/* Progress Bar */}
              <div className="mt-6 rounded-2xl border border-[#F4E6D8] bg-[#FFF9F3] p-5">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="text-2xl font-extrabold tabular-nums text-[#17233D]">
                      {joined} / {target}
                    </span>
                    <span className="ml-2 text-sm font-semibold text-slate-600">
                      participating students
                    </span>
                  </div>
                  <span className={`text-sm font-bold ${needed > 0 ? 'text-[#FC8019]' : 'text-emerald-700'}`}>
                    {needed > 0 ? `${needed} more orders needed` : 'Minimum threshold reached!'}
                  </span>
                </div>
                <div
                  className="h-3.5 w-full overflow-hidden rounded-full bg-[#EFE5DA]"
                  role="progressbar"
                  aria-valuenow={joined}
                  aria-valuemin={0}
                  aria-valuemax={target}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      needed === 0 ? 'bg-emerald-500' : 'bg-[#FC8019]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  {featuredBatch && (
                    <CountdownTimer targetIso={featuredBatch.cutoffIso} className="font-semibold text-[#17233D]" />
                  )}
                  <span className="font-semibold text-emerald-700">
                    {college.studentOfferBanner}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('campus-delivery')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#E06B0A]"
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
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E5DDD2] bg-white px-4 py-2.5 text-xs font-bold text-[#17233D] transition hover:border-[#FC8019] hover:text-[#FC8019]"
                  >
                    + Simulate Student Join (Demo)
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-[#FFFDF9] p-6 sm:p-8 lg:col-span-5">
              {[
                { label: 'Verified Students', value: college.verifiedStudents.toLocaleString('en-IN'), sub: `${college.registeredStudents} registered`, icon: BadgeCheck },
                { label: 'Daily Orders', value: String(college.dailyOrders), sub: `${college.deliveryFrequency} schedule`, icon: UtensilsCrossed },
                { label: 'Delivery Slots', value: String(college.scheduledSlots.length), sub: college.scheduledSlots.slice(0, 2).join(' & '), icon: CalendarClock },
                { label: 'Batch Threshold', value: `${target} min`, sub: 'Unique students', icon: Users },
              ].map(({ label, value, sub, icon: Icon }) => (
                <div key={label} className="rounded-2xl border border-[#ECE6DE] bg-white p-4">
                  <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1E6] text-[#FC8019]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="font-display text-xl font-extrabold text-[#17233D]">{value}</p>
                  <p className="text-xs font-semibold text-slate-700">{label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{sub}</p>
                </div>
              ))}
              <button
                type="button"
                onClick={() => onNavigate('register-college')}
                className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#FC8019]/50 bg-[#FFF1E6]/50 px-4 py-3 text-xs font-bold text-[#D9660A] transition hover:bg-[#FFF1E6]"
              >
                <Building2 className="h-4 w-4" /> Don&apos;t see your college? Register your campus
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* RESTAURANT DISCOVERY */}
      <section className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8" id="restaurants">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#FC8019]">
              Curated Campus Kitchens
            </span>
            <h2 className="font-display mt-1 text-2xl font-extrabold text-[#17233D] sm:text-3xl">
              Discover Food Around You
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {restaurants.length} restaurants delivering to {college.name} via collective scheduled slots.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('restaurants')}
            className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#FC8019] border border-[#FCD5B5] transition hover:bg-[#FFF1E6]"
          >
            View All {restaurants.length} Restaurants <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Sort */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurants, biryani, dosa, pizza, student offers..."
              className="w-full rounded-xl border border-[#E5DDD2] bg-white py-2.5 pl-10 pr-4 text-sm text-[#17233D] placeholder:text-slate-400 focus:border-[#FC8019] focus:outline-none"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-xl border border-[#E5DDD2] bg-white px-4 py-2.5 text-sm font-semibold text-[#17233D]"
          >
            <option value="popular">Sort: Campus Popular</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="time">Sort: Fastest Prep</option>
            <option value="price">Sort: Price Low to High</option>
          </select>
        </div>

        {/* Category Filter Strip */}
        <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-2">
          {HOME_CATEGORIES.map(({ name, icon: Icon }) => {
            const active = category === name
            return (
              <button
                key={name}
                type="button"
                onClick={() => setCategory(name)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-[#FC8019] bg-[#FC8019] text-white shadow-xs'
                    : 'border-[#E5DDD2] bg-white text-[#17233D] hover:border-[#FC8019]/50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {name}
              </button>
            )
          })}
        </div>

        {/* Grid */}
        {visibleRestaurants.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[#E5DDD2] bg-white p-12 text-center">
            <p className="font-bold text-[#17233D]">No matching restaurants found</p>
            <p className="mt-1 text-sm text-slate-500">Try clearing your search or choosing another food category.</p>
            <button
              type="button"
              onClick={() => {
                setCategory('All')
                setSearchQuery('')
              }}
              className="mt-4 rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-bold text-white"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleRestaurants.map((r) => (
              <RestaurantCard key={r.id} restaurant={r} onViewMenu={onOpenRestaurant} />
            ))}
          </div>
        )}
      </section>

      {/* HOW CAMPUS DELIVERY WORKS */}
      <section className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[#ECE6DE] bg-white p-6 sm:p-10">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-widest text-[#FC8019]">
              Collective Delivery Model
            </span>
            <h2 className="font-display mt-1 text-2xl font-extrabold text-[#17233D] sm:text-3xl">
              How Campus Delivery Works
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              One coordinated campus drop replaces 20 expensive long-distance rides — unlocking city restaurants for remote colleges.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { step: '01', title: 'Register your college', desc: 'Colleges onboard their campus, timings, and drop point.', icon: Building2 },
              { step: '02', title: 'Verify your student account', desc: 'Verify via college email or admin approval for perks.', icon: BadgeCheck },
              { step: '03', title: 'Explore restaurants & order', desc: 'Browse curated kitchens and pick your meal slot.', icon: UtensilsCrossed },
              { step: '04', title: 'Orders are grouped together', desc: 'Hit the student threshold before cutoff to confirm.', icon: Users },
              { step: '05', title: 'Collect your food at campus', desc: 'Pick up at the campus gate with your 4-digit code.', icon: MapPin },
            ].map(({ step, title, desc, icon: Icon }) => (
              <div
                key={step}
                className="relative flex flex-col rounded-2xl border border-[#ECE6DE] bg-[#FFF9F3] p-5 transition hover:border-[#FC8019]/50"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FC8019] text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-2xl font-extrabold text-[#17233D]/10">{step}</span>
                </div>
                <h3 className="text-sm font-bold text-[#17233D]">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY WOLFY */}
      <section className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#FC8019]">Built For Students</span>
            <h2 className="font-display mt-1 text-2xl font-extrabold text-[#17233D] sm:text-3xl">
              Why WOLFY?
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Percent, title: 'Exclusive Student Discounts', desc: 'Verified students unlock flat ₹50 off, 10% campus savings, and free batch delivery codes.' },
            { icon: Truck, title: 'Affordable Collective Deliveries', desc: 'Splitting logistics across 20+ orders drops campus delivery fees to as low as ₹10–₹12.' },
            { icon: Leaf, title: 'Restaurants Beyond Your Zone', desc: 'Brings top-rated city kitchens straight to remote campuses like IIIT Tiruchirappalli.' },
            { icon: CalendarClock, title: 'Convenient Scheduled Delivery', desc: 'Predictable Breakfast, Lunch, Evening Snacks, and Dinner slots timed around classes.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl border border-[#ECE6DE] bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF1E6] text-[#FC8019]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-[#17233D]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FOXY AI SECTION */}
      <section className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 overflow-hidden rounded-3xl bg-[#17233D] p-6 text-white sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/20 px-3 py-1 text-xs font-bold text-[#FC8019]">
              <Sparkles className="h-3.5 w-3.5" /> Powered by Live Campus Data
            </span>
            <h2 className="font-display mt-4 text-3xl font-extrabold sm:text-4xl">
              Meet FOXY – Your Campus Food Assistant
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Not sure what to eat? FOXY helps you discover restaurants, compare menus, find affordable meals and coordinate group orders.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs">
              {['“I have ₹150. What can I order?”', '“Is biryani available tonight?”', '“How many more students are required?”'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={onOpenFoxy}
                  className="rounded-full border border-white/15 bg-white/10 px-3.5 py-2 font-medium text-slate-100 transition hover:bg-[#FC8019] hover:border-[#FC8019]"
                >
                  {chip}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenFoxy}
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#FC8019] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#E06B0A]"
            >
              <Sparkles className="h-4 w-4" /> Chat with FOXY Now
            </button>
          </div>
          <div className="flex justify-center lg:col-span-5">
            <div className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-[#0B0F1A] p-6 shadow-2xl">
              <div className="mb-4 flex items-center gap-3">
                <img
                  src="/brand/foxy-ai-logo.jpg"
                  alt="FOXY AI"
                  className="h-14 w-14 rounded-2xl object-cover ring-2 ring-[#FC8019]/50"
                />
                <div>
                  <p className="font-display text-lg font-bold text-white">FOXY AI</p>
                  <p className="text-xs text-emerald-400">● Online · Grounded in {college.campusCode}</p>
                </div>
              </div>
              <div className="space-y-3 text-xs">
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#FC8019] px-3.5 py-2.5 font-medium text-white">
                  How many more students are required for dinner?
                </div>
                <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-white/10 px-3.5 py-2.5 leading-relaxed text-slate-200">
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
