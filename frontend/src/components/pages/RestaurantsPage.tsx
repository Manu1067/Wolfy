import { useMemo, useState } from 'react'
import { MapPin, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { FOOD_CATEGORIES } from '../../data/seedData'
import { RestaurantCard } from '../layout/RestaurantCard'

export function RestaurantsPage({
  onOpenRestaurant,
}: {
  onOpenRestaurant: (id: string) => void
}) {
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const restaurants = useWolfyStore((s) => s.restaurants)
  const menuItems = useWolfyStore((s) => s.menuItems)

  const college = colleges.find((c) => c.id === selectedCollegeId) ?? colleges[0]

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('All')
  const [slotFilter, setSlotFilter] = useState<string>('All')
  const [vegOnly, setVegOnly] = useState(false)
  const [campusOnly, setCampusOnly] = useState(false)
  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'time' | 'price'>('popular')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = restaurants.filter((r) => {
      if (category !== 'All' && !r.categories.includes(category) && !r.cuisines.includes(category)) {
        return false
      }
      if (slotFilter !== 'All' && !r.availableSlots.includes(slotFilter)) return false
      if (vegOnly && !r.vegOnly) return false
      if (campusOnly && !r.campusSpecial) return false
      if (q) {
        const matchesRest =
          r.name.toLowerCase().includes(q) ||
          r.cuisines.some((c) => c.toLowerCase().includes(q)) ||
          r.studentOffer.toLowerCase().includes(q)
        const matchesDish = menuItems.some(
          (m) => m.restaurantId === r.id && m.name.toLowerCase().includes(q),
        )
        if (!matchesRest && !matchesDish) return false
      }
      return true
    })

    return list.sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating
      if (sortBy === 'time') return a.prepTimeMins - b.prepTimeMins
      if (sortBy === 'price') return a.avgPriceForTwo - b.avgPriceForTwo
      return (b.campusSpecial ? 1 : 0) - (a.campusSpecial ? 1 : 0) || b.rating - a.rating
    })
  }, [restaurants, menuItems, query, category, slotFilter, vegOnly, campusOnly, sortBy])

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-[#FC8019]">
            <MapPin className="h-3.5 w-3.5" /> Delivering to {college.name}
          </span>
          <h1 className="font-display mt-1 text-3xl font-extrabold text-[#17233D]">
            Explore Restaurants
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Showing {filtered.length} of {restaurants.length} partner kitchens available for scheduled campus batches.
          </p>
        </div>
        {college.approvalStatus !== 'APPROVED' && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800">
            {college.name} is currently awaiting approval — previewing pilot restaurant catalog.
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurants, dishes (e.g., masala dosa, biryani, waffle)..."
              className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3]/60 py-2.5 pl-10 pr-4 text-sm text-[#17233D] focus:border-[#FC8019] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={slotFilter}
              onChange={(e) => setSlotFilter(e.target.value)}
              className="rounded-xl border border-[#E5DDD2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#17233D]"
            >
              <option value="All">All Slots</option>
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
              <option value="Evening Snacks">Evening Snacks</option>
              <option value="Dinner">Dinner</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl border border-[#E5DDD2] bg-white px-3.5 py-2.5 text-xs font-bold text-[#17233D]"
            >
              <option value="popular">Sort: Popular</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="time">Sort: Fastest Prep</option>
              <option value="price">Sort: Budget First</option>
            </select>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                vegOnly
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-[#E5DDD2] bg-white text-[#17233D] hover:border-emerald-500'
              }`}
            >
              Pure Veg
            </button>
            <button
              type="button"
              onClick={() => setCampusOnly((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-xl border px-3.5 py-2.5 text-xs font-bold transition ${
                campusOnly
                  ? 'border-[#FC8019] bg-[#FC8019] text-white'
                  : 'border-[#E5DDD2] bg-white text-[#17233D] hover:border-[#FC8019]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> Campus Special
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" />
          {FOOD_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                category === cat
                  ? 'border-[#17233D] bg-[#17233D] text-white'
                  : 'border-[#E5DDD2] bg-[#FFF9F3] text-[#17233D] hover:border-[#FC8019]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5DDD2] bg-white p-14 text-center">
          <h3 className="text-lg font-bold text-[#17233D]">No restaurants match your filters</h3>
          <p className="mt-1 text-sm text-slate-500">Reset filters to explore all {restaurants.length} kitchens.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setCategory('All')
              setSlotFilter('All')
              setVegOnly(false)
              setCampusOnly(false)
            }}
            className="mt-5 rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => (
            <RestaurantCard key={r.id} restaurant={r} onViewMenu={onOpenRestaurant} />
          ))}
        </div>
      )}
    </div>
  )
}
