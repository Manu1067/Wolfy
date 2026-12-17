import { useCallback, useEffect, useState } from 'react'
import { Building2, GraduationCap, LogIn } from 'lucide-react'
import { fetchPublicColleges } from './api/authApi'
import { AuthViews } from './components/AuthViews'
import {
  FoodCategories,
  FoxyAssistant,
  HeroSection,
  Navbar,
  RestaurantGrid,
  ScheduledDeliverySection,
  StudentBenefits,
} from './components/HomeSections'
import { RoleDashboards } from './components/RoleDashboards'
import type { PendingSwiggyCallback } from './components/SwiggyConnectPanel'
import { useAuthStore } from './store/authStore'
import type { AppView, CollegeSummary } from './types/auth'
import './App.css'

const FALLBACK_COLLEGE: CollegeSummary = {
  id: '11111111-1111-4111-8111-111111111101',
  name: 'IIIT Tiruchirappalli',
  campusCode: 'IIIT-TRICHY',
  city: 'Tiruchirappalli',
  state: 'Tamil Nadu',
  deliveryPoint: 'Main Academic Gate',
  onboardingStatus: 'VERIFIED',
  serviceabilityStatus: 'UNSERVICED',
}

function getInitialRouteFromUrl(): {
  view: AppView
  token: string
  swiggyCallback: PendingSwiggyCallback | null
} {
  if (typeof window === 'undefined') {
    return { view: 'home', token: '', swiggyCallback: null }
  }
  const params = new URLSearchParams(window.location.search)
  if (params.get('swiggy_callback') === '1' || (params.has('code') && params.has('state'))) {
    const swiggyCallback: PendingSwiggyCallback = {
      code: params.get('code') ?? undefined,
      state: params.get('state') ?? undefined,
      error: params.get('error') ?? undefined,
      errorDescription: params.get('error_description') ?? undefined,
    }
    window.history.replaceState({}, document.title, window.location.pathname)
    return { view: 'dashboard', token: '', swiggyCallback }
  }
  const auth = params.get('auth') ?? viewFromPath(window.location.pathname)
  const token = params.get('token') ?? ''
  if (auth === 'verify-email') return { view: 'verify-email', token, swiggyCallback: null }
  if (auth === 'reset-password') return { view: 'reset-password', token, swiggyCallback: null }
  if (auth === 'login') return { view: 'login', token: '', swiggyCallback: null }
  if (auth === 'register-student') return { view: 'register-student', token: '', swiggyCallback: null }
  if (auth === 'register-college-admin') return { view: 'register-college-admin', token: '', swiggyCallback: null }
  if (auth === 'register' || auth === 'forgot-password' || auth === 'dashboard') {
    return { view: auth, token: '', swiggyCallback: null }
  }
  if (auth === 'register-student' || auth === 'register-college-admin') {
    return { view: auth, token: '', swiggyCallback: null }
  }
  return { view: 'home', token: '', swiggyCallback: null }
}

const PATHS: Record<AppView, string> = {
  home: '/',
  login: '/login',
  register: '/register',
  'register-student': '/register/student',
  'register-college-admin': '/register/college-admin',
  'verify-email': '/verify-email',
  'forgot-password': '/forgot-password',
  'reset-password': '/reset-password',
  dashboard: '/dashboard',
}

function viewFromPath(path: string): AppView {
  const clean = path.replace(/\/+$/, '') || '/'
  return (Object.keys(PATHS) as AppView[]).find((key) => PATHS[key] === clean) ?? 'home'
}

