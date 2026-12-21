import { Lock, LogIn, ShieldAlert } from 'lucide-react'
import type { RouteView } from '../../types/app'

interface PortalAccessDeniedProps {
  portalName: string
  requiredRoleLabel: string
  description: string
  currentRole: string | null
  onNavigate?: (view: RouteView) => void
}

export function PortalAccessDenied({
  portalName,
  requiredRoleLabel,
  description,
  currentRole,
  onNavigate,
}: PortalAccessDeniedProps) {
  return (
    <div className="wolfy-page">
      <div className="mx-auto max-w-lg rounded-2xl border border-[#EAE2D8] bg-white p-6 shadow-xs sm:p-7">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#FC8019]">
            <Lock className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#FC8019]">
              <ShieldAlert className="h-3.5 w-3.5" /> {requiredRoleLabel} Authorization Required
            </span>
            <h1 className="font-display mt-1 text-xl font-extrabold text-[#17233D]">
              {portalName} Access Denied
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p>
            {currentRole && (
              <p className="mt-2.5 rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] px-3 py-2 text-xs text-slate-600">
                Current session: <strong className="text-[#17233D]">{currentRole.replace(/_/g, ' ')}</strong>. Your login session remains active; only accounts with the{' '}
                <strong className="text-[#17233D]">{requiredRoleLabel}</strong> role can open this portal.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate?.('login')}
                className="wolfy-btn-primary"
              >
                <LogIn className="h-4 w-4" />{' '}
                {currentRole ? `Sign In as ${requiredRoleLabel}` : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.('home')}
                className="wolfy-btn-secondary"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
