import { useState, type FormEvent } from 'react'
import { Building2, CheckCircle2, Globe, MapPin, ShieldCheck, Users } from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { ApprovalBadge } from '../ui/StatusBadge'
import type { RouteView } from '../../types/app'

export function CollegeRegistrationPage({ onNavigate }: { onNavigate: (view: RouteView) => void }) {
  const colleges = useWolfyStore((s) => s.colleges)
  const registerCollege = useWolfyStore((s) => s.registerCollege)
  const [submittedName, setSubmittedName] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [form, setForm] = useState({
    name: '',
    location: '',
    address: '',
    city: '',
    state: 'Tamil Nadu',
    pinCode: '',
    website: '',
    officialEmail: '',
    studentPopulation: '1000',
    expectedDailyOrders: '40',
    preferredTimings: 'Lunch (1:00 PM) & Dinner (8:00 PM)',
    deliveryLocation: '',
    contactPerson: '',
    contactPhone: '',
  })

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!form.name.trim() || !form.address.trim() || !form.city.trim() || !form.officialEmail.includes('@') || !form.deliveryLocation.trim()) {
      setError('Please complete all required campus details, official email, and delivery collection point.')
      return
    }
    registerCollege({
      name: form.name.trim(),
      location: form.location.trim() || form.city.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pinCode: form.pinCode.trim() || '600001',
      website: form.website.trim() || 'https://example.edu',
      officialEmail: form.officialEmail.trim(),
      studentPopulation: Number(form.studentPopulation) || 500,
      expectedDailyOrders: Number(form.expectedDailyOrders) || 25,
      preferredTimings: form.preferredTimings.trim(),
      deliveryLocation: form.deliveryLocation.trim(),
      contactPerson: form.contactPerson.trim() || 'Campus Coordinator',
      contactPhone: form.contactPhone.trim() || '+91 90000 00000',
    })
    setSubmittedName(form.name.trim())
  }

  return (
    <div className="mx-auto max-w-[1320px] space-y-10 px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-[#17233D] p-7 text-white sm:p-10">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FC8019]/20 px-3 py-1 text-xs font-bold text-[#FC8019]">
          <Building2 className="h-3.5 w-3.5" /> Campus Onboarding
        </span>
        <h1 className="font-display mt-3 text-3xl font-extrabold sm:text-4xl">
          Register Your College for WOLFY Delivery
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">
          Bring scheduled collective food delivery to your campus — even if it sits outside regular Swiggy zones. Applications move through <strong>Pending Approval → Under Review → Approved / Rejected</strong>. Only approved colleges become active.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Registration Form */}
        <div className="rounded-3xl border border-[#ECE6DE] bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
          {submittedName ? (
            <div className="py-10 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h2 className="font-display text-2xl font-extrabold text-[#17233D]">
                Application Submitted!
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
                <strong>{submittedName}</strong> is now registered with status <strong>Pending Approval</strong>. An administrator can review and approve it in the Admin Console.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-bold text-white"
                >
                  Review in Admin Console
                </button>
                <button
                  type="button"
                  onClick={() => setSubmittedName(null)}
                  className="rounded-xl border border-[#E5DDD2] px-5 py-2.5 text-sm font-bold text-[#17233D]"
                >
                  Register Another
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-xl font-extrabold text-[#17233D]">College Registration Form</h2>
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">College Name *</span>
                  <input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. IIIT Dharwad" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Campus Location / Area</span>
                  <input value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Ittigatti Road" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Official College Email *</span>
                  <input type="email" value={form.officialEmail} onChange={(e) => set('officialEmail', e.target.value)} placeholder="welfare@college.ac.in" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Full Address *</span>
                  <input value={form.address} onChange={(e) => set('address', e.target.value)} placeholder="Full street / highway campus address" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">City *</span>
                  <input value={form.city} onChange={(e) => set('city', e.target.value)} placeholder="Dharwad" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">State</span>
                  <input value={form.state} onChange={(e) => set('state', e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">PIN Code</span>
                  <input value={form.pinCode} onChange={(e) => set('pinCode', e.target.value)} placeholder="580009" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">College Website</span>
                  <input value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://college.ac.in" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Estimated Student Population</span>
                  <input type="number" value={form.studentPopulation} onChange={(e) => set('studentPopulation', e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Expected Daily Orders</span>
                  <input type="number" value={form.expectedDailyOrders} onChange={(e) => set('expectedDailyOrders', e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Preferred Delivery Timings</span>
                  <input value={form.preferredTimings} onChange={(e) => set('preferredTimings', e.target.value)} className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Campus Delivery Collection Point *</span>
                  <input value={form.deliveryLocation} onChange={(e) => set('deliveryLocation', e.target.value)} placeholder="Main Academic Gate / Hostel Drop Zone" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Contact Person</span>
                  <input value={form.contactPerson} onChange={(e) => set('contactPerson', e.target.value)} placeholder="Dr. / Prof. / Coordinator Name" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
                <label>
                  <span className="mb-1 block text-xs font-bold text-[#17233D]">Contact Number</span>
                  <input value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} placeholder="+91 98765 43210" className="w-full rounded-xl border border-[#E5DDD2] px-3.5 py-2.5 text-sm" />
                </label>
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FC8019] py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#E06B0A]"
              >
                <ShieldCheck className="h-4 w-4" /> Submit College Registration
              </button>
            </form>
          )}
        </div>

        {/* Registered Colleges Directory */}
        <div className="space-y-4 lg:col-span-5">
          <h2 className="font-display text-xl font-extrabold text-[#17233D]">
            Registered Campuses ({colleges.length})
          </h2>
          {colleges.map((c) => (
            <div key={c.id} className="rounded-2xl border border-[#ECE6DE] bg-white p-5 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#17233D]">{c.name}</h3>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-[#FC8019]" /> {c.city}, {c.state} · {c.deliveryLocation}
                  </p>
                </div>
                <ApprovalBadge status={c.approvalStatus} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#FFF9F3] p-3 text-center text-xs">
                <div>
                  <p className="font-extrabold text-[#17233D]">{c.registeredStudents}</p>
                  <p className="text-[10px] text-slate-500">Students</p>
                </div>
                <div>
                  <p className="font-extrabold text-emerald-700">{c.verifiedStudents}</p>
                  <p className="text-[10px] text-slate-500">Verified</p>
                </div>
                <div>
                  <p className="font-extrabold text-[#FC8019]">{c.dailyOrders}</p>
                  <p className="text-[10px] text-slate-500">Daily Orders</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> Min batch: {c.minParticipants}</span>
                <span className="inline-flex items-center gap-1"><Globe className="h-3.5 w-3.5" /> {c.emailDomain}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
