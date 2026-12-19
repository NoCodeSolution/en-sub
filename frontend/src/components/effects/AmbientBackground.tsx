import { useEffect, useRef } from 'react'

const PARALLAX_RANGE_PX = 76
const NORMAL_LERP = 0.055
const REDUCED_LERP = 0.03
const REDUCED_AMPLITUDE = 0.4

interface AmbientBackgroundProps {
  enabled?: boolean
}

export function AmbientBackground({ enabled = true }: AmbientBackgroundProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const wrap = wrapRef.current
    if (!enabled || !wrap) {
      return
    }

    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let reduceMotion = mediaQuery?.matches ?? false

    let tx = 0
    let ty = 0
    let cx = 0
    let cy = 0
    let raf = 0

    const stopRaf = () => {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const tick = () => {
      raf = 0
      if (document.hidden) {
        return
      }
      const amp = reduceMotion ? REDUCED_AMPLITUDE : 1
      const lerp = reduceMotion ? REDUCED_LERP : NORMAL_LERP
      const goalX = tx * amp
      const goalY = ty * amp
      cx += (goalX - cx) * lerp
      cy += (goalY - cy) * lerp
      wrap.style.setProperty('--parallax-x', `${cx.toFixed(2)}px`)
      wrap.style.setProperty('--parallax-y', `${cy.toFixed(2)}px`)
      if (Math.abs(goalX - cx) + Math.abs(goalY - cy) > 0.04) {
        raf = requestAnimationFrame(tick)
      }
    }

    const schedule = () => {
      if (!raf && !document.hidden) {
        raf = requestAnimationFrame(tick)
      }
    }

    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || window.innerWidth <= 0 || window.innerHeight <= 0) {
        return
      }
      tx = (event.clientX / window.innerWidth - 0.5) * PARALLAX_RANGE_PX
      ty = (event.clientY / window.innerHeight - 0.5) * PARALLAX_RANGE_PX
      schedule()
    }

    const handleVisibility = () => {
      if (document.hidden) {
        stopRaf()
      } else {
        schedule()
      }
    }

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reduceMotion = event.matches
      schedule()
    }

    window.addEventListener('pointermove', move, { passive: true })
    document.addEventListener('visibilitychange', handleVisibility)
    mediaQuery?.addEventListener('change', handleMotionChange)

    return () => {
      stopRaf()
      window.removeEventListener('pointermove', move)
      document.removeEventListener('visibilitychange', handleVisibility)
      mediaQuery?.removeEventListener('change', handleMotionChange)
    }
  }, [enabled])

  return (
    <div
      className="ambient aurora"
      aria-hidden="true"
      data-testid="ambient-background"
      ref={wrapRef}
      style={enabled ? undefined : { display: 'none' }}
    >
      <div className="aurora-layer aurora-layer--nebula">
        <div className="aurora-ribbon aurora-ribbon--nebula" />
      </div>
      <div className="aurora-layer aurora-layer--primary">
        <div className="aurora-ribbon aurora-ribbon--primary" />
      </div>
      <div className="aurora-layer aurora-layer--secondary">
        <div className="aurora-ribbon aurora-ribbon--secondary" />
      </div>
      <div className="aurora-layer aurora-layer--accent">
        <div className="aurora-ribbon aurora-ribbon--accent" />
      </div>
      <div className="aurora-grain" />
    </div>
  )
}
