import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  Clock,
  Heart,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { FoodImage } from '../ui/FoodImage'
import { VegIndicator } from '../ui/StatusBadge'
import { AnimatedNumber, WOLFY_EASE } from '../ui/MotionPrimitives'
import type { MenuItemRecord, RouteView } from '../../types/app'

export function RestaurantDetailPage({
  restaurantId,
  onNavigate,
}: {
  restaurantId: string
  onNavigate: (view: RouteView) => void
}) {
  const restaurants = useWolfyStore((s) => s.restaurants)
  const menuItems = useWolfyStore((s) => s.menuItems)
  const cart = useWolfyStore((s) => s.cart)
  const addToCart = useWolfyStore((s) => s.addToCart)
  const updateCartQty = useWolfyStore((s) => s.updateCartQty)
  const setCartDrawerOpen = useWolfyStore((s) => s.setCartDrawerOpen)
  const demoUser = useWolfyStore((s) => s.currentDemoUser)
  const toggleFavourite = useWolfyStore((s) => s.toggleFavouriteRestaurant)

  const restaurant = restaurants.find((r) => r.id === restaurantId) ?? restaurants[0]
  const items = useMemo(
    () => menuItems.filter((m) => m.restaurantId === restaurant.id),
    [menuItems, restaurant.id],
  )

  const [menuCat, setMenuCat] = useState('All')
  const [dishSearch, setDishSearch] = useState('')
  const [vegOnly, setVegOnly] = useState(false)
  const [conflictItem, setConflictItem] = useState<{ item: MenuItemRecord; existing: string } | null>(null)

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(items.map((i) => i.category)))],
    [items],
  )

  const visibleItems = useMemo(() => {
    const q = dishSearch.trim().toLowerCase()
    return items.filter((item) => {
      if (menuCat !== 'All' && item.category !== menuCat) return false
      if (vegOnly && !item.veg) return false
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) return false
      return true
    })
  }, [items, menuCat, vegOnly, dishSearch])

  const cartQtyFor = (itemId: string) => cart.find((c) => c.menuItemId === itemId)?.quantity ?? 0
  const cartCount = cart.reduce((a, c) => a + c.quantity, 0)
  const cartSubtotal = cart.reduce((a, c) => a + c.price * c.quantity, 0)
  const isFav = Boolean(demoUser?.favouriteRestaurantIds.includes(restaurant.id))

  const handleAdd = (item: MenuItemRecord) => {
    const res = addToCart(item, restaurant, false)
    if (res.conflict) {
      setConflictItem({ item, existing: res.existingRestaurantName ?? 'another restaurant' })
    }
  }

  return (
    <div className="wolfy-page pb-28">
      <button
        type="button"
        onClick={() => onNavigate('restaurants')}
        className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#17233D] transition hover:text-[#FC8019]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Restaurants
      </button>

      {/* Banner */}
      <div className="overflow-hidden rounded-[20px] border border-[#EAE2D8] bg-white shadow-[0_2px_10px_rgba(23,35,61,0.04)]">
        <div className="relative h-56 sm:h-64">
          <FoodImage
            src={restaurant.bannerImage}
            fallback={restaurant.fallbackImage}
            alt={restaurant.name}
            loading="eager"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#17233D]/85 via-[#17233D]/30 to-transparent" />
          <div className="absolute right-4 top-4 flex gap-2">
            <button
              type="button"
              onClick={() => toggleFavourite(restaurant.id)}
              className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-sm transition ${
                isFav ? 'bg-[#FC8019] text-white' : 'bg-black/40 text-white hover:bg-black/60'
              }`}
              aria-label="Toggle favourite"
            >
              <Heart
                key={isFav ? 'fav-on' : 'fav-off'}
                className={`h-5 w-5 ${isFav ? 'wolfy-heart-pop' : ''}`}
                fill={isFav ? 'currentColor' : 'none'}
              />
            </button>
          </div>
          <div className="absolute bottom-5 left-5 right-5 text-white">
            <div className="mb-2 flex flex-wrap gap-2">
              {restaurant.campusSpecial && (
                <span className="rounded-full bg-[#FC8019] px-2.5 py-0.5 text-[11px] font-bold">
                  Campus Special
                </span>
              )}
              {restaurant.vegOnly && (
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold">
                  Pure Veg
                </span>
              )}
              <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-sm">
                {restaurant.isOpen ? 'Accepting Batch Orders' : 'Currently Closed'}
              </span>
            </div>
            <h1 className="font-display text-2xl font-extrabold sm:text-4xl">{restaurant.name}</h1>
            <p className="mt-1 text-sm text-slate-200">{restaurant.tagline}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-12 sm:p-6">
          <div className="space-y-2 sm:col-span-8">
            <p className="text-sm leading-relaxed text-slate-600">{restaurant.description}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs font-semibold text-slate-700">
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-white">
                <Star className="h-3.5 w-3.5 fill-white" /> {restaurant.rating.toFixed(1)} ({restaurant.reviewsCount})
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-4 w-4 text-[#FC8019]" /> Prep: {restaurant.prepTime}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4 text-[#FC8019]" /> {restaurant.area} ({restaurant.distanceKm} km)
              </span>
              <span>₹{restaurant.avgPriceForTwo} for two</span>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {restaurant.availableSlots.map((slot) => (
                <span key={slot} className="rounded-md bg-[#FFF1E6] px-2.5 py-1 text-[11px] font-bold text-[#D9660A]">
                  {slot} Slot
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-col justify-center rounded-2xl border border-[#FCD5B5] bg-[#FFF9F3] p-4 sm:col-span-4">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-[#FC8019]">
              <Tag className="h-3.5 w-3.5" /> Exclusive Student Offer
            </span>
            <p className="mt-1 text-sm font-extrabold text-[#17233D]">{restaurant.studentOffer}</p>
            <button
              type="button"
              onClick={() => onNavigate('offers')}
              className="mt-2 w-fit text-xs font-bold text-[#FC8019] hover:underline"
            >
              Browse all coupons →
            </button>
          </div>
        </div>
      </div>

      {/* Menu Filters */}
      <div className="wolfy-card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={dishSearch}
            onChange={(e) => setDishSearch(e.target.value)}
            placeholder="Search menu items..."
            className="wolfy-input pl-10"
          />
        </div>
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`wolfy-chip h-9 ${
              vegOnly ? 'border-[#0F8A5F] bg-[#0F8A5F] text-white hover:text-white' : ''
            }`}
          >
            Veg Only
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setMenuCat(cat)}
              className={`wolfy-chip h-9 ${menuCat === cat ? 'wolfy-chip-active' : ''}`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Menu List */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleItems.map((item) => {
          const qty = cartQtyFor(item.id)
          return (
            <article
              key={item.id}
              className={`flex gap-4 rounded-2xl border border-[#ECE6DE] bg-white p-4 shadow-xs transition ${
                item.available ? 'hover:border-[#FC8019]/40' : 'opacity-60'
              }`}
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-center gap-2">
                  <VegIndicator veg={item.veg} />
                  {item.bestseller && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-[#FFF1E6] px-1.5 py-0.5 text-[10px] font-bold text-[#D9660A]">
                      <Sparkles className="h-2.5 w-2.5" /> Bestseller
                    </span>
                  )}
                  {!item.available && (
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                      Sold Out
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-[15px] font-bold text-[#17233D]">{item.name}</h3>
                <p className="mt-1 text-sm font-extrabold text-[#17233D]">₹{item.price}</p>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{item.description}</p>
              </div>
              <div className="flex shrink-0 flex-col items-center gap-2">
                <div className="h-24 w-24 overflow-hidden rounded-xl bg-slate-100">
                  <FoodImage
                    src={item.image}
                    fallback={item.fallbackImage}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                </div>
                {qty > 0 ? (
                  <div className="wolfy-pop flex items-center rounded-xl border border-[#FC8019] bg-[#FFF1E6] px-1 py-0.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#FC8019] transition hover:bg-white active:scale-90"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span
                      key={qty}
                      className="wolfy-pop min-w-[22px] text-center text-xs font-extrabold tabular-nums text-[#17233D]"
                    >
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#FC8019] transition hover:bg-white active:scale-90"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!item.available}
                    onClick={() => handleAdd(item)}
                    className="w-24 rounded-xl border border-[#FC8019] bg-white py-1.5 text-xs font-extrabold text-[#FC8019] transition hover:bg-[#FC8019] hover:text-white disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-400"
                  >
                    {item.available ? 'ADD +' : 'Unavailable'}
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>

      {/* Floating Cart Bar */}
      <AnimatePresence>
      {cartCount > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.26, ease: WOLFY_EASE }}
          className="fixed bottom-20 left-4 right-4 z-30 mx-auto max-w-xl md:bottom-6"
        >
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-[#FC8019] px-5 py-3.5 text-white shadow-2xl transition hover:bg-[#E06B0A]"
          >
            <div className="flex items-center gap-3 text-left">
              <ShoppingBag className="h-5 w-5" />
              <div>
                <p className="text-xs font-semibold text-white/90">
                  <AnimatedNumber value={cartCount} /> item{cartCount === 1 ? '' : 's'} in cart
                </p>
                <p className="text-sm font-extrabold">
                  <AnimatedNumber value={cartSubtotal} prefix="₹" /> + taxes
                </p>
              </div>
            </div>
            <span className="text-sm font-extrabold">View Cart →</span>
          </button>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Restaurant Switch Conflict Modal */}
      {conflictItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17233D]/55 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-lg font-extrabold text-[#17233D]">Replace cart items?</h3>
            <p className="mt-2 text-sm text-slate-600">
              Your cart already has items from <strong>{conflictItem.existing}</strong>. Do you want to clear it and start a fresh order from <strong>{restaurant.name}</strong>?
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConflictItem(null)}
                className="flex-1 rounded-xl border border-[#E5DDD2] py-2.5 text-xs font-bold text-[#17233D]"
              >
                Keep Current
              </button>
              <button
                type="button"
                onClick={() => {
                  addToCart(conflictItem.item, restaurant, true)
                  setConflictItem(null)
                }}
                className="flex-1 rounded-xl bg-[#FC8019] py-2.5 text-xs font-bold text-white"
              >
                Yes, Start Fresh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
