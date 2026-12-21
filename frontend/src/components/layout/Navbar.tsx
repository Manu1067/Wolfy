import { useState, useRef, useEffect } from 'react'
import {
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  Compass,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Package,
  Shield,
  ShoppingBag,
  Store,
  Tag,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useWolfyStore } from '../../store/wolfyStore'
import { useAuthStore } from '../../store/authStore'
import { useSmartHeader } from '../../hooks/useSmartHeader'
import type { RouteView } from '../../types/app'

interface NavbarProps {
  activeView: RouteView
  onNavigate: (view: RouteView, param?: string) => void
}

export function Navbar({ activeView, onNavigate }: NavbarProps) {
  const colleges = useWolfyStore((s) => s.colleges)
  const selectedCollegeId = useWolfyStore((s) => s.selectedCollegeId)
  const setSelectedCollege = useWolfyStore((s) => s.setSelectedCollege)
  const cart = useWolfyStore((s) => s.cart)
  const setCartDrawerOpen = useWolfyStore((s) => s.setCartDrawerOpen)
  const notifications = useWolfyStore((s) => s.notifications)
  const markAllNotificationsRead = useWolfyStore((s) => s.markAllNotificationsRead)
  const demoUser = useWolfyStore((s) => s.currentDemoUser)
  const demoLogout = useWolfyStore((s) => s.demoLogout)
  const showToast = useWolfyStore((s) => s.showToast)

  const backendUser = useAuthStore((s) => s.user)
  const backendLogout = useAuthStore((s) => s.logout)

  const selectedCollege = colleges.find((c) => c.id === selectedCollegeId) ?? colleges[0]
  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0)
  const unreadCount = notifications.filter((n) => !n.read).length
  const activeUser = demoUser
    ? { name: demoUser.fullName, email: demoUser.email, role: demoUser.role, verified: demoUser.collegeVerified }
    : backendUser
      ? { name: backendUser.fullName, email: backendUser.email, role: backendUser.role, verified: backendUser.collegeVerified }
      : null

  const [collegeOpen, setCollegeOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [portalAccessNotice, setPortalAccessNotice] = useState<string | null>(null)

  const anyMenuOpen = collegeOpen || notifOpen || (profileOpen && Boolean(activeUser)) || mobileMenuOpen
  const { isHidden, isScrolled } = useSmartHeader({
    topOffset: 84,
    deltaThreshold: 6,
    forceVisible: anyMenuOpen,
    resetKey: activeView,
  })

  const headerRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setCollegeOpen(false)
        setNotifOpen(false)
        setProfileOpen(false)
        setMobileMenuOpen(false)
      }
    }
    const onResize = () => {
      // Prevent hidden mobile drawer state from keeping forceVisible stuck true on desktop
      if (window.innerWidth >= 1280) {
        setMobileMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    window.addEventListener('resize', onResize, { passive: true })
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const navItems: Array<{ label: string; view: RouteView }> = [
    { label: 'Home', view: 'home' },
    { label: 'Explore Restaurants', view: 'restaurants' },
    { label: 'Campus Delivery', view: 'campus-delivery' },
    { label: 'How It Works', view: 'how-it-works' },
    { label: 'Offers', view: 'offers' },
    { label: 'My Orders', view: 'orders' },
  ]

  const portalItems: Array<{ label: string; requiredRoleLabel: string; view: RouteView; icon: typeof LayoutDashboard }> = [
    { label: 'Student Portal', requiredRoleLabel: 'Student', view: 'dashboard', icon: LayoutDashboard },
    { label: 'College Admin Portal', requiredRoleLabel: 'College Admin', view: 'college-admin', icon: Building2 },
    { label: 'Platform Admin Portal', requiredRoleLabel: 'Platform Admin', view: 'admin', icon: Shield },
    { label: 'Restaurant Partner Portal', requiredRoleLabel: 'Restaurant Partner', view: 'partner', icon: Store },
  ]

  const canAccessPortal = (portalView: RouteView, role: string | null | undefined): boolean => {
    switch (portalView) {
      case 'dashboard':
        return role === 'STUDENT'
      case 'college-admin':
        return role === 'COLLEGE_ADMIN'
      case 'admin':
        return role === 'ADMIN' || role === 'PLATFORM_ADMIN'
      case 'partner':
        return role === 'RESTAURANT_PARTNER'
      default:
        return true
    }
  }

  const go = (v: RouteView) => {
    setMobileMenuOpen(false)
    setCollegeOpen(false)
    setNotifOpen(false)
    setProfileOpen(false)
    setPortalAccessNotice(null)
    onNavigate(v)
  }

  const handlePortalSwitch = (portal: (typeof portalItems)[number]) => {
    const role = activeUser?.role ?? null
    if (!canAccessPortal(portal.view, role)) {
      const currentRoleText = role ? role.replace(/_/g, ' ') : 'Guest'
      const msg = `Access denied: ${portal.label} requires ${portal.requiredRoleLabel} permissions (signed in as ${currentRoleText}).`
      setPortalAccessNotice(msg)
      showToast(msg)
      return
    }
    go(portal.view)
  }

  return (
    <>
      <header
        ref={headerRef}
        className={`sticky top-0 z-40 border-b border-[#ECE6DE] bg-[#FFF9F3]/95 backdrop-blur-md will-change-transform ${
          isHidden ? 'pointer-events-none' : ''
        } ${isScrolled && !isHidden ? 'shadow-[0_6px_22px_rgba(23,35,61,0.08)]' : ''}`}
        style={{
          transform: isHidden ? 'translate3d(0, -100%, 0)' : 'translate3d(0, 0, 0)',
          transition: isHidden
            ? 'transform 250ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease'
            : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease',
        }}
      >
        <div className="wolfy-container flex h-[68px] items-center justify-between gap-4">
          {/* LEFT SECTION: WOLFY Logo + College Selector (fixed sensible width, never collides) */}
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => go('home')}
              className="flex shrink-0 items-center gap-2.5 rounded-xl pr-0.5 text-left transition hover:opacity-90"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#0B0F1A] shadow-xs">
                <img src="/brand/wolfy-logo.jpg" alt="WOLFY" className="h-full w-full object-cover" />
              </div>
              <div className="leading-tight">
                <span className="font-display block text-[17px] font-extrabold tracking-tight text-[#17233D]">
                  WOLF<span className="text-[#FC8019]">Y</span>
                </span>
                <span className="hidden text-[10px] font-semibold tracking-wide text-slate-500 sm:block">
                  CAMPUS CONNECT
                </span>
              </div>
            </button>

            <div className="hidden h-7 w-px shrink-0 bg-[#E5DDD2] md:block" />

            {/* Campus Selector */}
            <div className="relative hidden shrink-0 md:block">
              <button
                type="button"
                title={selectedCollege?.name ?? 'Select Campus'}
                onClick={() => {
                  setCollegeOpen((v) => !v)
                  setNotifOpen(false)
                  setProfileOpen(false)
                }}
                className="flex h-10 w-[188px] items-center gap-2 rounded-[10px] border border-[#DDD3C6] bg-white px-2.5 text-left transition hover:border-[#FC8019]/60 xl:w-[196px] 2xl:w-[220px]"
              >
                <MapPin className="h-4 w-4 shrink-0 text-[#FC8019]" />
                <div className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[9.5px] font-semibold uppercase tracking-wide text-slate-400">
                    Delivering to
                  </span>
                  <span className="block truncate text-xs font-bold text-[#17233D]">
                    {selectedCollege?.name ?? 'Select Campus'}
                  </span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>

              {collegeOpen && (
                <div className="wolfy-dropdown-left absolute left-0 top-[calc(100%+8px)] w-80 rounded-2xl border border-[#ECE6DE] bg-white p-2 shadow-xl">
                  <div className="px-3 py-2">
                    <p className="text-xs font-bold text-[#17233D]">Select your college campus</p>
                    <p className="text-[11px] text-slate-500">Affects restaurants, delivery slots & batch progress</p>
                  </div>
                  <div className="max-h-72 space-y-1 overflow-y-auto px-1">
                    {colleges.map((c) => {
                      const active = c.id === selectedCollege?.id
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setSelectedCollege(c.id)
                            setCollegeOpen(false)
                            showToast(`Switched campus to ${c.name}`)
                          }}
                          className={`flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition ${
                            active ? 'bg-[#FFF1E6] text-[#17233D]' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold">{c.name}</p>
                            <p className="truncate text-[11px] text-slate-500">
                              {c.city}, {c.state} · {c.deliveryLocation}
                            </p>
                          </div>
                          <span
                            className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              c.approvalStatus === 'APPROVED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {c.approvalStatus === 'APPROVED' ? 'Active' : 'Pending'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="mt-2 border-t border-slate-100 px-2 pt-2">
                    <button
                      type="button"
                      onClick={() => go('register-college')}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFF9F3] py-2 text-xs font-bold text-[#FC8019] transition hover:bg-[#FFF1E6]"
                    >
                      <Building2 className="h-3.5 w-3.5" /> Register Your College
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* CENTER SECTION: Navigation Links (occupies flexible middle space, zero overlap) */}
          <nav
            className="hidden min-w-0 flex-1 items-center justify-center gap-1 xl:flex 2xl:gap-1.5"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => {
              const isActive =
                activeView === item.view ||
                (item.view === 'restaurants' && activeView === 'restaurant-detail') ||
                (item.view === 'orders' && activeView === 'order-detail')
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => go(item.view)}
                  className={`inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-lg px-2.5 text-[13px] font-semibold transition 2xl:px-3.5 ${
                    isActive
                      ? 'bg-[#FFF1E6] text-[#E06B0A]'
                      : 'text-[#17233D]/85 hover:bg-[#17233D]/5 hover:text-[#17233D]'
                  }`}
                >
                  {item.label === 'Explore Restaurants' ? 'Restaurants' : item.label}
                </button>
              )
            })}
          </nav>

          {/* RIGHT SECTION: Actions */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Notifications */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen((v) => !v)
                  setCollegeOpen(false)
                  setProfileOpen(false)
                }}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5DDD2] bg-white text-[#17233D] transition hover:border-[#FC8019]/50"
              >
                <Bell className="h-[18px] w-[18px]" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FC8019] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="wolfy-dropdown absolute right-0 top-[calc(100%+8px)] w-80 rounded-2xl border border-[#ECE6DE] bg-white p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="text-xs font-bold text-[#17233D]">Campus Updates</p>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="text-[11px] font-semibold text-[#FC8019] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {notifications.slice(0, 6).map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-xl border p-2.5 text-xs ${
                          n.read ? 'border-slate-100 bg-white' : 'border-[#FCD5B5] bg-[#FFF9F3]'
                        }`}
                      >
                        <p className="font-bold text-[#17233D]">{n.title}</p>
                        <p className="mt-0.5 leading-relaxed text-slate-600">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Cart Icon */}
            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label="Open cart"
              className="relative flex h-10 items-center gap-2 rounded-xl border border-[#E5DDD2] bg-white px-3 text-[#17233D] transition hover:border-[#FC8019]"
            >
              <ShoppingBag className="h-[18px] w-[18px] text-[#FC8019]" />
              <span className="hidden text-xs font-bold sm:inline">Cart</span>
              {cartCount > 0 && (
                <span
                  key={cartCount}
                  className="wolfy-pop flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#FC8019] px-1.5 text-[11px] font-bold text-white"
                >
                  {cartCount}
                </span>
              )}
            </button>

            {/* Auth / Profile */}
            <div className="relative">
              {activeUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((v) => !v)
                    setPortalAccessNotice(null)
                    setNotifOpen(false)
                    setCollegeOpen(false)
                  }}
                  className="flex h-10 items-center gap-2 rounded-xl bg-[#17233D] px-3 text-white transition hover:bg-[#223254]"
                >
                  <UserRound className="h-4 w-4 shrink-0" />
                  <span className="hidden max-w-[96px] truncate text-xs font-bold sm:inline">
                    {activeUser.name.split(' ')[0]}
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 sm:inline" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => go('login')}
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-[#FC8019] px-3.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#E06B0A]"
                >
                  <LogIn className="h-4 w-4" />
                  <span className="hidden sm:inline">Login / Sign Up</span>
                  <span className="sm:hidden">Login</span>
                </button>
              )}

              {profileOpen && activeUser && (
                <div className="wolfy-dropdown absolute right-0 top-[calc(100%+8px)] w-64 rounded-2xl border border-[#ECE6DE] bg-white p-2 shadow-xl">
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="truncate text-sm font-bold text-[#17233D]">{activeUser.name}</p>
                    <p className="truncate text-xs text-slate-500">{activeUser.email}</p>
                    <div className="mt-1.5 flex items-center gap-1.5">
                      <span className="rounded-full bg-[#FFF1E6] px-2 py-0.5 text-[10px] font-bold text-[#E06B0A]">
                        {activeUser.role.replace('_', ' ')}
                      </span>
                      {activeUser.verified && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Verified
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-0.5 py-1.5">
                    <button
                      type="button"
                      onClick={() => go('orders')}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Package className="h-4 w-4 text-[#FC8019]" /> My Orders & Tracking
                    </button>
                  </div>
                  <div className="border-t border-slate-100 py-1.5">
                    <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Switch Portal
                    </p>
                    <div className="space-y-0.5">
                      {portalItems.map((portal) => {
                        const { label, view, icon: Icon } = portal
                        const isCurrentPortal = activeView === view
                        return (
                          <button
                            key={view}
                            type="button"
                            onClick={() => handlePortalSwitch(portal)}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                              isCurrentPortal
                                ? 'bg-[#FFF1E6] text-[#E06B0A]'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <Icon
                                className={`h-4 w-4 shrink-0 ${
                                  isCurrentPortal ? 'text-[#FC8019]' : 'text-[#17233D]'
                                }`}
                              />
                              <span className="truncate">{label}</span>
                            </span>
                            {isCurrentPortal && (
                              <span className="shrink-0 rounded-full bg-[#FC8019] px-1.5 py-0.5 text-[9px] font-bold text-white">
                                Active
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                    {portalAccessNotice && (
                      <p className="mx-1 mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-amber-900">
                        {portalAccessNotice}
                      </p>
                    )}
                  </div>
                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        if (demoUser) demoLogout()
                        if (backendUser) void backendLogout()
                        onNavigate('home')
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile/Tablet Hamburger (shown below xl so nav links never overlap campus selector) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#DDD3C6] bg-white text-[#17233D] xl:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile/Tablet Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#EAE2D8] bg-white px-4 py-4 shadow-lg xl:hidden">
            <div className="mb-3">
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Delivering to campus
              </label>
              <select
                value={selectedCollege?.id ?? ''}
                onChange={(e) => {
                  setSelectedCollege(e.target.value)
                  showToast('Campus updated')
                }}
                className="w-full rounded-xl border border-[#E5DDD2] bg-[#FFF9F3] px-3 py-2.5 text-sm font-semibold text-[#17233D]"
              >
                {colleges.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.approvalStatus === 'APPROVED' ? 'Active' : 'Pending'})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => go(item.view)}
                  className={`rounded-xl px-3 py-2.5 text-left text-xs font-bold ${
                    activeView === item.view ? 'bg-[#FFF1E6] text-[#E06B0A]' : 'bg-slate-50 text-[#17233D]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => go('register-college')}
                className="rounded-xl bg-slate-50 px-3 py-2.5 text-left text-xs font-bold text-[#17233D]"
              >
                Register College
              </button>
            </div>
            <div className="mt-3 border-t border-slate-100 pt-3">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Switch Portal
              </p>
              <div className="grid grid-cols-2 gap-2">
                {portalItems.map((portal) => {
                  const { label, view, icon: Icon } = portal
                  const isCurrentPortal = activeView === view
                  return (
                    <button
                      key={view}
                      type="button"
                      onClick={() => handlePortalSwitch(portal)}
                      className={`flex items-center justify-between gap-1.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold ${
                        isCurrentPortal
                          ? 'bg-[#FFF1E6] text-[#E06B0A]'
                          : 'bg-slate-50 text-[#17233D]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </span>
                      {isCurrentPortal && (
                        <span className="shrink-0 rounded-full bg-[#FC8019] px-1.5 py-0.5 text-[9px] font-bold text-white">
                          Active
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
              {portalAccessNotice && (
                <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                  {portalAccessNotice}
                </p>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[#ECE6DE] bg-white/95 px-1 py-2 backdrop-blur-md md:hidden"
      >
        {[
          { label: 'Home', view: 'home' as RouteView, icon: Home },
          { label: 'Food', view: 'restaurants' as RouteView, icon: Compass },
          { label: 'Hub', view: 'campus-delivery' as RouteView, icon: Users },
          { label: 'Offers', view: 'offers' as RouteView, icon: Tag },
          { label: 'Orders', view: 'orders' as RouteView, icon: Package },
        ].map(({ label, view, icon: Icon }) => {
          const active = activeView === view
          return (
            <button
              key={view}
              type="button"
              onClick={() => go(view)}
              className={`flex min-w-[56px] flex-col items-center gap-0.5 rounded-lg py-1 text-[10px] font-bold ${
                active ? 'text-[#FC8019]' : 'text-slate-500'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
