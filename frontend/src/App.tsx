import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Info, X } from 'lucide-react'
import { Navbar } from './components/layout/Navbar'
import { Footer } from './components/layout/Footer'
import { CartDrawer } from './components/layout/CartDrawer'
import { FoxyFloatingWidget } from './components/FoxyFloatingWidget'
import { HomePage } from './components/pages/HomePage'
import { RestaurantsPage } from './components/pages/RestaurantsPage'
import { RestaurantDetailPage } from './components/pages/RestaurantDetailPage'
import { CampusDeliveryHubPage } from './components/pages/CampusDeliveryHubPage'
import { HowItWorksPage } from './components/pages/HowItWorksPage'
import { OffersPage } from './components/pages/OffersPage'
import { CheckoutPage } from './components/pages/CheckoutPage'
import { OrdersPage } from './components/pages/OrdersPage'
import { AuthPage } from './components/pages/AuthPage'
import { CollegeRegistrationPage } from './components/pages/CollegeRegistrationPage'
import { StudentDashboardPage } from './components/pages/StudentDashboardPage'
import { CollegeAdminDashboardPage } from './components/pages/CollegeAdminDashboardPage'
import { AdminDashboardPage } from './components/pages/AdminDashboardPage'
import { PartnerDashboardPage } from './components/pages/PartnerDashboardPage'
import { useAuthStore } from './store/authStore'
import { useWolfyStore } from './store/wolfyStore'
import type { RouteView } from './types/app'

const ROUTE_PATHS: Record<RouteView, string> = {
  home: '/',
  restaurants: '/restaurants',
  'restaurant-detail': '/restaurants',
  'campus-delivery': '/campus-delivery',
  'how-it-works': '/how-it-works',
  offers: '/offers',
  orders: '/orders',
  'order-detail': '/orders',
  checkout: '/checkout',
  'register-college': '/register-college',
  login: '/login',
  register: '/register',
  'register-student': '/register',
  'register-college-admin': '/register-college',
  'verify-email': '/verify-email',
  'forgot-password': '/forgot-password',
  'reset-password': '/reset-password',
  dashboard: '/dashboard',
  'college-admin': '/college-admin',
  admin: '/admin',
  partner: '/partner',
}

function parseInitialRoute(): { view: RouteView; param: string | null } {
  if (typeof window === 'undefined') return { view: 'home', param: null }
  const clean = window.location.pathname.replace(/\/+$/, '') || '/'
  if (clean.startsWith('/restaurants/')) {
    return { view: 'restaurant-detail', param: clean.replace('/restaurants/', '') }
  }
  if (clean.startsWith('/orders/')) {
    return { view: 'order-detail', param: clean.replace('/orders/', '') }
  }
  const match = (Object.keys(ROUTE_PATHS) as RouteView[]).find((k) => ROUTE_PATHS[k] === clean)
  return { view: match ?? 'home', param: null }
}

