import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { motion } from 'framer-motion'

export const WOLFY_EASE = [0.22, 1, 0.36, 1] as const

/**
 * Smoothly animates between numeric values using rAF + ease-out cubic.
 * Respects prefers-reduced-motion automatically.
 */
export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  durationMs = 480,
  locale = true,
  className = '',
}: {
  value: number
  prefix?: string
  suffix?: string
  durationMs?: number
  locale?: boolean
  className?: string
}) {
  const [display, setDisplay] = useState(value)
  const prevRef = useRef(value)

  useEffect(() => {
    const startVal = prevRef.current
    if (startVal === value) return

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    if (reduced) {
      prevRef.current = value
      const id = window.requestAnimationFrame(() => setDisplay(value))
      return () => window.cancelAnimationFrame(id)
    }

    let rafId = 0
    const startTime = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(Math.round(startVal + (value - startVal) * eased))
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        prevRef.current = value
      }
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [value, durationMs])

  const formatted = locale ? display.toLocaleString('en-IN') : String(display)
  return <span className={`tabular-nums ${className}`}>{prefix}{formatted}{suffix}</span>
}

/**
 * Subtle viewport reveal — runs once per section so state updates never replay it.
 */
export function RevealSection({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode
  delay?: number
  className?: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.36, delay, ease: WOLFY_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

/**
 * Animated SVG stroke-draw checkmark for confirmations & completed steps.
 */
export function AnimatedCheckmark({
  size = 44,
  stroke = '#0F8A5F',
}: {
  size?: number
  stroke?: string
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" fill="none" aria-hidden="true">
      <motion.circle
        cx="26"
        cy="26"
        r="23"
        stroke={stroke}
        strokeWidth="3"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.35, ease: WOLFY_EASE }}
      />
      <motion.path
        d="M15 27L22.5 34.5L37 19"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.28, delay: 0.2, ease: WOLFY_EASE }}
      />
    </svg>
  )
}

const CONFETTI_BURST = [
  { tx: '-58px', ty: '-54px', color: '#FC8019' },
  { tx: '-32px', ty: '-72px', color: '#0F8A5F' },
  { tx: '0px', ty: '-78px', color: '#F59E0B' },
  { tx: '34px', ty: '-70px', color: '#FC8019' },
  { tx: '60px', ty: '-52px', color: '#17233D' },
  { tx: '-74px', ty: '-22px', color: '#10B981' },
  { tx: '74px', ty: '-20px', color: '#F59E0B' },
  { tx: '-44px', ty: '-36px', color: '#EF4444' },
  { tx: '46px', ty: '-34px', color: '#0F8A5F' },
  { tx: '-16px', ty: '-56px', color: '#17233D' },
  { tx: '18px', ty: '-58px', color: '#EF4444' },
  { tx: '0px', ty: '-44px', color: '#FC8019' },
]

/**
 * Brief, tasteful particle burst rendered strictly on real state transitions
 * (e.g. batch reaches threshold or payment succeeds). Disabled in reduced motion.
 */
export function CelebrationBurst({ active }: { active: boolean }) {
  if (!active) return null
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute left-1/2 top-1/2 z-30 h-0 w-0"
    >
      {CONFETTI_BURST.map((p, i) => (
        <span
          key={i}
          className="wolfy-confetti-dot absolute -left-1 -top-1 h-2.5 w-2.5 rounded-sm"
          style={
            {
              backgroundColor: p.color,
              animationDelay: `${i * 18}ms`,
              '--tx': p.tx,
              '--ty': p.ty,
            } as CSSProperties
          }
        />
      ))}
    </span>
  )
}
