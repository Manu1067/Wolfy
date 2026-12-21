import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { MapPin, Search, SlidersHorizontal, Sparkles } from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { FOOD_CATEGORIES } from '../../data/seedData'
import { RestaurantCard } from '../layout/RestaurantCard'
import { PageHeader } from '../ui/PageHeader'
import { WOLFY_EASE } from '../ui/MotionPrimitives'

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
    <div className="wolfy-page">
      <PageHeader
        kicker={`Delivering to ${college.name}`}
        icon={<MapPin className="h-3.5 w-3.5" />}
        title="Explore Restaurants"
        subtitle={`Showing ${filtered.length} of ${restaurants.length} curated partner kitchens available for scheduled campus delivery.`}
        badge={
          college.approvalStatus !== 'APPROVED' ? (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
              Preview catalog — college pending approval
            </span>
          ) : undefined
        }
      />

      {/* Unified Filter & Search Card */}
      <div className="wolfy-card space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurants, dishes (e.g. masala dosa, biryani, waffle)..."
              className="wolfy-input pl-10"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={slotFilter}
              onChange={(e) => setSlotFilter(e.target.value)}
              className="wolfy-select w-auto min-w-[140px]"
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
              className="wolfy-select w-auto min-w-[165px]"
            >
              <option value="popular">Sort: Popular</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="time">Sort: Fastest Prep</option>
              <option value="price">Sort: Budget First</option>
            </select>
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`wolfy-chip h-[42px] ${
                vegOnly ? 'border-[#0F8A5F] bg-[#0F8A5F] text-white hover:text-white hover:border-[#0F8A5F]' : ''
              }`}
            >
              Pure Veg
            </button>
            <button
              type="button"
              onClick={() => setCampusOnly((v) => !v)}
              className={`wolfy-chip h-[42px] ${campusOnly ? 'wolfy-chip-orange' : ''}`}
            >
              <Sparkles className="h-3.5 w-3.5" /> Campus Special
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-[#F1EBE3] pt-3 pb-0.5">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" />
          {FOOD_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`wolfy-chip h-8 text-xs ${category === cat ? 'wolfy-chip-active' : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="wolfy-card py-14 text-center">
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
            className="wolfy-btn-primary mt-5"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <motion.div
          key={`${category}-${slotFilter}-${vegOnly}-${campusOnly}-${sortBy}`}
          initial={{ opacity: 0.65, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: WOLFY_EASE }}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {filtered.map((r) => (
            <RestaurantCard key={r.id} restaurant={r} onViewMenu={onOpenRestaurant} />
          ))}
        </motion.div>
      )}
    </div>
  )
}