function App() {
  const initial = parseInitialRoute()
  const [view, setView] = useState<RouteView>(initial.view)
  const [activeRestaurantId, setActiveRestaurantId] = useState<string>(
    initial.view === 'restaurant-detail' && initial.param ? initial.param : 'rest-nawab-biryani',
  )
  const [activeOrderId, setActiveOrderId] = useState<string | null>(
    initial.view === 'order-detail' ? initial.param : null,
  )
  const [foxyOpen, setFoxyOpen] = useState(false)

  const syncCurrentUser = useAuthStore((s) => s.syncCurrentUser)
  const toastMessage = useWolfyStore((s) => s.toastMessage)
  const clearToast = useWolfyStore((s) => s.clearToast)
  const demoBannerDismissed = useWolfyStore((s) => s.demoBannerDismissed)
  const dismissDemoBanner = useWolfyStore((s) => s.dismissDemoBanner)

  useEffect(() => {
    void syncCurrentUser()
  }, [syncCurrentUser])

  useEffect(() => {
    const onPop = () => {
      const parsed = parseInitialRoute()
      setView(parsed.view)
      if (parsed.view === 'restaurant-detail' && parsed.param) setActiveRestaurantId(parsed.param)
      if (parsed.view === 'order-detail' && parsed.param) setActiveOrderId(parsed.param)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = useCallback((nextView: RouteView, param?: string) => {
    let url = ROUTE_PATHS[nextView] ?? '/'
    if (nextView === 'restaurant-detail' && param) {
      setActiveRestaurantId(param)
      url = `/restaurants/${encodeURIComponent(param)}`
    } else if (nextView === 'order-detail' && param) {
      setActiveOrderId(param)
      url = `/orders/${encodeURIComponent(param)}`
    }
    window.history.pushState({}, '', url)
    setView(nextView)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const openRestaurant = useCallback(
    (id: string) => {
      navigate('restaurant-detail', id)
    },
    [navigate],
  )

  const openOrder = useCallback(
    (orderId: string) => {
      navigate('order-detail', orderId)
    },
    [navigate],
  )

  return (
    <div className="flex min-h-screen flex-col bg-[#FFF9F3] text-[#1F2937]">
      {/* Subtle Honest Hackathon Demo Banner */}
      {!demoBannerDismissed && (
        <div className="flex items-center justify-center gap-2 bg-[#17233D] px-4 py-1.5 text-[11px] font-medium text-slate-200">
          <Info className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
          <span>
            Interactive Prototype · Pilot data for <strong>IIIT Tiruchirappalli (14/20 Dinner batch)</strong> · Sandbox payments & demo mode enabled.
          </span>
          <button
            type="button"
            onClick={dismissDemoBanner}
            aria-label="Dismiss banner"
            className="ml-2 rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <Navbar activeView={view} onNavigate={navigate} />

      <main className="flex-1 animate-fade-in-up">
        {view === 'home' && (
          <HomePage
            onNavigate={navigate}
            onOpenRestaurant={openRestaurant}
            onOpenFoxy={() => setFoxyOpen(true)}
          />
        )}
        {view === 'restaurants' && <RestaurantsPage onOpenRestaurant={openRestaurant} />}
        {view === 'restaurant-detail' && (
          <RestaurantDetailPage restaurantId={activeRestaurantId} onNavigate={navigate} />
        )}
        {view === 'campus-delivery' && <CampusDeliveryHubPage onNavigate={navigate} />}
        {view === 'how-it-works' && <HowItWorksPage onNavigate={navigate} />}
        {view === 'offers' && <OffersPage onNavigate={navigate} />}
        {view === 'checkout' && <CheckoutPage onNavigate={navigate} onOrderCreated={openOrder} />}
        {(view === 'orders' || view === 'order-detail') && (
          <OrdersPage
            selectedOrderId={activeOrderId}
            onSelectOrder={openOrder}
            onNavigate={navigate}
          />
        )}
        {(view === 'login' || view === 'register' || view === 'register-student' || view === 'forgot-password' || view === 'reset-password' || view === 'verify-email') && (
          <AuthPage
            initialTab={
              view === 'register' || view === 'register-student'
                ? 'register'
                : view === 'forgot-password' || view === 'reset-password'
                  ? 'forgot'
                  : 'login'
            }
            onNavigate={navigate}
          />
        )}
        {(view === 'register-college' || view === 'register-college-admin') && (
          <CollegeRegistrationPage onNavigate={navigate} />
        )}
        {view === 'dashboard' && (
          <StudentDashboardPage
            onNavigate={navigate}
            onOpenRestaurant={openRestaurant}
            onSelectOrder={openOrder}
            onOpenFoxy={() => setFoxyOpen(true)}
          />
        )}
        {view === 'college-admin' && <CollegeAdminDashboardPage onNavigate={navigate} />}
        {view === 'admin' && <AdminDashboardPage onNavigate={navigate} />}
        {view === 'partner' && <PartnerDashboardPage onNavigate={navigate} />}
      </main>

      <Footer onNavigate={navigate} />
      <CartDrawer onNavigate={navigate} />
      <FoxyFloatingWidget
        open={foxyOpen}
        onSetOpen={setFoxyOpen}
        onOpenRestaurant={openRestaurant}
      />

      {/* Global Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed left-1/2 top-20 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#17233D] px-5 py-2.5 text-xs font-bold text-white shadow-2xl"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={clearToast}
            className="ml-1 rounded-full p-0.5 text-slate-400 hover:text-white"
            aria-label="Close notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  )
}

export default App
