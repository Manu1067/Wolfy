import { useState } from 'react'
import { motion } from 'framer-motion'
import { WOLFY_EASE } from './MotionPrimitives'

export function BarChartCard({
  title,
  subtitle,
  data,
  unit = '',
  accentColor = '#FC8019',
}: {
  title: string
  subtitle?: string
  data: Array<{ label: string; value: number; color?: string }>
  unit?: string
  accentColor?: string
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  const max = Math.max(1, ...data.map((d) => d.value))

  return (
    <div className="wolfy-card flex h-full min-h-[268px] flex-col justify-between">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#17233D]">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {hovered !== null && data[hovered] && (
          <span className="rounded-full bg-[#FFF1E6] px-2.5 py-0.5 text-xs font-bold text-[#E06B0A]">
            {data[hovered].label}: {data[hovered].value.toLocaleString('en-IN')}{unit}
          </span>
        )}
      </div>
      <div className="space-y-3">
        {data.map((item, idx) => {
          const pct = Math.max(4, Math.round((item.value / max) * 100))
          return (
            <div
              key={item.label}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              className="group cursor-default"
            >
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="truncate pr-2 font-medium text-slate-700">{item.label}</span>
                <span className="shrink-0 font-bold tabular-nums text-[#17233D]">
                  {item.value.toLocaleString('en-IN')}{unit}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  initial={{ width: 0 }}
                  whileInView={{ width: `${pct}%` }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.55, delay: idx * 0.05, ease: WOLFY_EASE }}
                  className="h-full rounded-full transition-colors group-hover:brightness-95"
                  style={{ backgroundColor: item.color ?? accentColor }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function SparklineAreaCard({
  title,
  subtitle,
  data,
  unit = '',
}: {
  title: string
  subtitle?: string
  data: Array<{ label: string; value: number }>
  unit?: string
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  const width = 460
  const height = 140
  const padX = 24
  const padY = 18
  const innerW = width - padX * 2
  const innerH = height - padY * 2

  const pts = data.map((d, i) => {
    const x = padX + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW)
    const y = padY + innerH - (d.value / max) * innerH
    return { x, y, ...d }
  })

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const areaPath = `${linePath} L ${pts[pts.length - 1]?.x ?? padX} ${padY + innerH} L ${padX} ${padY + innerH} Z`

  return (
    <div className="wolfy-card flex h-full min-h-[268px] flex-col justify-between">
      <div className="mb-3">
        <h3 className="text-sm font-bold text-[#17233D]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      <svg viewBox={`0 0 ${width} ${height + 24}`} className="w-full overflow-visible">
        <defs>
          <linearGradient id="wolfyAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FC8019" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FC8019" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((t) => {
          const y = padY + innerH * t
          return <line key={t} x1={padX} x2={width - padX} y1={y} y2={y} stroke="#EFEAE3" strokeDasharray="4 4" />
        })}
        <motion.path
          d={areaPath}
          fill="url(#wolfyAreaGrad)"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.55, ease: WOLFY_EASE }}
        />
        <motion.path
          d={linePath}
          fill="none"
          stroke="#FC8019"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.75, ease: WOLFY_EASE }}
        />
        {pts.map((p) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="#fff" stroke="#FC8019" strokeWidth="2.5" />
            <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="10" fontWeight="700" fill="#17233D">
              {p.value}{unit}
            </text>
            <text x={p.x} y={height + 14} textAnchor="middle" fontSize="11" fill="#64748B">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
