import { useState, type FormEvent } from 'react'
import {
  BadgeCheck,
  BarChart3,
  Building2,
  CheckCircle2,
  IndianRupee,
  Package,
  Plus,
  RefreshCw,
  Shield,
  Sliders,
  Store,
  Trash2,
  Truck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { FOOD_PHOTOS, LOCAL_FALLBACKS } from '../../data/foodImages'
import { BarChartCard, SparklineAreaCard } from '../ui/Charts'
import { ApprovalBadge, BatchStatusBadge, OrderStatusBadge } from '../ui/StatusBadge'
import type { BatchStatus } from '../../types/app'

type AdminTab = 'overview' | 'colleges' | 'students' | 'restaurants' | 'orders' | 'batches' | 'settings'

export function AdminDashboardPage() {
  const colleges = useWolfyStore((s) => s.colleges)
  const restaurants = useWolfyStore((s) => s.restaurants)
  const menuItems = useWolfyStore((s) => s.menuItems)
  const orders = useWolfyStore((s) => s.orders)
  const batches = useWolfyStore((s) => s.batches)
  const verificationRequests = useWolfyStore((s) => s.verificationRequests)
  const deliverySlots = useWolfyStore((s) => s.deliverySlots)
  const expressConfig = useWolfyStore((s) => s.expressConfig)

  const updateCollegeApproval = useWolfyStore((s) => s.updateCollegeApproval)
  const updateCollegeConfig = useWolfyStore((s) => s.updateCollegeConfig)
  const decideStudentVerification = useWolfyStore((s) => s.decideStudentVerification)
  const addRestaurant = useWolfyStore((s) => s.addRestaurant)
  const updateRestaurant = useWolfyStore((s) => s.updateRestaurant)
  const deleteRestaurant = useWolfyStore((s) => s.deleteRestaurant)
  const advanceBatchStatus = useWolfyStore((s) => s.advanceBatchStatus)
  const simulatePeerJoinBatch = useWolfyStore((s) => s.simulatePeerJoinBatch)
  const updateSlotConfig = useWolfyStore((s) => s.updateSlotConfig)
  const updateExpressConfig = useWolfyStore((s) => s.updateExpressConfig)
  const resetDemoData = useWolfyStore((s) => s.resetDemoData)
  const showToast = useWolfyStore((s) => s.showToast)

  const [tab, setTab] = useState<AdminTab>('overview')
  const [newRestName, setNewRestName] = useState('')
  const [newRestCuisine, setNewRestCuisine] = useState('Biryani')
  const [newRestOffer, setNewRestOffer] = useState('10% Student Discount')
  const [newRestPrice, setNewRestPrice] = useState('300')
  const [orderCollegeFilter, setOrderCollegeFilter] = useState('ALL')

  const totalStudents = colleges.reduce((a, c) => a + c.registeredStudents, 0)
  const totalVerified = colleges.reduce((a, c) => a + c.verifiedStudents, 0)
  const approvedColleges = colleges.filter((c) => c.approvalStatus === 'APPROVED').length
  const totalOrderValue =
    orders.reduce((a, o) => a + o.total, 0) +
    batches.reduce((a, b) => a + b.totalOrderValue, 0)
  const completedBatches = batches.filter((b) =>
    ['THRESHOLD_REACHED', 'CONFIRMED', 'DISPATCHED', 'ARRIVED_AT_CAMPUS', 'READY_FOR_COLLECTION', 'COMPLETED'].includes(b.status),
  ).length
  const batchCompletionPct = Math.round((completedBatches / Math.max(1, batches.length)) * 100)
  const avgOrderValue = Math.round(
    (orders.reduce((a, o) => a + o.total, 0) || 212) / Math.max(1, orders.length),
  )

  const dailyTrend = [
    { label: 'Mon', value: 118 },
    { label: 'Tue', value: 142 },
    { label: 'Wed', value: 135 },
    { label: 'Thu', value: 164 },
    { label: 'Fri', value: 210 },
    { label: 'Sat', value: 188 },
    { label: 'Sun', value: colleges.reduce((a, c) => a + c.dailyOrders, 0) },
  ]

  const categoryMap = new Map<string, number>()
  menuItems.forEach((m) => categoryMap.set(m.category, (categoryMap.get(m.category) ?? 0) + 12))
  const popularCategories = Array.from(categoryMap.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 6)

  const handleAddRestaurant = (e: FormEvent) => {
    e.preventDefault()
    if (!newRestName.trim()) return
    addRestaurant({
      name: newRestName.trim(),
      tagline: `Fresh ${newRestCuisine} Campus Partner`,
      cuisines: [newRestCuisine, 'Fast Food'],
      categories: [newRestCuisine],
      rating: 4.4,
      reviewsCount: 'New',
      prepTime: '18–22 min',
      prepTimeMins: 20,
      priceRange: '₹₹',
      avgPriceForTwo: Number(newRestPrice) || 300,
      image: FOOD_PHOTOS.biryani2,
      bannerImage: FOOD_PHOTOS.biryani1,
      fallbackImage: LOCAL_FALLBACKS.biryani,
      availableSlots: ['Lunch', 'Dinner'],
      studentOffer: newRestOffer.trim() || '10% Off',
      description: `Added via Admin Console for campus scheduled delivery.`,
      campusSpecial: true,
      isOpen: true,
      vegOnly: false,
      distanceKm: 8.0,
      area: 'City Centre',
      activeCollegeIds: colleges.filter((c) => c.approvalStatus === 'APPROVED').map((c) => c.id),
      partnerEmail: 'partner@wolfy.demo',
    })
    setNewRestName('')
  }

  const filteredOrders =
    orderCollegeFilter === 'ALL' ? orders : orders.filter((o) => o.collegeId === orderCollegeFilter)

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-[#17233D] p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019] px-3 py-0.5 text-[11px] font-bold">
            <Shield className="h-3.5 w-3.5" /> Administrator Operations Console
          </span>
          <h1 className="font-display mt-2.5 text-2xl font-extrabold sm:text-3xl">
            WOLFY Platform Admin Dashboard
          </h1>
          <p className="mt-1 text-xs text-slate-300">
            Manage colleges, verify students, control restaurants, configure thresholds, and simulate batch progress.
          </p>
        </div>
        <button
          type="button"
          onClick={resetDemoData}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 sm:self-center"
        >
          <RefreshCw className="h-4 w-4" /> Reset Hackathon Demo Data
        </button>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'overview' as AdminTab, label: 'Overview & Analytics', icon: BarChart3 },
          { id: 'colleges' as AdminTab, label: `Colleges (${colleges.length})`, icon: Building2 },
          { id: 'students' as AdminTab, label: `Student Verifications (${verificationRequests.filter((r) => r.status === 'PENDING').length})`, icon: BadgeCheck },
          { id: 'batches' as AdminTab, label: `Delivery Batches (${batches.length})`, icon: Truck },
          { id: 'restaurants' as AdminTab, label: `Restaurants (${restaurants.length})`, icon: Store },
          { id: 'orders' as AdminTab, label: `Orders (${orders.length})`, icon: Package },
          { id: 'settings' as AdminTab, label: 'Slots & Express Rules', icon: Sliders },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
              tab === id
                ? 'bg-[#FC8019] text-white shadow-xs'
                : 'border border-[#E5DDD2] bg-white text-[#17233D] hover:border-[#FC8019]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: 'Total Colleges', value: `${approvedColleges} / ${colleges.length}`, sub: 'Approved active', icon: Building2 },
              { label: 'Verified Students', value: totalVerified.toLocaleString('en-IN'), sub: `of ${totalStudents.toLocaleString('en-IN')} registered`, icon: Users },
              { label: 'Active Batches', value: String(batches.length), sub: `${batchCompletionPct}% threshold met`, icon: Truck },
              { label: 'Total Order Value', value: `₹${totalOrderValue.toLocaleString('en-IN')}`, sub: `AOV ₹${avgOrderValue}`, icon: IndianRupee },
            ].map(({ label, value, sub, icon: Icon }) => (
              <div key={label} className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
                <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1E6] text-[#FC8019]">
                  <Icon className="h-4 w-4" />
                </div>
                <p className="font-display text-2xl font-extrabold text-[#17233D]">{value}</p>
                <p className="text-xs font-semibold text-slate-700">{label}</p>
                <p className="text-[11px] text-slate-400">{sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SparklineAreaCard
              title="Daily Campus Orders (Last 7 Days)"
              subtitle="Consolidated deliveries across approved campuses"
              data={dailyTrend}
            />
            <BarChartCard
              title="Orders by College"
              subtitle="Daily order distribution & student participation"
              data={colleges.map((c) => ({ label: c.name, value: c.dailyOrders, color: c.approvalStatus === 'APPROVED' ? '#FC8019' : '#94A3B8' }))}
            />
            <BarChartCard
              title="Most Popular Restaurants"
              subtitle="By rating score & active campus demand"
              accentColor="#17233D"
              data={restaurants.slice(0, 6).map((r, i) => ({ label: r.name, value: 94 - i * 11 }))}
            />
            <BarChartCard
              title="Most Popular Food Categories"
              subtitle="Order share derived from live menu catalog"
              accentColor="#0F8A5F"
              data={popularCategories}
            />
          </div>
        </div>
      )}

      {/* COLLEGES */}
      {tab === 'colleges' && (
        <div className="space-y-4">
          {colleges.map((c) => (
            <div key={c.id} className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-extrabold text-[#17233D]">{c.name}</h3>
                    <ApprovalBadge status={c.approvalStatus} />
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${c.campusDeliveryEnabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      Delivery: {c.campusDeliveryEnabled ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {c.address} · {c.city}, {c.state} · Contact: {c.contactPerson} ({c.officialEmail})
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    Collection point: <strong>{c.deliveryLocation}</strong> · Min threshold:{' '}
                    <input
                      type="number"
                      min={5}
                      max={100}
                      value={c.minParticipants}
                      onChange={(e) => updateCollegeConfig(c.id, { minParticipants: Number(e.target.value) || 20 })}
                      className="mx-1 w-16 rounded border border-[#E5DDD2] px-1.5 py-0.5 text-center text-xs font-bold"
                    />{' '}
                    students
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => updateCollegeApproval(c.id, 'UNDER_REVIEW', false)}
                    className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCollegeApproval(c.id, 'APPROVED', true)}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Enable
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCollegeApproval(c.id, 'REJECTED', false)}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* STUDENT VERIFICATIONS */}
      {tab === 'students' && (
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
          <h2 className="font-display mb-4 text-lg font-bold text-[#17233D]">Student Verification Queue</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Student</th>
                  <th className="py-2.5 pr-4">College</th>
                  <th className="py-2.5 pr-4">ID / Dept</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {verificationRequests.map((req) => {
                  const col = colleges.find((c) => c.id === req.collegeId)
                  return (
                    <tr key={req.id}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-[#17233D]">{req.studentName}</p>
                        <p className="text-slate-500">{req.email}</p>
                      </td>
                      <td className="py-3 pr-4 font-medium">{col?.name ?? '—'}</td>
                      <td className="py-3 pr-4">
                        <p className="font-mono font-bold">{req.studentIdCode}</p>
                        <p className="text-slate-500">{req.department} · {req.yearOfStudy}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${req.status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700' : req.status === 'REJECTED' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
                          {req.status}
                        </span>
                      </td>
                      <td className="py-3">
                        {req.status === 'PENDING' && (
                          <div className="flex gap-2">
                            <button type="button" onClick={() => decideStudentVerification(req.id, 'APPROVED')} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white">Approve</button>
                            <button type="button" onClick={() => decideStudentVerification(req.id, 'REJECTED')} className="rounded-lg border border-red-200 px-3 py-1.5 font-bold text-red-600">Reject</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* BATCHES */}
      {tab === 'batches' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {batches.map((b) => {
            const col = colleges.find((c) => c.id === b.collegeId)
            return (
              <div key={b.id} className="space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#FC8019]">{col?.name}</p>
                    <h3 className="font-display text-lg font-extrabold text-[#17233D]">{b.slotName} · {b.windowLabel}</h3>
                    <p className="text-xs text-slate-500">Value: ₹{b.totalOrderValue.toLocaleString('en-IN')} · {b.participants.length}/{b.minParticipants} unique students</p>
                  </div>
                  <BatchStatusBadge status={b.status} />
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${b.participants.length >= b.minParticipants ? 'bg-emerald-500' : 'bg-[#FC8019]'}`}
                    style={{ width: `${Math.min(100, Math.round((b.participants.length / Math.max(1, b.minParticipants)) * 100))}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const res = simulatePeerJoinBatch(b.id)
                      showToast(res.message)
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#FFF1E6] px-3 py-1.5 text-xs font-bold text-[#D9660A]"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> +1 Student
                  </button>
                  <select
                    value={b.status}
                    onChange={(e) => advanceBatchStatus(b.id, e.target.value as BatchStatus)}
                    className="rounded-lg border border-[#E5DDD2] bg-white px-2.5 py-1.5 text-xs font-bold text-[#17233D]"
                  >
                    {['COLLECTING_ORDERS', 'THRESHOLD_REACHED', 'CONFIRMED', 'ORDERS_CLOSED', 'PREPARING', 'DISPATCHED', 'ARRIVED_AT_CAMPUS', 'READY_FOR_COLLECTION', 'COMPLETED', 'CANCELLED'].map((st) => (
                      <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* RESTAURANTS */}
      {tab === 'restaurants' && (
        <div className="space-y-5">
          <form onSubmit={handleAddRestaurant} className="grid grid-cols-1 gap-3 rounded-2xl border border-[#ECE6DE] bg-white p-5 sm:grid-cols-5">
            <input value={newRestName} onChange={(e) => setNewRestName(e.target.value)} placeholder="New restaurant name" className="rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm sm:col-span-2" />
            <input value={newRestCuisine} onChange={(e) => setNewRestCuisine(e.target.value)} placeholder="Cuisine (e.g. Biryani)" className="rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
            <input value={newRestPrice} onChange={(e) => setNewRestPrice(e.target.value)} placeholder="Price for two" type="number" className="rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm" />
            <button type="submit" className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-bold text-white">
              <Plus className="h-4 w-4" /> Add Kitchen
            </button>
            <input value={newRestOffer} onChange={(e) => setNewRestOffer(e.target.value)} placeholder="Student offer text" className="rounded-xl border border-[#E5DDD2] px-3 py-2 text-xs sm:col-span-5" />
          </form>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {restaurants.map((r) => (
              <div key={r.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-[#ECE6DE] bg-white p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#17233D]">{r.name}</h3>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${r.isOpen ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {r.isOpen ? 'OPEN' : 'PAUSED'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{r.cuisines.join(', ')} · ₹{r.avgPriceForTwo} for two</p>
                  <p className="mt-1 text-[11px] font-semibold text-[#D9660A]">{r.studentOffer}</p>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2.5">
                  <button
                    type="button"
                    onClick={() => updateRestaurant(r.id, { isOpen: !r.isOpen })}
                    className="rounded-lg border border-[#E5DDD2] px-3 py-1 text-xs font-bold text-[#17233D]"
                  >
                    {r.isOpen ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRestaurant(r.id)}
                    className="rounded-lg p-1.5 text-red-500 hover:bg-red-50"
                    aria-label="Delete restaurant"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ORDERS */}
      {tab === 'orders' && (
        <div className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#17233D]">All Campus Orders</h2>
            <select
              value={orderCollegeFilter}
              onChange={(e) => setOrderCollegeFilter(e.target.value)}
              className="rounded-xl border border-[#E5DDD2] bg-white px-3 py-2 text-xs font-bold"
            >
              <option value="ALL">All Colleges</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Order</th>
                  <th className="py-2 pr-4">Student</th>
                  <th className="py-2 pr-4">Restaurant</th>
                  <th className="py-2 pr-4">Slot</th>
                  <th className="py-2 pr-4">Total</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-4 font-mono font-bold text-[#17233D]">{o.orderCode}</td>
                    <td className="py-3 pr-4">{o.studentName}</td>
                    <td className="py-3 pr-4">{o.restaurantName}</td>
                    <td className="py-3 pr-4">{o.slotName}</td>
                    <td className="py-3 pr-4 font-bold">₹{o.total}</td>
                    <td className="py-3"><OrderStatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SETTINGS */}
      {tab === 'settings' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-[#ECE6DE] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#17233D]">Scheduled Delivery Slots</h2>
            {deliverySlots.map((sl) => (
              <div key={sl.id} className="grid grid-cols-3 items-center gap-3 rounded-xl bg-[#FFF9F3] p-3 text-xs">
                <div>
                  <p className="font-bold text-[#17233D]">{sl.name}</p>
                  <p className="text-slate-500">{sl.windowLabel}</p>
                </div>
                <label>
                  <span className="text-[10px] text-slate-500">Min Students</span>
                  <input
                    type="number"
                    value={sl.minParticipants}
                    onChange={(e) => updateSlotConfig(sl.id, { minParticipants: Number(e.target.value) || 20 })}
                    className="w-full rounded border border-[#E5DDD2] bg-white px-2 py-1 font-bold"
                  />
                </label>
                <label>
                  <span className="text-[10px] text-slate-500">Verified Fee (₹)</span>
                  <input
                    type="number"
                    value={sl.verifiedDeliveryFee}
                    onChange={(e) => updateSlotConfig(sl.id, { verifiedDeliveryFee: Number(e.target.value) || 12 })}
                    className="w-full rounded border border-[#E5DDD2] bg-white px-2 py-1 font-bold"
                  />
                </label>
              </div>
            ))}
          </div>

          <div className="space-y-4 rounded-2xl border border-[#ECE6DE] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#17233D]">Express / On-Demand Rules</h2>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#17233D]">Minimum Collective Order Value (₹)</span>
              <input
                type="number"
                value={expressConfig.minCollectiveOrderValue}
                onChange={(e) => updateExpressConfig({ minCollectiveOrderValue: Number(e.target.value) || 2000 })}
                className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm font-bold"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#17233D]">Additional Express Delivery Fee (₹)</span>
              <input
                type="number"
                value={expressConfig.additionalFee}
                onChange={(e) => updateExpressConfig({ additionalFee: Number(e.target.value) || 69 })}
                className="w-full rounded-xl border border-[#E5DDD2] px-3 py-2 text-sm font-bold"
              />
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold text-[#17233D]">
              <input
                type="checkbox"
                checked={expressConfig.enabled}
                onChange={(e) => updateExpressConfig({ enabled: e.target.checked })}
                className="h-4 w-4 accent-[#FC8019]"
              />
              Enable Express / On-Demand Delivery Option
            </label>
          </div>
        </div>
      )}
    </div>
  )
}