function App() {
  const initialRoute = getInitialRouteFromUrl()
  const [view, setView] = useState<AppView>(initialRoute.view)
  const [urlToken] = useState<string>(initialRoute.token)
  const [pendingSwiggyCallback, setPendingSwiggyCallback] = useState<PendingSwiggyCallback | null>(
    initialRoute.swiggyCallback,
  )
  const [activeCategory, setActiveCategory] = useState('All')
  const [colleges, setColleges] = useState<CollegeSummary[]>([FALLBACK_COLLEGE])
  const [selectedCollege, setSelectedCollege] = useState<CollegeSummary | null>(FALLBACK_COLLEGE)

  const user = useAuthStore((state) => state.user)
  const syncCurrentUser = useAuthStore((state) => state.syncCurrentUser)

  useEffect(() => {
    let cancelled = false
    void syncCurrentUser()
    fetchPublicColleges()
      .then((items) => {
        if (!cancelled && items.length > 0) {
          setColleges(items)
          setSelectedCollege(items[0])
        }
      })
      .catch(() => {
        // Keep fallback summary when backend is offline
      })
    return () => {
      cancelled = true
    }
  }, [syncCurrentUser])

  useEffect(() => {
    const onPopState = () => setView(viewFromPath(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Signed-in users skip /login; signed-out users cannot stay on /dashboard.
  useEffect(() => {
    let target = view
    if (view === 'login' && user) target = 'dashboard'
    if (view === 'dashboard' && !user && !pendingSwiggyCallback) target = 'login'
    if (target !== view) {
      window.history.replaceState({}, '', PATHS[target])
      setView(target)
    } else if (window.location.pathname !== PATHS[view]) {
      window.history.replaceState({}, '', PATHS[view] + window.location.search)
    }
  }, [view, user, pendingSwiggyCallback])

  const navigate = useCallback((nextView: AppView) => {
    window.history.pushState({}, '', PATHS[nextView])
    setView(nextView)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const handleSwiggyCallbackHandled = useCallback(() => {
    setPendingSwiggyCallback(null)
  }, [])

  return (
    <div className="app">
      <Navbar
        activeView={view}
        onNavigate={navigate}
        colleges={colleges}
        selectedCollege={selectedCollege}
        onSelectCollege={setSelectedCollege}
      />

      {view === 'home' && (
        <main id="top">
          <HeroSection
            onRegister={() => navigate('register')}
            onLogin={() => navigate(user ? 'dashboard' : 'login')}
          />
          <FoodCategories active={activeCategory} onChange={setActiveCategory} />
          <RestaurantGrid active={activeCategory} collegeName={selectedCollege?.name} />
          <ScheduledDeliverySection />
          <StudentBenefits />
        </main>
      )}

      {view !== 'home' && view !== 'dashboard' && view !== 'register' && (
        <main>
          <AuthViews view={view} initialToken={urlToken} onNavigate={navigate} />
        </main>
      )}

      {view === 'dashboard' && (
        <main>
          <RoleDashboards
            onNavigate={navigate}
            pendingSwiggyCallback={pendingSwiggyCallback}
            onSwiggyCallbackHandled={handleSwiggyCallbackHandled}
          />
        </main>
      )}

      {view === 'register' && (
        <main style={{ display: 'grid', placeItems: 'center', padding: '48px 16px' }}>
          <section className="registration-modal" aria-labelledby="registration-title">
            <span className="section-kicker">Campus onboarding</span>
            <h2 id="registration-title">Join Wolfy</h2>
            <p>
              Colleges can register for scheduled campus delivery even before Swiggy serviceability is active, and
              students can create an account to verify their campus identity.
            </p>
            <div className="modal-choice-stack">
              <button
                className="primary-action modal-action"
                type="button"
                onClick={() => {
                  navigate('register-college-admin')
                }}
              >
                <Building2 size={17} /> Register Your College (College Admin)
              </button>
              <button
                className="secondary-dark-action modal-action"
                type="button"
                onClick={() => {
                  navigate('register-student')
                }}
              >
                <GraduationCap size={17} /> Create Student Account
              </button>
              <button
                className="text-link-action"
                type="button"
                onClick={() => {
                  navigate('login')
                }}
              >
                <LogIn size={15} /> Already registered? Sign In
              </button>
            </div>
          </section>
        </main>
      )}

      <FoxyAssistant onNavigate={navigate} />

    </div>
  )
}

export default App
