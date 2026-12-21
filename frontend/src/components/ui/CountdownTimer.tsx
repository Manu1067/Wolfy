import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'

function computeRemaining(iso: string) {
  const diff = Math.max(0, new Date(iso).getTime() - Date.now())
  const totalSec = Math.floor(diff / 1000)
  const hrs = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  return { diff, hrs, mins, secs }
}

export function CountdownTimer({
  targetIso,
  compact = false,
  className = '',
}: {
  targetIso: string
  compact?: boolean
  className?: string
}) {
  const [rem, setRem] = useState(() => computeRemaining(targetIso))

  useEffect(() => {
    const id = window.setInterval(() => {
      setRem(computeRemaining(targetIso))
    }, 1000)
    return () => window.clearInterval(id)
  }, [targetIso])

  const pad = (n: number) => String(n).padStart(2, '0')

  if (rem.diff <= 0) {
    return (
      <span className={`inline-flex items-center gap-1.5 font-semibold text-red-600 ${className}`}>
        <Clock className="h-3.5 w-3.5" /> Cutoff reached
      </span>
    )
  }

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono tabular-nums ${className}`}>
      <Clock className="h-3.5 w-3.5 shrink-0" />
      {compact
        ? `${pad(rem.hrs)}:${pad(rem.mins)}:${pad(rem.secs)}`
        : `${pad(rem.hrs)}h ${pad(rem.mins)}m ${pad(rem.secs)}s left`}
    </span>
  )
}
