import { useState, type FormEvent } from 'react'
import {
  BadgeCheck,
  Clock,
  Heart,
  MapPin,
  Package,
  RotateCcw,
  Sparkles,
  Tag,
  UserRound,
  Wallet,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { useAuthStore } from '../../store/authStore'
import { RestaurantCard } from '../layout/RestaurantCard'
import { OrderStatusBadge } from '../ui/StatusBadge'
import { RoleDashboards } from '../RoleDashboards'
import type { RouteView } from '../../types/app'

export function StudentDashboardPage({
  onNavigate,
  onOpenRestaurant,
  onSelectOrder,
  onOpenFoxy,
}: {
  onNavigate: (view: RouteView) => void
  onOpenRestaurant: (id: string) => void
  onSelectOrder: (orderId: string) => void
  onOpenFoxy: () => void
}) {
  const demoUser = useWolfyStore((s) => s.currentDemoUser)
  const updateDemoProfile = useWolfyStore((s) => s.updateDemoProfile)
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const batches = useWolfyStore((s) => s.batches)
  const orders = useWolfyStore((s) => s.orders)
  const restaurants = useWolfyStore((s) => s.restaurants)
  const coupons = useWolfyStore((s) => s.coupons)
  const reorderItems = useWolfyStore((s) => s.reorderItems)
  const backendUser = useAuthStore((s) => s.user)

  const [tab, setTab] = useState<'overview' | 'profile' | 'favourites' | 'backend'>('overview')
  const [name, setName] = useState(demoUser?.fullName ?? 'Guest Student')
  const [phone, setPhone] = useState(demoUser?.phone ?? '')
  const [department, setDepartment] = useState(demoUser?.department ?? '')
  const [yearOfStudy, setYearOfStudy] = useState(demoUser?.yearOfStudy ?? '3rd Year')

  const college = colleges.find((c) => c.id === (demoUser?.collegeId ?? selectedCollegeId)) ?? colleges[0]
  const dinnerBatch = batches.find((b) => b.collegeId === college.id && b.slotName === 'Dinner')
  const favRestaurants = restaurants.filter((r) => demoUser?.favouriteRestaurantIds.includes(r.id))
  const myOrders = demoUser ? orders.filter((o) => o.studentId === demoUser.id) : orders

  const handleSave = (e: FormEvent) => {
    e.preventDefault()
    updateDemoProfile({ fullName: name, phone, department, yearOfStudy })
  }

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-[#17233D] p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#FC8019] px-2.5 py-0.5 text-[11px] font-bold">
              Student Dashboard
            </span>
            {demoUser?.collegeVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                <BadgeCheck className="h-3.5 w-3.5" /> College Verified
              </span>
            ) : (
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                {demoUser ? 'Verification Pending' : 'Preview Mode (Sign In for full access)'}
              </span>
            )}
          </div>
          <h1 className="font-display mt-3 text-2xl font-extrabold sm:text-3xl">
            Hi, {demoUser?.fullName ?? backendUser?.fullName ?? 'Campus Foodie'}!
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-[#FC8019]" /> {college.name}</span>
            {demoUser && <span>· {demoUser.studentIdCode} · {demoUser.department}</span>}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenFoxy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/25"
          >
            <Sparkles className="h-4 w-4 text-[#FC8019]" /> Ask FOXY
          </button>
          <button
            type="button"
            onClick={() => onNavigate('restaurants')}
            className="rounded-xl bg-[#FC8019] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#E06B0A]"
          >
            Order Food
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview' as const, label: 'Overview' },
          { id: 'favourites' as const, label: `Favourites (${favRestaurants.length})` },
          { id: 'profile' as const, label: 'Profile & Locations' },
          ...(backendUser ? [{ id: 'backend' as const, label: 'Live Spring Boot Portal' }] : []),
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === t.id ? 'bg-[#17233D] text-white' : 'border border-[#E5DDD2] bg-white text-[#17233D]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5">
              <Wallet className="h-5 w-5 text-[#FC8019]" />
              <p className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">
                ₹{demoUser?.walletBalance ?? 0}
              </p>
              <p className="text-xs text-slate-500">Campus Rewards Wallet</p>
            </div>
            <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5">
              <Clock className="h-5 w-5 text-[#FC8019]" />
              <p className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">
                {dinnerBatch ? `${dinnerBatch.participants.length}/${dinnerBatch.minParticipants}` : '—'}
              </p>
              <p className="text-xs text-slate-500">Tonight&apos;s Dinner Batch</p>
            </div>
            <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5">
              <Package className="h-5 w-5 text-[#FC8019]" />
              <p className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">{myOrders.length}</p>
              <p className="text-xs text-slate-500">Total Orders</p>
            </div>
            <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5">
              <Tag className="h-5 w-5 text-[#FC8019]" />
              <p className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">
                {coupons.filter((c) => c.active).length}
              </p>
              <p className="text-xs text-slate-500">Active Campus Offers</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Recent Orders */}
            <div className="rounded-2xl border border-[#ECE6DE] bg-white p-6 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#17233D]">Recent Orders</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="text-xs font-bold text-[#FC8019] hover:underline"
                >
                  View All →
                </button>
              </div>
              <div className="space-y-3">
                {myOrders.slice(0, 4).map((o) => (
                  <div
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ECE6DE] bg-[#FFF9F3]/60 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#17233D]">{o.orderCode}</span>
                        <OrderStatusBadge status={o.status} />
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#17233D]">{o.restaurantName}</p>
                      <p className="text-xs text-slate-500">
                        {o.slotName} · ₹{o.total} · PIN {o.pickupCode}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectOrder(o.id)}
                        className="rounded-lg border border-[#E5DDD2] bg-white px-3 py-1.5 text-xs font-bold text-[#17233D]"
                      >
                        Track
                      </button>
                      <button
                        type="button"
                        onClick={() => reorderItems(o)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FC8019] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <RotateCcw className="h-3 w-3" /> Reorder
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Available Student Discounts */}
            <div className="rounded-2xl border border-[#ECE6DE] bg-white p-6 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-[#17233D]">Your Coupons</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('offers')}
                  className="text-xs font-bold text-[#FC8019] hover:underline"
                >
                  All Offers →
                </button>
              </div>
              <div className="space-y-3">
                {coupons.slice(0, 4).map((c) => (
                  <div key={c.id} className="rounded-xl border border-dashed border-[#FC8019]/50 bg-[#FFF9F3] p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-extrabold text-[#17233D]">{c.code}</span>
                      <span className="text-[10px] font-bold text-[#D9660A]">{c.tag}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{c.title} (min ₹{c.minOrderValue})</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'favourites' && (
        <div>
          {favRestaurants.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5DDD2] bg-white p-12 text-center">
              <Heart className="mx-auto h-8 w-8 text-[#FC8019]" />
              <p className="mt-2 font-bold text-[#17233D]">No favourite restaurants yet</p>
              <p className="mt-1 text-xs text-slate-500">Tap the heart icon on any restaurant card to save it here.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {favRestaurants.map((r) => (
                <RestaurantCard key={r.id} restaurant={r} onViewMenu={onOpenRestaurant} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-6 lg:col-span-7">
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#17233D]">
              <UserRound className="h-5 w-5 text-[#FC8019]" /> Update Profile
            </h2>
            {!demoUser ? (
              <p className="text-sm text-slate-500">
                Sign in with a student account to edit profile details.
                <button type="button" onClick={() => onNavigate('login')} className="ml-2 font-bold text-[#FC8019] underline">
                  Go to Login
                </button>
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label>
                    <span className="mb-1 block text-xs font-bold text-[#17233D]">Full Name</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                  </label>
                  <label>
                    <span className="mb-1 block text-xs font-bold text-[#17233D]">Phone</span>
                    <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                  </label>
                  <label>
                    <span className="mb-1 block text-xs font-bold text-[#17233D]">Department</span>
                    <input value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                  </label>
                  <label>
                    <span className="mb-1 block text-xs font-bold text-[#17233D]">Year of Study</span>
                    <input value={yearOfStudy} onChange={(e) => setYearOfStudy(e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
                  </label>
                </div>
                <button type="submit" className="rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white">
                  Save Changes
                </button>
              </>
            )}
          </form>

          <div className="rounded-2xl border border-[#ECE6DE] bg-white p-6 lg:col-span-5">
            <h2 className="font-display mb-3 text-lg font-bold text-[#17233D]">Saved Campus Pickup Spots</h2>
            <ul className="space-y-2.5">
              {(demoUser?.savedLocations ?? [college.deliveryLocation]).map((loc) => (
                <li key={loc} className="flex items-center gap-2 rounded-xl bg-[#FFF9F3] p-3 text-sm font-medium text-[#17233D]">
                  <MapPin className="h-4 w-4 text-[#FC8019]" /> {loc}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {tab === 'backend' && backendUser && (
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-4">
          <RoleDashboards onNavigate={() => onNavigate('home')} />
        </div>
      )}
    </div>
  )
}
