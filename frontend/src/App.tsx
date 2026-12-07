import { useState } from 'react'
import { X } from 'lucide-react'
import { Navbar, HeroSection, FoodCategories, RestaurantGrid, ScheduledDeliverySection, StudentBenefits, FoxyAssistant } from './components/HomeSections'
import './App.css'

function App() {
  const [activeCategory, setActiveCategory] = useState('All')
  const [registrationOpen, setRegistrationOpen] = useState(false)

  return (
    <div className="app">
      <Navbar />
      <main id="top">
        <HeroSection onRegister={() => setRegistrationOpen(true)} />
        <FoodCategories active={activeCategory} onChange={setActiveCategory} />
        <RestaurantGrid active={activeCategory} />
        <ScheduledDeliverySection />
        <StudentBenefits />
      </main>
      <FoxyAssistant />

      {registrationOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setRegistrationOpen(false)}>
          <div className="registration-modal" role="dialog" aria-modal="true" aria-labelledby="registration-title" onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" type="button" aria-label="Close registration" onClick={() => setRegistrationOpen(false)}><X size={18} /></button>
            <span className="section-kicker">Campus onboarding</span>
            <h2 id="registration-title">Register Your College</h2>
            <p>Campus registration is available through our onboarding team. Share the college name and verification contact to begin scheduled delivery setup.</p>
            <button className="primary-action modal-action" type="button" onClick={() => setRegistrationOpen(false)}>Continue</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
