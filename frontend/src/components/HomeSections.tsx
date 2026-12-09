import { useState, type FormEvent } from 'react'
import {
  Bell, ChevronDown, Coffee, CookingPot, Heart, LayoutGrid, Leaf, MapPin,
  Menu, Send, Star, UtensilsCrossed, UserRound, X, Minus, Sandwich, PackageOpen,
  Clock3, BadgeCheck, Percent, Truck, ArrowRight, CalendarDays, LogIn, UserPlus,
  Building2, LayoutDashboard, LogOut,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import type { AppView, CollegeSummary } from '../types/auth'

export const categories = [
  { name: 'All', icon: LayoutGrid },
  { name: 'Biryani', icon: CookingPot },
  { name: 'South Indian', icon: UtensilsCrossed },
  { name: 'Burgers', icon: Sandwich },
  { name: 'Chinese', icon: PackageOpen },
  { name: 'Snacks', icon: UtensilsCrossed },
  { name: 'Beverages', icon: Coffee },
  { name: 'Healthy', icon: Leaf },
]

export const demoRestaurants = [
  { name: 'Biryani House', kind: 'Biryani · Indian', time: '15–20 min', rating: '4.5', reviews: '1.2K', image: '/food/biryani.jpg', category: 'Biryani', campus: true },
  { name: 'Campus Burgers', kind: 'Burgers · Fast Food', time: '15–25 min', rating: '4.4', reviews: '980', image: '/food/burger.jpg', category: 'Burgers', campus: false },
  { name: 'Southern Tiffins', kind: 'South Indian · Tiffin', time: '15–20 min', rating: '4.6', reviews: '2.1K', image: '/food/dosa.jpg', category: 'South Indian', campus: false },
]

interface NavbarProps {
  activeView: AppView
  onNavigate: (view: AppView) => void
  colleges: CollegeSummary[]
  selectedCollege: CollegeSummary | null
  onSelectCollege: (college: CollegeSummary) => void
}

export function Navbar({ activeView, onNavigate, colleges, selectedCollege, onSelectCollege }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [collegeOpen, setCollegeOpen] = useState(false)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const { user, logout } = useAuthStore()

  const navigateHomeAnchor = (hash: string) => {
    setMenuOpen(false)
    onNavigate('home')
    window.setTimeout(() => {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' })
    }, 50)
  }

  return (
    <header className="navbar">
      <a
        className="brand"
        href="#top"
        aria-label="WOLFY home"
        onClick={(e) => {
          e.preventDefault()
          onNavigate('home')
        }}
      >
        <img src="/brand/wolfy-logo.jpg" alt="WOLFY" />
      </a>
      <nav className={menuOpen ? 'nav-links open' : 'nav-links'} aria-label="Primary navigation">
        <a
          className={activeView === 'home' ? 'active' : ''}
          href="#top"
          onClick={(e) => {
            e.preventDefault()
            setMenuOpen(false)
            onNavigate('home')
          }}
        >
          Home
        </a>
        <a
          href="#restaurants"
          onClick={(e) => {
            e.preventDefault()
            navigateHomeAnchor('restaurants')
          }}
        >
          Restaurants
        </a>
        <a
          href="#how-it-works"
          onClick={(e) => {
            e.preventDefault()
            navigateHomeAnchor('how-it-works')
          }}
        >
          How It Works
        </a>
        <a
          href="#foxy"
          onClick={(e) => {
            e.preventDefault()
            navigateHomeAnchor('foxy')
          }}
        >
          Foxy AI
        </a>
      </nav>
      <div className="nav-actions">
        <div className="popover-wrap">
          <button
            className="college-picker"
            type="button"
            aria-expanded={collegeOpen}
            onClick={() => {
              setCollegeOpen(!collegeOpen)
              setNoticeOpen(false)
              setProfileOpen(false)
            }}
          >
            <MapPin size={16} />
            <strong>{selectedCollege?.name ?? 'IIIT Tiruchirappalli'}</strong>
            <ChevronDown size={15} />
          </button>
          {collegeOpen && (
            <div className="nav-popover college-popover">
              <b>{selectedCollege?.name ?? 'IIIT Tiruchirappalli'}</b>
              <span>
                Status: {selectedCollege?.serviceabilityStatus ?? 'UNSERVICED'} ·{' '}
                {selectedCollege?.deliveryPoint ?? 'Main Academic Gate'}
              </span>
              {colleges.length > 0 && (
                <div className="popover-list">
                  {colleges.map((college) => (
                    <button
                      key={college.id}
                      type="button"
                      className={selectedCollege?.id === college.id ? 'popover-item active' : 'popover-item'}
                      onClick={() => {
                        onSelectCollege(college)
                        setCollegeOpen(false)
                      }}
                    >
                      <span>{college.name}</span>
                      <small>{college.serviceabilityStatus}</small>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="popover-wrap">
          <button
            className="icon-button notice-button"
            type="button"
            aria-label="Notifications"
            aria-expanded={noticeOpen}
            onClick={() => {
              setNoticeOpen(!noticeOpen)
              setCollegeOpen(false)
              setProfileOpen(false)
            }}
          >
            <Bell size={20} />
            <span>1</span>
          </button>
          {noticeOpen && (
            <div className="nav-popover compact">
              <b>Campus updates</b>
              <span>
                {user
                  ? `Signed in as ${user.role.replace('_', ' ')}`
                  : 'Sign in to view campus slot alerts.'}
              </span>
            </div>
          )}
        </div>
        <div className="popover-wrap">
          <button
            className="icon-button profile-button"
            type="button"
            aria-label="Account and authentication"
            aria-expanded={profileOpen}
            onClick={() => {
              setProfileOpen(!profileOpen)
              setCollegeOpen(false)
              setNoticeOpen(false)
            }}
          >
            <UserRound size={19} />
          </button>
          {profileOpen && (
            <div className="nav-popover account-popover">
              {user ? (
                <>
                  <b>{user.fullName}</b>
                  <span>
                    {user.role.replace('_', ' ')} · {user.accountStatus}
                  </span>
                  <div className="popover-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        onNavigate('dashboard')
                      }}
                    >
                      <LayoutDashboard size={14} /> Open Dashboard
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        void logout().then(() => onNavigate('home'))
                      }}
                    >
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <b>Wolfy Account</b>
                  <span>Student, College Admin & Platform access</span>
                  <div className="popover-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        onNavigate('login')
                      }}
                    >
                      <LogIn size={14} /> Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        onNavigate('register-student')
                      }}
                    >
                      <UserPlus size={14} /> Student Sign Up
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false)
                        onNavigate('register-college-admin')
                      }}
                    >
                      <Building2 size={14} /> Register College
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
        <button className="menu-button" type="button" aria-label="Menu" onClick={() => setMenuOpen(!menuOpen)}>
          <Menu size={22} />
        </button>
      </div>
    </header>
  )
}

export function HeroSection({ onRegister, onLogin }: { onRegister: () => void; onLogin: () => void }) {
  const user = useAuthStore((state) => state.user)

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-accent" aria-hidden="true" />
      <div className="hero-copy">
        <span className="hero-kicker">Campus dining, thoughtfully delivered</span>
        <h1 id="hero-title">Campus Food,<br /><span>Made Simple.</span></h1>
        <p>More restaurant choices, scheduled delivery and exclusive student benefits — all in one place.</p>
        <div className="hero-actions">
          <a className="primary-action" href="#restaurants"><UtensilsCrossed size={17} /> Order Food <ArrowRight size={16} /></a>
          <button className="secondary-action" type="button" onClick={onRegister}>Register Your College</button>
          <button className="secondary-action" type="button" onClick={onLogin}>
            {user ? 'My Account' : 'Sign In'}
          </button>
        </div>
      </div>
      <div className="hero-food" aria-label="A selection of campus meals">
        <div className="food-main"><img src="/food/hero-biryani.jpg" alt="Chicken biryani" /></div>
        <div className="food-burger"><img src="/food/hero-burger.jpg" alt="Cheeseburger" /></div>
        <div className="food-pizza"><img src="/food/hero-pizza.jpg" alt="Pizza" /></div>
        <div className="food-wrap"><img src="/food/hero-wrap.jpg" alt="Wrapped food" /></div>
      </div>
    </section>
  )
}

