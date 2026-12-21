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
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#EAE2D8] bg-white shadow-[0_2px_10px_rgba(23,35,61,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#FC8019]/50 hover:shadow-[0_10px_26px_rgba(23,35,61,0.09)]"
    >
      {/* Strict 16:10 image ratio across every restaurant grid */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-[#F5EFE8]">
        <FoodImage
          src={restaurant.image}
          fallback={restaurant.fallbackImage}
          alt={restaurant.name}
          className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-[1.04]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />

        {/* Top badges & Save */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {restaurant.campusSpecial && (
              <span className="wolfy-badge-shine rounded-md bg-[#FC8019] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-xs">
                Campus Special
              </span>
            )}
            {restaurant.vegOnly && (
              <span className="rounded-md bg-[#0F8A5F] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-xs">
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
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full backdrop-blur-sm transition ${
              saved ? 'bg-[#FC8019] text-white' : 'bg-black/40 text-white hover:bg-black/65'
            }`}
          >
            <Heart
              key={saved ? 'saved' : 'unsaved'}
              className={`h-4 w-4 ${saved ? 'wolfy-heart-pop' : ''}`}
              fill={saved ? 'currentColor' : 'none'}
            />
          </button>
        </div>

        {/* Bottom offer strip */}
        {restaurant.studentOffer && (
          <div className="absolute bottom-2.5 left-3 right-3 flex items-center gap-1.5 text-white">
            <Tag className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
            <span className="truncate text-xs font-bold tracking-tight drop-shadow-xs">
              {restaurant.studentOffer}
            </span>
          </div>
        )}
      </div>

      {/* Standardized card body */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2.5">
          <h3 className="wolfy-card-title line-clamp-1 transition group-hover:text-[#FC8019]">
            {restaurant.name}
          </h3>
          <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md bg-[#0F8A5F] px-1.5 text-[11px] font-bold text-white">
            <Star className="h-3 w-3 fill-white" />
            {restaurant.rating.toFixed(1)}
          </span>
        </div>

        <p className="mt-1 line-clamp-1 text-[13px] font-medium text-slate-500">
          {restaurant.cuisines.join(' · ')}
        </p>

        <div className="mt-2.5 flex items-center gap-2 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" /> {restaurant.prepTime}
          </span>
          <span className="text-slate-300">•</span>
          <span>₹{restaurant.avgPriceForTwo} for two</span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-400">{restaurant.priceRange}</span>
        </div>

        <div className="mt-3 flex min-h-[24px] flex-wrap gap-1.5">
          {restaurant.availableSlots.slice(0, 3).map((slot) => (
            <span
              key={slot}
              className="rounded-md bg-[#FFF1E6] px-2 py-0.5 text-[10.5px] font-semibold text-[#D9660A]"
            >
              {slot}
            </span>
          ))}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#F1EBE3] pt-3.5">
          <span className="truncate text-[11.5px] font-medium text-slate-500">
            {restaurant.area} · {restaurant.reviewsCount} ratings
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onViewMenu(restaurant.id)
            }}
            className="wolfy-btn-navy wolfy-btn-sm shrink-0 hover:bg-[#FC8019] hover:border-[#FC8019]"
          >
            View Menu
          </button>
        </div>
      </div>
    </article>
  )
}
