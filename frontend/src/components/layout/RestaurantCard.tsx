import { Clock, Heart, Star, Tag } from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { FoodImage } from '../ui/FoodImage'
import type { RestaurantRecord } from '../../types/app'

export function RestaurantCard({
  restaurant,
  onViewMenu,
}: {
  restaurant: RestaurantRecord
  onViewMenu: (id: string) => void
}) {
  const demoUser = useWolfyStore((s) => s.currentDemoUser)
  const toggleFavourite = useWolfyStore((s) => s.toggleFavouriteRestaurant)
  const saved = Boolean(demoUser?.favouriteRestaurantIds.includes(restaurant.id))

  return (
    <article
      onClick={() => onViewMenu(restaurant.id)}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#ECE6DE] bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#FC8019]/40 hover:shadow-lg"
    >
      <div className="relative h-48 overflow-hidden bg-slate-100">
        <FoodImage
          src={restaurant.image}
          fallback={restaurant.fallbackImage}
          alt={restaurant.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-black/15" />

        {/* Top badges */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {restaurant.campusSpecial && (
              <span className="rounded-full bg-[#FC8019] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-xs">
                Campus Special
              </span>
            )}
            {restaurant.vegOnly && (
              <span className="rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-xs">
                Pure Veg
              </span>
            )}
          </div>
          <button
            type="button"
            aria-label={saved ? `Remove ${restaurant.name} from favourites` : `Save ${restaurant.name}`}
            onClick={(e) => {
              e.stopPropagation()
              toggleFavourite(restaurant.id)
            }}
            className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition ${
              saved ? 'bg-[#FC8019] text-white' : 'bg-black/40 text-white hover:bg-black/60'
            }`}
          >
            <Heart className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
          </button>
        </div>

        {/* Bottom offer overlay */}
        {restaurant.studentOffer && (
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center gap-1.5 text-white">
            <Tag className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
            <span className="truncate text-xs font-extrabold tracking-tight drop-shadow-sm">
              {restaurant.studentOffer}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display line-clamp-1 text-[16px] font-bold text-[#17233D] group-hover:text-[#FC8019]">
            {restaurant.name}
          </h3>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-1.5 py-0.5 text-xs font-bold text-white">
            <Star className="h-3 w-3 fill-white" />
            {restaurant.rating.toFixed(1)}
          </span>
        </div>

        <p className="mt-1 line-clamp-1 text-xs font-medium text-slate-500">
          {restaurant.cuisines.join(' · ')}
        </p>

        <div className="mt-2.5 flex items-center gap-3 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#FC8019]" /> {restaurant.prepTime}
          </span>
          <span>·</span>
          <span>₹{restaurant.avgPriceForTwo} for two</span>
          <span>·</span>
          <span className="text-slate-400">{restaurant.priceRange}</span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {restaurant.availableSlots.slice(0, 3).map((slot) => (
            <span
              key={slot}
              className="rounded-md bg-[#FFF1E6] px-2 py-0.5 text-[10px] font-bold text-[#D9660A]"
            >
              {slot}
            </span>
          ))}
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-[11px] font-medium text-slate-400">
            {restaurant.area} · {restaurant.reviewsCount} ratings
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onViewMenu(restaurant.id)
            }}
            className="rounded-lg bg-[#17233D] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#FC8019]"
          >
            View Menu
          </button>
        </div>
      </div>
    </article>
  )
}