export function FoodCategories({ active, onChange }: { active: string; onChange: (name: string) => void }) {
  return (
    <section className="categories" id="how-it-works" aria-label="Food categories">
      {categories.map(({ name, icon: Icon }) => (
        <button key={name} className={active === name ? 'category active' : 'category'} type="button" aria-pressed={active === name} onClick={() => onChange(name)}>
          <Icon size={25} strokeWidth={1.7} /><span>{name}</span>
        </button>
      ))}
    </section>
  )
}

export function RestaurantCard({ restaurant }: { restaurant: typeof demoRestaurants[number] }) {
  const [saved, setSaved] = useState(false)
  return (
    <article className="restaurant-card">
      <div className="restaurant-image">
        {restaurant.campus && <span className="campus-badge">Campus Special</span>}
        <img src={restaurant.image} alt={restaurant.name} />
        <button className={saved ? 'save-button saved' : 'save-button'} type="button" aria-label={saved ? `Remove ${restaurant.name} from favourites` : `Save ${restaurant.name}`} aria-pressed={saved} onClick={() => setSaved(!saved)}><Heart size={20} fill={saved ? 'currentColor' : 'none'} /></button>
      </div>
      <div className="restaurant-info">
        <div className="restaurant-title"><h3>{restaurant.name}</h3><span><Star size={12} fill="currentColor" />{restaurant.rating}<small>({restaurant.reviews})</small></span></div>
        <p className="restaurant-meta">{restaurant.kind} · {restaurant.time}</p>
        <div className="card-footer"><span className="delivery-slot"><Clock3 size={14} /> Campus Delivery: 7–9 PM</span><button type="button">View</button></div>
      </div>
    </article>
  )
}

