import type { ReactNode } from 'react'

export function GridIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
}

export function Icon({ children }: { children: ReactNode }) {
  return <span className="line-icon">{children}</span>
}

export function UtensilsIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v7M4 3v4c0 2 1 3 3 3m3-7v4c0 2-1 3-3 3M7 10v11M16 3v18M16 3c3 2 4 5 4 8h-4"/></svg>
}

export function ClockIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
}

export function SearchIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>
}

export function StarIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.8 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>
}
