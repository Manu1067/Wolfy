import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ChefHat,
  IndianRupee,
  MapPin,
  Package,
  Search,
  Star,
  Store,
  Trash2,
  XCircle,
} from 'lucide-react'
import { LOCAL_FALLBACKS } from '../../data/foodImages'
import { useAuthStore } from '../../store/authStore'
import { useWolfyStore } from '../../store/wolfyStore'
import type { RouteView } from '../../types/app'
import { BarChartCard } from '../ui/Charts'
import { FoodImage } from '../ui/FoodImage'
import { PortalAccessDenied } from '../ui/PortalAccessDenied'
import { OrderStatusBadge, VegIndicator } from '../ui/StatusBadge'
import { AnimatedNumber } from '../ui/MotionPrimitives'

export function PartnerDashboardPage({
  onNavigate,
}: {
  onNavigate?: (view: RouteView) => void
}) {
  const demoUser = useWolfyStore((s) => s.currentDemoUser)
  const backendUser = useAuthStore((s) => s.user)
  const isAuthorizedPartner = demoUser?.role === 'RESTAURANT_PARTNER'

  const restaurants = useWolfyStore((s) => s.restaurants)
  const menuItems = useWolfyStore((s) => s.menuItems)
  const orders = useWolfyStore((s) => s.orders)
  const updateMenuItem = useWolfyStore((s) => s.updateMenuItem)
  const deleteMenuItem = useWolfyStore((s) => s.deleteMenuItem)
  const updateRestaurant = useWolfyStore((s) => s.updateRestaurant)
  const advanceOrderStatus = useWolfyStore((s) => s.advanceOrderStatus)
  const cancelOrderWithRefund = useWolfyStore((s) => s.cancelOrderWithRefund)

  const [selectedRestId, setSelectedRestId] = useState(restaurants[0]?.id ?? '')
  const [menuSearch, setMenuSearch] = useState('')

  const restaurant = restaurants.find((r) => r.id === selectedRestId) ?? restaurants[0]
  const myMenu = useMemo(
    () => menuItems.filter((m) => m.restaurantId === restaurant?.id),
    [menuItems, restaurant?.id],
  )
  const filteredMenu = useMemo(() => {
    const q = menuSearch.trim().toLowerCase()
    if (!q) return myMenu
    return myMenu.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q),
    )
  }, [menuSearch, myMenu])

  const myOrders = orders.filter((o) => o.restaurantId === restaurant?.id)
  const revenue = myOrders.reduce((acc, o) => acc + o.subtotal, 0)

  if (!isAuthorizedPartner) {
    return (
      <PortalAccessDenied
        portalName="Restaurant Partner Portal"
        requiredRoleLabel="Restaurant Partner"
        currentRole={demoUser?.role ?? backendUser?.role ?? null}
        description="Kitchen order acceptance, slot prep status updates, and menu stock controls are restricted to authorized Restaurant Partner accounts."
        onNavigate={onNavigate}
      />
    )
  }

  return (
    <div className="wolfy-page">
      {/* Compact Hero Section */}
      <section className="overflow-hidden rounded-[22px] border border-[#EAE2D8] bg-[#17233D] text-white shadow-[0_10px_28px_rgba(23,35,61,0.12)]">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-4 p-6 sm:p-7 lg:col-span-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FFB477]">
                <Store className="h-3.5 w-3.5" /> WOLFY Partner Portal
              </span>
              <h1 className="font-display mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {restaurant?.name ?? 'Partner Kitchen'}
              </h1>
              <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-slate-300 sm:text-sm">
                Manage campus slot preparation, toggle item stock in real time, and track kitchen performance across scheduled batches.
              </p>
              {restaurant && (
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-amber-300">
                    <Star className="h-3.5 w-3.5 fill-amber-300" /> {restaurant.rating}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#FC8019]" /> {restaurant.area}
                  </span>
                  <span className="text-slate-400">· {restaurant.cuisines.join(', ')}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <select
                value={selectedRestId}
                onChange={(e) => setSelectedRestId(e.target.value)}
                aria-label="Select partner restaurant"
                className="h-10 min-w-[220px] rounded-[10px] border border-white/20 bg-white px-3 text-xs font-bold text-[#17233D] outline-none"
              >
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              {restaurant && (
                <button
                  type="button"
                  onClick={() => updateRestaurant(restaurant.id, { isOpen: !restaurant.isOpen })}
                  className={
                    restaurant.isOpen
                      ? 'wolfy-btn-primary border-[#0F8A5F] bg-[#0F8A5F] hover:border-emerald-700 hover:bg-emerald-700'
                      : 'wolfy-btn-secondary'
                  }
                >
                  {restaurant.isOpen ? '● Accepting Orders' : 'Paused'}
                </button>
              )}
            </div>
          </div>

          <div className="relative min-h-[180px] overflow-hidden bg-[#223254] lg:col-span-5">
            {restaurant && (
              <FoodImage
                key={restaurant.id}
                src={restaurant.bannerImage}
                fallback={restaurant.fallbackImage ?? LOCAL_FALLBACKS.biryani}
                alt={`${restaurant.name} kitchen showcase`}
                loading="eager"
                className="h-full max-h-[240px] w-full object-cover lg:max-h-none"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#17233D]/70 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#17233D]/60 lg:via-transparent" />
            <div className="absolute right-3 bottom-3 rounded-lg bg-[#17233D]/85 px-2.5 py-1 text-[10px] font-semibold text-slate-200 backdrop-blur-xs">
              Sample kitchen preview
            </div>
          </div>
        </div>
      </section>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="wolfy-stat-card">
          <div className="wolfy-stat-icon">
            <Package className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-2xl font-bold tabular-nums text-[#17233D]">
              <AnimatedNumber value={myOrders.length} />
            </p>
            <p className="text-xs font-medium text-slate-500">Incoming Orders</p>
          </div>
        </div>
        <div className="wolfy-stat-card">
          <div className="wolfy-stat-icon">
            <IndianRupee className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-2xl font-bold tabular-nums text-[#17233D]">
              ₹{revenue.toLocaleString('en-IN')}
            </p>
            <p className="text-xs font-medium text-slate-500">Order Subtotal</p>
          </div>
        </div>
        <div className="wolfy-stat-card">
          <div className="wolfy-stat-icon">
            <ChefHat className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-2xl font-bold tabular-nums text-[#17233D]">
              {myMenu.length}
            </p>
            <p className="text-xs font-medium text-slate-500">Menu Dishes</p>
          </div>
        </div>
        <div className="wolfy-stat-card">
          <div className="wolfy-stat-icon bg-[#ECFDF5] text-[#0F8A5F]">
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div>
            <p className="font-display text-2xl font-bold tabular-nums text-[#17233D]">
              {myMenu.filter((m) => m.available).length}
            </p>
            <p className="text-xs font-medium text-slate-500">Items In Stock</p>
          </div>
        </div>
      </div>

      {/* Balanced Operations & Menu Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Incoming Orders + Dish Performance Analytics */}
        <div className="space-y-5 lg:col-span-5">
          <div className="space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#17233D]">
                Incoming &amp; Collective Orders
              </h2>
              <span className="rounded-full bg-[#FFF3E8] px-2.5 py-0.5 text-[11px] font-bold text-[#FC8019]">
                {myOrders.length} active
              </span>
            </div>

            {myOrders.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E5DDD2] bg-[#FFF9F3] p-5 text-center">
                <Package className="mx-auto mb-2 h-6 w-6 text-[#FC8019]" />
                <p className="text-xs font-semibold text-[#17233D]">No orders for this kitchen yet</p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Switch restaurants above or place a scheduled campus order to test live prep actions.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((o) => (
                  <div
                    key={o.id}
                    className="space-y-3 rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs font-bold text-[#FC8019]">
                          {o.orderCode} · {o.slotName}
                        </p>
                        <p className="text-sm font-bold text-[#17233D]">
                          {o.studentName} ({o.collegeName})
                        </p>
                      </div>
                      <OrderStatusBadge status={o.status} />
                    </div>
                    <p className="text-xs text-slate-600">
                      {o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')} —{' '}
                      <strong>₹{o.subtotal}</strong>
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {o.status === 'PLACED' && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              advanceOrderStatus(o.id, 'CONFIRMED', 'Accepted by restaurant partner')
                            }
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white"
                          >
                            Accept Order
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelOrderWithRefund(o.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {o.status === 'CONFIRMED' && (
                        <button
                          type="button"
                          onClick={() =>
                            advanceOrderStatus(o.id, 'PREPARING', 'Kitchen started preparation')
                          }
                          className="rounded-lg bg-[#FC8019] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Start Preparing
                        </button>
                      )}
                      {o.status === 'PREPARING' && (
                        <button
                          type="button"
                          onClick={() =>
                            advanceOrderStatus(
                              o.id,
                              'DISPATCHED',
                              'Handed over to campus carrier',
                            )
                          }
                          className="rounded-lg bg-[#17233D] px-3 py-1.5 text-xs font-bold text-white"
                        >
                          Mark Ready &amp; Dispatched
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <BarChartCard
            title="Top Performing Dishes (Demo)"
            data={myMenu.slice(0, 4).map((m, i) => ({ label: m.name, value: 42 - i * 8 }))}
          />
        </div>

        {/* Right Column: Simplified Menu Management + Search + Dish Images */}
        <div className="space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-[#17233D]">Menu Management</h2>
              <p className="text-xs text-slate-500">
                Search existing dishes and toggle live stock status. Thumbnails are representative dish imagery.
              </p>
            </div>
            <div className="relative min-w-[220px]">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search dish or category..."
                aria-label="Search menu dishes"
                className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFFDFB] py-2 pr-3 pl-8 text-xs text-[#17233D] outline-none focus:border-[#FC8019]"
              />
            </div>
          </div>

          {filteredMenu.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5DDD2] bg-[#FFF9F3] p-8 text-center">
              <p className="text-sm font-semibold text-[#17233D]">No matching dishes found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try a different keyword or clear the menu search filter.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredMenu.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#ECE6DE] bg-[#FFFDFB] p-3 transition hover:border-[#FC8019]/40 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <FoodImage
                      key={item.id}
                      src={item.image}
                      fallback={item.fallbackImage}
                      alt={item.name}
                      className="h-16 w-16 shrink-0 rounded-xl border border-[#ECE6DE] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <VegIndicator veg={item.veg} />
                        <p className="truncate text-sm font-bold text-[#17233D]">{item.name}</p>
                        {item.bestseller && (
                          <span className="shrink-0 rounded-full bg-[#FFF3E8] px-2 py-0.5 text-[10px] font-bold text-[#FC8019]">
                            Bestseller
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {item.category} · <strong className="text-[#17233D]">₹{item.price}</strong>
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => updateMenuItem(item.id, { available: !item.available })}
                      className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                        item.available
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                      }`}
                    >
                      {item.available ? 'In Stock' : 'Sold Out'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMenuItem(item.id)}
                      className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                      aria-label="Delete item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
