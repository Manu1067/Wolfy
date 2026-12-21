import { ArrowRight, Lock, LogIn, ShieldAlert } from 'lucide-react'
import type { RouteView } from '../../types/app'

interface PortalAccessDeniedProps {
  portalName: string
  requiredRoleLabel: string
  description: string
  currentRole: string | null
  onNavigate?: (view: RouteView) => void
}

function getAuthorizedPortal(role: string | null): { label: string; view: RouteView } | null {
  switch (role) {
    case 'STUDENT':
      return { label: 'Open Student Portal', view: 'dashboard' }
    case 'COLLEGE_ADMIN':
      return { label: 'Open College Admin Portal', view: 'college-admin' }
    case 'ADMIN':
    case 'PLATFORM_ADMIN':
      return { label: 'Open Platform Admin Portal', view: 'admin' }
    case 'RESTAURANT_PARTNER':
      return { label: 'Open Restaurant Partner Portal', view: 'partner' }
    default:
      return null
  }
}

export function PortalAccessDenied({
  portalName,
  requiredRoleLabel,
  description,
  currentRole,
  onNavigate,
}: PortalAccessDeniedProps) {
  const authorizedPortal = getAuthorizedPortal(currentRole)

  return (
    <div className="wolfy-page">
      <div className="mx-auto max-w-xl rounded-[20px] border border-[#EAE2D8] bg-white p-8 text-center shadow-[0_8px_28px_rgba(23,35,61,0.06)]">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF3E8] text-[#FC8019]">
          <Lock className="h-7 w-7" />
        </div>
        <span className="wolfy-kicker mx-auto">
          <ShieldAlert className="h-3.5 w-3.5" /> {requiredRoleLabel} Access Required
        </span>
        <h1 className="wolfy-page-title mt-3">{portalName} Restricted</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
        {currentRole && (
          <p className="mt-3 rounded-xl border border-[#ECE6DE] bg-[#FFF9F3] px-3.5 py-2 text-xs text-slate-600">
            Signed in as <strong className="text-[#17233D]">{currentRole.replace(/_/g, ' ')}</strong>. Your session stays active — switching portals does not grant additional role permissions.
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {authorizedPortal ? (
            <button
              type="button"
              onClick={() => onNavigate?.(authorizedPortal.view)}
              className="wolfy-btn-primary"
            >
              {authorizedPortal.label} <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate?.('login')}
              className="wolfy-btn-primary"
            >
              <LogIn className="h-4 w-4" /> Sign In to Continue
            </button>
          )}
          {currentRole && (
            <button
              type="button"
              onClick={() => onNavigate?.('login')}
              className="wolfy-btn-secondary"
            >
              Switch Account
            </button>
          )}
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
  )
}
