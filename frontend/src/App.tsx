import { useCallback, useEffect, useState } from 'react'
import { Building2, GraduationCap, LogIn, X } from 'lucide-react'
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
  const auth = params.get('auth')
  const token = params.get('token') ?? ''
  if (auth === 'verify-email') return { view: 'verify-email', token, swiggyCallback: null }
  if (auth === 'reset-password') return { view: 'reset-password', token, swiggyCallback: null }
  if (auth === 'login') return { view: 'login', token: '', swiggyCallback: null }
  if (auth === 'register-student') return { view: 'register-student', token: '', swiggyCallback: null }
  if (auth === 'register-college-admin') return { view: 'register-college-admin', token: '', swiggyCallback: null }
  return { view: 'home', token: '', swiggyCallback: null }
}

function App() {
  const initialRoute = getInitialRouteFromUrl()
  const [view, setView] = useState<AppView>(initialRoute.view)
  const [urlToken] = useState<string>(initialRoute.token)
  const [pendingSwiggyCallback, setPendingSwiggyCallback] = useState<PendingSwiggyCallback | null>(
    initialRoute.swiggyCallback,
  )
  const [activeCategory, setActiveCategory] = useState('All')
  const [registrationOpen, setRegistrationOpen] = useState(false)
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

  const navigate = useCallback((nextView: AppView) => {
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
            onRegister={() => setRegistrationOpen(true)}
            onLogin={() => navigate(user ? 'dashboard' : 'login')}
          />
          <FoodCategories active={activeCategory} onChange={setActiveCategory} />
          <RestaurantGrid active={activeCategory} collegeName={selectedCollege?.name} />
          <ScheduledDeliverySection />
          <StudentBenefits />
        </main>
      )}

      {view !== 'home' && view !== 'dashboard' && (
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

      <FoxyAssistant onNavigate={navigate} />

      {registrationOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setRegistrationOpen(false)}>
          <div
            className="registration-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="registration-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              className="modal-close"
              type="button"
              aria-label="Close registration"
              onClick={() => setRegistrationOpen(false)}
            >
              <X size={18} />
            </button>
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
                  setRegistrationOpen(false)
                  navigate('register-college-admin')
                }}
              >
                <Building2 size={17} /> Register Your College (College Admin)
              </button>
              <button
                className="secondary-dark-action modal-action"
                type="button"
                onClick={() => {
                  setRegistrationOpen(false)
                  navigate('register-student')
                }}
              >
                <GraduationCap size={17} /> Create Student Account
              </button>
              <button
                className="text-link-action"
                type="button"
                onClick={() => {
                  setRegistrationOpen(false)
                  navigate('login')
                }}
              >
                <LogIn size={15} /> Already registered? Sign In
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