export function RestaurantGrid({ active, collegeName }: { active: string; collegeName?: string }) {
  const visible = active === 'All' ? demoRestaurants : demoRestaurants.filter((item) => item.category === active)
  return (
    <section className="restaurants" id="restaurants">
      <div className="section-heading">
        <div>
          <h2>Nearby Restaurants</h2>
          <p>Sample local cuisines planned for {collegeName ?? 'IIIT Tiruchirappalli'}.</p>
        </div>
        <button type="button" onClick={() => document.getElementById('restaurants')?.scrollIntoView({ behavior: 'smooth' })}>View All <ArrowRight size={15} /></button>
      </div>
      <div className="restaurant-grid">{visible.map((restaurant) => <RestaurantCard key={restaurant.name} restaurant={restaurant} />)}</div>
      {visible.length === 0 && <p className="empty-state">More {active} options will appear when restaurant data is connected.</p>}
    </section>
  )
}

export function ScheduledDeliverySection() {
  return (
    <section className="scheduled-section">
      <div className="schedule-copy"><span className="section-kicker">Campus schedule</span><h2>Scheduled Campus Delivery</h2><p>Your favourite restaurants, delivered to campus at convenient times.</p><button type="button">Explore Delivery Slots <ArrowRight size={16} /></button></div>
      <div className="schedule-card">
        <div className="slot"><div className="slot-icon"><Coffee size={19} /></div><div><span>Lunch</span><strong>12:30 PM – 1:30 PM</strong></div></div>
        <div className="slot"><div className="slot-icon"><UtensilsCrossed size={19} /></div><div><span>Evening</span><strong>7:00 PM – 8:00 PM</strong></div></div>
      </div>
    </section>
  )
}

export function StudentBenefits() {
  const benefits = [
    { icon: Percent, title: 'Exclusive Student Discounts', text: 'Special benefits for eligible verified students.' },
    { icon: Truck, title: 'Reduced Delivery Charges', text: 'Campus-friendly delivery pricing.' },
    { icon: BadgeCheck, title: 'Verified College Membership', text: 'Benefits for students at your college.' },
    { icon: CalendarDays, title: 'Convenient Campus Delivery', text: 'Choose a scheduled slot that fits your day.' },
  ]
  return (
    <section className="benefits"><div className="benefits-heading"><span className="section-kicker">Student benefits</span><h2>Made for campus life</h2></div><div className="benefit-grid">{benefits.map(({ icon: Icon, title, text }) => <article className="benefit-card" key={title}><Icon size={22} /><h3>{title}</h3><p>{text}</p></article>)}</div></section>
  )
}

export function FoxyAssistant() {
  const [open, setOpen] = useState(false)
  const [typing, setTyping] = useState(false)
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<string[]>([])

  const send = (text: string) => {
    if (!text.trim()) return
    setMessages((current) => [...current, text.trim()])
    setTyping(true)
    window.setTimeout(() => setTyping(false), 650)
  }
  const submit = (event: FormEvent) => { event.preventDefault(); send(message); setMessage('') }

  if (!open) return <button className="foxy-launcher" type="button" aria-label="Open Foxy AI" onClick={() => setOpen(true)}><img src="/brand/foxy-ai-logo.jpg" alt="" /><span>Foxy AI</span></button>

  return (
    <aside className="foxy-chat" id="foxy" aria-label="Foxy AI assistant">
      <div className="chat-header"><img src="/brand/foxy-ai-logo.jpg" alt="Foxy AI" /><div><strong>Foxy AI</strong><span>Your Campus Food Assistant</span></div><button type="button" aria-label="Minimize Foxy" onClick={() => setOpen(false)}><Minus size={16} /></button><button type="button" aria-label="Close Foxy" onClick={() => setOpen(false)}><X size={16} /></button></div>
      <div className="chat-body">
        <p className="chat-greeting"><b>Hi! I'm Foxy.</b> I can help you discover restaurants, find meals and explore campus delivery slots.</p>
        <span className="demo-label">Demo assistant · Gemini not connected</span>
        {messages.map((item, index) => <p className="chat-message" key={`${item}-${index}`}>{item}</p>)}
        {typing && <div className="typing"><i /><i /><i /></div>}
        <div className="chat-actions"><button type="button" onClick={() => send('Find restaurants')}>Find restaurants</button><button type="button" onClick={() => send('Suggest a meal')}>Suggest a meal</button><button type="button" onClick={() => send('Show student offers')}>Student offers</button><button type="button" onClick={() => send('Upcoming delivery slots')}>Delivery slots</button></div>
      </div>
      <form className="chat-input" onSubmit={submit}><input value={message} onChange={(event) => setMessage(event.target.value)} aria-label="Ask Foxy" placeholder="Ask me anything..." /><button type="submit" aria-label="Send message"><Send size={17} /></button></form>
    </aside>
  )
}
