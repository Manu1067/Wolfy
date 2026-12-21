import { useEffect, useRef, useState } from 'react'

interface SmartHeaderOptions {
  /** Always show header when scrolled within this distance of the top (px). */
  topOffset?: number
  /** Ignore tiny scroll movements below this threshold (px) to prevent flicker. */
  deltaThreshold?: number
  /** Lock header visible (e.g. while a dropdown, campus selector, or mobile menu is open). */
  forceVisible?: boolean
  /** Reset header to visible whenever this key changes (e.g. active route). */
  resetKey?: string
}

function getScrollY(): number {
  if (typeof window === 'undefined') return 0
  return Math.max(0, window.scrollY || document.documentElement.scrollTop || 0)
}

/**
 * Scroll-direction visibility hook for the global WOLFY navbar.
 * - Uses a passive window scroll listener + rAF gating for smooth 60fps performance.
 * - Always visible near the top of the page or when forceVisible is true.
 * - Hides on downward scroll past topOffset, reveals immediately on upward scroll.
 */
export function useSmartHeader({
  topOffset = 84,
  deltaThreshold = 6,
  forceVisible = false,
  resetKey,
}: SmartHeaderOptions = {}) {
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const lastYRef = useRef(0)
  const rafRef = useRef<number | null>(null)
  const forceVisibleRef = useRef(forceVisible)

  useEffect(() => {
    forceVisibleRef.current = forceVisible
    if (forceVisible) {
      const id = window.requestAnimationFrame(() => {
        setHidden(false)
        lastYRef.current = getScrollY()
      })
      return () => window.cancelAnimationFrame(id)
    }
  }, [forceVisible])

  // Reveal cleanly on route change without firing synchronously inside the effect body
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      const y = getScrollY()
      setHidden(false)
      setScrolled(y > 12)
      lastYRef.current = y
    })
    return () => window.cancelAnimationFrame(id)
  }, [resetKey])

  useEffect(() => {
    if (typeof window === 'undefined') return
    lastYRef.current = getScrollY()

    const update = () => {
      rafRef.current = null
      const currentY = getScrollY()
      const prevY = lastYRef.current
      const delta = currentY - prevY

      setScrolled(currentY > 12)

      // Always reveal near the top or while any dropdown/menu is open
      if (currentY <= topOffset || forceVisibleRef.current) {
        setHidden(false)
        lastYRef.current = currentY
        return
      }

      // Ignore insignificant micro-scroll changes without overwriting lastYRef,
      // so slow continuous scrolling still accumulates and triggers cleanly.
      if (Math.abs(delta) < deltaThreshold) {
        return
      }

      setHidden(delta > 0)
      lastYRef.current = currentY
    }

    const onScroll = () => {
      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(update)
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [topOffset, deltaThreshold])

  return {
    isHidden: forceVisible ? false : hidden,
    isScrolled: scrolled,
  }
}
