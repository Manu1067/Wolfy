import { Building2, Mail, MapPin, ShieldCheck, Store } from 'lucide-react'
import type { RouteView } from '../../types/app'

const CURRENT_YEAR = new Date().getFullYear()

export function Footer({
  onNavigate,
  compact = false,
}: {
  onNavigate: (view: RouteView) => void
  compact?: boolean
}) {
  return (
    <footer className={`${compact ? 'mt-4' : 'mt-16'} border-t border-[#233252] bg-[#17233D] pb-24 text-slate-300 md:pb-10`}>
      <div className="wolfy-container py-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 overflow-hidden rounded-xl bg-[#0B0F1A]">
                <img src="/brand/wolfy-logo.jpg" alt="WOLFY" className="h-10 w-10 object-cover" />
              </div>
              <div>
                <p className="font-display text-lg font-extrabold text-white">
                  WOLF<span className="text-[#FC8019]">Y</span>
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  Swiggy Campus Connect
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              Collective scheduled food delivery built for residential campuses located outside regular delivery zones — starting with our pilot model for IIIT Tiruchirappalli.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
              <ShieldCheck className="h-3.5 w-3.5" /> Hackathon Prototype · Sandbox Mode
            </div>
          </div>

          {/* Platform */}
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-white">Platform</h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'About WOLFY', view: 'how-it-works' as RouteView },
                { label: 'Explore Restaurants', view: 'restaurants' as RouteView },
                { label: 'Campus Delivery Hub', view: 'campus-delivery' as RouteView },
                { label: 'How It Works', view: 'how-it-works' as RouteView },
                { label: 'Student Offers', view: 'offers' as RouteView },
              ].map((link) => (
                <li key={link.label}>
                  <button
                    type="button"
                    onClick={() => onNavigate(link.view)}
                    className="transition hover:text-[#FC8019]"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Partnerships */}
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-white">Partnerships</h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('register-college')}
                  className="inline-flex items-center gap-1.5 transition hover:text-[#FC8019]"
                >
                  <Building2 className="h-4 w-4 text-[#FC8019]" /> Register Your College
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('partner')}
                  className="inline-flex items-center gap-1.5 transition hover:text-[#FC8019]"
                >
                  <Store className="h-4 w-4 text-[#FC8019]" /> Partner With Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="transition hover:text-[#FC8019]"
                >
                  Admin Operations Console
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="transition hover:text-[#FC8019]"
                >
                  Help Centre & Order Tracking
                </button>
              </li>
            </ul>
          </div>

          {/* Contact & Legal */}
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-white">Contact & Policies</h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" />
                <span>Pilot Campus: IIIT Tiruchirappalli, Sethurapatti, TN 620012</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-[#FC8019]" />
                <span>campus-connect@wolfy.demo</span>
              </li>
            </ul>
            <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-400">
              <button type="button" onClick={() => onNavigate('how-it-works')} className="hover:text-white">
                Privacy Policy
              </button>
              <span>·</span>
              <button type="button" onClick={() => onNavigate('how-it-works')} className="hover:text-white">
                Terms & Conditions
              </button>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>© {CURRENT_YEAR} WOLFY — Campus Food Delivery Prototype. Independent hackathon project; not an official Swiggy product.</p>
          <p>Payments & live fleet dispatch run in clearly labelled sandbox/demo mode.</p>
        </div>
      </div>
    </footer>
  )
}
