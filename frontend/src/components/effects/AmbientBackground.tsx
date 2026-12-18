import { useEffect, useId, useRef } from 'react'

const PATHS: readonly (readonly [string, string])[] = [
  ['line-wide', 'M -180 244 C 110 72 285 112 462 254 S 756 428 976 270 S 1338 102 1760 292'],
  ['line-core', 'M -180 244 C 110 72 285 112 462 254 S 756 428 976 270 S 1338 102 1760 292'],
  ['line-fine', 'M -180 244 C 110 72 285 112 462 254 S 756 428 976 270 S 1338 102 1760 292'],
  ['line-wide', 'M -160 738 C 140 612 310 550 524 674 S 862 850 1072 694 S 1402 560 1750 730'],
  ['line-core', 'M -160 738 C 140 612 310 550 524 674 S 862 850 1072 694 S 1402 560 1750 730'],
  ['line-fine', 'M -160 738 C 140 612 310 550 524 674 S 862 850 1072 694 S 1402 560 1750 730'],
  ['line-core', 'M -160 468 C 118 348 300 342 500 464 S 850 588 1058 462 S 1396 344 1760 470'],
  ['line-wide', 'M -220 48 C 120 250 310 290 560 164 S 1000 -30 1240 116 S 1500 260 1770 120'],
  ['line-core', 'M -220 48 C 120 250 310 290 560 164 S 1000 -30 1240 116 S 1500 260 1770 120'],
  ['line-fine', 'M -220 48 C 120 250 310 290 560 164 S 1000 -30 1240 116 S 1500 260 1770 120'],
]

interface AmbientBackgroundProps {
  enabled?: boolean
}

export function AmbientBackground({ enabled = true }: AmbientBackgroundProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const gradientId = `${uid}-ambientFlow`
  const wideFilter = `${uid}-ambientWideGlow`
  const coreFilter = `${uid}-ambientLineGlow`
  const fineFilter = `${uid}-ambientFineGlow`

  useEffect(() => {
    const wrap = wrapRef.current
    if (!enabled || !wrap) {
      return
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return
    }

    let tx = 0
    let ty = 0
    let cx = 0
    let cy = 0
    let raf = 0

    const tick = () => {
      cx += (tx - cx) * 0.055
      cy += (ty - cy) * 0.055
      wrap.style.setProperty('--line-wide-x', `${(cx * 0.22).toFixed(2)}px`)
      wrap.style.setProperty('--line-wide-y', `${(cy * 0.22).toFixed(2)}px`)
      wrap.style.setProperty('--line-main-x', `${(cx * 0.56).toFixed(2)}px`)
      wrap.style.setProperty('--line-main-y', `${(cy * 0.56).toFixed(2)}px`)
      wrap.style.setProperty('--line-fine-x', `${(cx * 0.9).toFixed(2)}px`)
      wrap.style.setProperty('--line-fine-y', `${(cy * 0.9).toFixed(2)}px`)
      if (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.035) {
        raf = requestAnimationFrame(tick)
      } else {
        raf = 0
      }
    }

    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        return
      }
      tx = (event.clientX / window.innerWidth - 0.5) * 20
      ty = (event.clientY / window.innerHeight - 0.5) * 20
      if (!raf) {
        raf = requestAnimationFrame(tick)
      }
    }

    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      if (raf) {
        cancelAnimationFrame(raf)
      }
    }
  }, [enabled])

  return (
    <>
      <div
        className="ambient"
        aria-hidden="true"
        style={enabled ? undefined : { display: 'none' }}
      />
      <div
        className="liquid-lines"
        aria-hidden="true"
        ref={wrapRef}
        style={enabled ? undefined : { display: 'none' }}
      >
        <svg
          viewBox="0 0 1600 1000"
          preserveAspectRatio="none"
          width="100%"
          height="100%"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2=".24">
              <stop offset="0" stopColor="#8066aa" stopOpacity=".08" />
              <stop offset=".36" stopColor="#aa83bd" stopOpacity=".62" />
              <stop offset=".68" stopColor="#bd82ac" stopOpacity=".42" />
              <stop offset="1" stopColor="#8196c5" stopOpacity=".1" />
            </linearGradient>
            <filter id={wideFilter} x="-30%" y="-100%" width="160%" height="300%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <filter id={coreFilter} x="-20%" y="-70%" width="140%" height="240%">
              <feGaussianBlur stdDeviation="1.8" />
            </filter>
            <filter id={fineFilter} x="-20%" y="-70%" width="140%" height="240%">
              <feGaussianBlur stdDeviation=".75" />
            </filter>
          </defs>
          {PATHS.map(([className, d], index) => (
            <path
              key={`${className}-${index}`}
              className={className}
              d={d}
              stroke={`url(#${gradientId})`}
              filter={`url(#${className === 'line-wide' ? wideFilter : className === 'line-core' ? coreFilter : fineFilter})`}
            />
          ))}
        </svg>
      </div>
    </>
  )
}
