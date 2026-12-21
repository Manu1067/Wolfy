import { useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  ChefHat,
  IndianRupee,
  Package,
  Plus,
  Store,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { FOOD_PHOTOS, LOCAL_FALLBACKS } from '../../data/foodImages'
import { BarChartCard } from '../ui/Charts'
import { OrderStatusBadge, VegIndicator } from '../ui/StatusBadge'

export function PartnerDashboardPage() {
  const restaurants = useWolfyStore((s) => s.restaurants)
  const menuItems = useWolfyStore((s) => s.menuItems)
  const orders = useWolfyStore((s) => s.orders)
  const addMenuItem = useWolfyStore((s) => s.addMenuItem)
  const updateMenuItem = useWolfyStore((s) => s.updateMenuItem)
  const deleteMenuItem = useWolfyStore((s) => s.deleteMenuItem)
  const updateRestaurant = useWolfyStore((s) => s.updateRestaurant)
  const advanceOrderStatus = useWolfyStore((s) => s.advanceOrderStatus)
  const cancelOrderWithRefund = useWolfyStore((s) => s.cancelOrderWithRefund)

  const [selectedRestId, setSelectedRestId] = useState(restaurants[0]?.id ?? '')
  const [itemName, setItemName] = useState('')
  const [itemCat, setItemCat] = useState('Biryani')
  const [itemPrice, setItemPrice] = useState('179')
  const [itemVeg, setItemVeg] = useState(true)
  const [itemDesc, setItemDesc] = useState('')

  const restaurant = restaurants.find((r) => r.id === selectedRestId) ?? restaurants[0]
  const myMenu = menuItems.filter((m) => m.restaurantId === restaurant?.id)
  const myOrders = orders.filter((o) => o.restaurantId === restaurant?.id)
  const revenue = myOrders.reduce((acc, o) => acc + o.subtotal, 0)

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault()
    if (!restaurant || !itemName.trim()) return
    addMenuItem({
      restaurantId: restaurant.id,
      name: itemName.trim(),
      category: itemCat,
      description: itemDesc.trim() || 'Freshly prepared for campus batch delivery.',
      price: Number(itemPrice) || 149,
      veg: itemVeg,
      bestseller: false,
      available: true,
      image: FOOD_PHOTOS.biryani1,
      fallbackImage: LOCAL_FALLBACKS.biryani,
    })
    setItemName('')
    setItemDesc('')
  }

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-[#17233D] p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019] px-3 py-0.5 text-[11px] font-bold">
            <Store className="h-3.5 w-3.5" /> Restaurant Partner Portal
          </span>
          <h1 className="font-display mt-2.5 text-2xl font-extrabold sm:text-3xl">
            {restaurant?.name}
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Manage menu availability, accept collective campus orders, and update kitchen preparation status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedRestId}
            onChange={(e) => setSelectedRestId(e.target.value)}
            className="rounded-xl bg-white px-3.5 py-2.5 text-xs font-bold text-[#17233D]"
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          {restaurant && (
            <button
              type="button"
              onClick={() => updateRestaurant(restaurant.id, { isOpen: !restaurant.isOpen })}
              className={`rounded-xl px-4 py-2.5 text-xs font-bold ${
                restaurant.isOpen ? 'bg-emerald-500 text-white' : 'bg-slate-600 text-white'
              }`}
            >
              {restaurant.isOpen ? '● Accepting Orders' : 'Paused'}
            </button>
          )}
        </div>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5">
          <Package className="h-5 w-5 text-[#FC8019]" />
          <p className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">{myOrders.length}</p>
          <p className="text-xs text-slate-500">Incoming Orders</p>
        </div>
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5">
          <IndianRupee className="h-5 w-5 text-[#FC8019]" />
          <p className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">₹{revenue.toLocaleString('en-IN')}</p>
          <p className="text-xs text-slate-500">Order Subtotal</p>
        </div>
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5">
          <ChefHat className="h-5 w-5 text-[#FC8019]" />
          <p className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">{myMenu.length}</p>
          <p className="text-xs text-slate-500">Menu Dishes</p>
        </div>
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <p className="font-display mt-2 text-2xl font-extrabold text-[#17233D]">
            {myMenu.filter((m) => m.available).length}
          </p>
          <p className="text-xs text-slate-500">Items In Stock</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Incoming Orders */}
        <div className="space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-[#17233D]">Incoming & Collective Orders</h2>
          {myOrders.length === 0 ? (
            <p className="text-sm text-slate-500">No orders placed for this kitchen yet. Switch restaurants or place a test order.</p>
          ) : (
            myOrders.map((o) => (
              <div key={o.id} className="space-y-3 rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-bold text-[#FC8019]">{o.orderCode} · {o.slotName}</p>
                    <p className="text-sm font-bold text-[#17233D]">{o.studentName} ({o.collegeName})</p>
                  </div>
                  <OrderStatusBadge status={o.status} />
                </div>
                <p className="text-xs text-slate-600">
                  {o.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')} — <strong>₹{o.subtotal}</strong>
                </p>
                <div className="flex flex-wrap gap-2">
                  {o.status === 'PLACED' && (
                    <>
                      <button type="button" onClick={() => advanceOrderStatus(o.id, 'CONFIRMED', 'Accepted by restaurant partner')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white">Accept Order</button>
                      <button type="button" onClick={() => cancelOrderWithRefund(o.id)} className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600"><XCircle className="h-3.5 w-3.5" /> Reject</button>
                    </>
                  )}
                  {o.status === 'CONFIRMED' && (
                    <button type="button" onClick={() => advanceOrderStatus(o.id, 'PREPARING', 'Kitchen started preparation')} className="rounded-lg bg-[#FC8019] px-3 py-1.5 text-xs font-bold text-white">Start Preparing</button>
                  )}
                  {o.status === 'PREPARING' && (
                    <button type="button" onClick={() => advanceOrderStatus(o.id, 'DISPATCHED', 'Handed over to campus carrier')} className="rounded-lg bg-[#17233D] px-3 py-1.5 text-xs font-bold text-white">Mark Ready & Dispatched</button>
                  )}
                </div>
              </div>
            ))
          )}
          <BarChartCard
            title="Top Performing Dishes (Demo)"
            data={myMenu.slice(0, 4).map((m, i) => ({ label: m.name, value: 42 - i * 8 }))}
          />
        </div>

        {/* Menu CRUD */}
        <div className="space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-6 lg:col-span-6">
          <h2 className="font-display text-lg font-bold text-[#17233D]">Menu Management</h2>
          <form onSubmit={handleAddItem} className="grid grid-cols-1 gap-2.5 rounded-xl bg-[#FFF9F3] p-4 sm:grid-cols-3">
            <input value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Dish name" className="rounded-lg border border-[#E5DDD2] bg-white px-3 py-2 text-xs sm:col-span-2" />
            <input value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} placeholder="Price (₹)" type="number" className="rounded-lg border border-[#E5DDD2] bg-white px-3 py-2 text-xs" />
            <input value={itemCat} onChange={(e) => setItemCat(e.target.value)} placeholder="Category" className="rounded-lg border border-[#E5DDD2] bg-white px-3 py-2 text-xs" />
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#17233D]">
              <input type="checkbox" checked={itemVeg} onChange={(e) => setItemVeg(e.target.checked)} className="accent-emerald-600" /> Veg Dish
            </label>
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#FC8019] px-3 py-2 text-xs font-bold text-white">
              <Plus className="h-3.5 w-3.5" /> Add Item
            </button>
            <input value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} placeholder="Short dish description" className="rounded-lg border border-[#E5DDD2] bg-white px-3 py-2 text-xs sm:col-span-3" />
          </form>

          <div className="space-y-2.5">
            {myMenu.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#ECE6DE] p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <VegIndicator veg={item.veg} />
                    <p className="truncate text-sm font-bold text-[#17233D]">{item.name}</p>
                  </div>
                  <p className="text-xs text-slate-500">{item.category} · ₹{item.price}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateMenuItem(item.id, { available: !item.available })}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${item.available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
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
        </div>
      </div>
    </div>
  )
}
