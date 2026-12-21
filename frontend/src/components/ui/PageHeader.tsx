import type { ReactNode } from 'react'

export function PageHeader({
  kicker,
  title,
  subtitle,
  icon,
  actions,
  badge,
}: {
  kicker: string
  title: string
  subtitle?: string
  icon?: ReactNode
  actions?: ReactNode
  badge?: ReactNode
}) {
  return (
    <section className="wolfy-page-header">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="wolfy-kicker">
            {icon}
            {kicker}
          </span>
          {badge}
        </div>
        <h1 className="wolfy-page-title mt-1.5">{title}</h1>
        {subtitle && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">{subtitle}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </section>
  )
}
