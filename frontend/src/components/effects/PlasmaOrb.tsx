import { useEffect, useId, useRef } from 'react'
import { clamp, makeSurface, smoothstep } from './orbSurface'

interface PlasmaOrbProps {
  active?: boolean
}

const SHAPE_CONFIG = [
  { key: 'glow', rx: 126, ry: 126, gain: 0.48 },
  { key: 'silhouette', rx: 113, ry: 113, gain: 1 },
  { key: 'clip', rx: 112, ry: 112, gain: 0.96 },
  { key: 'rim', rx: 112.5, ry: 112.5, gain: 1.02 },
] as const

const IDLE_FRAME_MS = 33
const ACTIVE_FRAME_MS = 16

export function PlasmaOrb({ active = true }: PlasmaOrbProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const id = (name: string) => `${uid}-${name}`
  const url = (name: string) => `url(#${id(name)})`

  const orbRef = useRef<HTMLDivElement | null>(null)
  const glowRef = useRef<SVGPathElement | null>(null)
  const silhouetteRef = useRef<SVGPathElement | null>(null)
  const clipRef = useRef<SVGPathElement | null>(null)
  const rimRef = useRef<SVGPathElement | null>(null)

  useEffect(() => {
    const orb = orbRef.current
    if (!active || !orb) {
      return
    }

    const field: HTMLElement | null = orb.closest('.video-frame')

    let targetX = 0
    let targetY = 0
    let currentX = 0
    let currentY = 0
    let targetRipple = 0
    let currentRipple = 0
    let pointerInside = false
    let pointerDirty = false
    let pendingClientX = 0
    let pendingClientY = 0
    let pendingSampleTime = 0
    let phase = 0
    let lastAppliedTime = 0
    let lastPointerTime = 0
    let lastClientX: number | null = null
    let lastClientY: number | null = null
    let rafId = 0
    let inViewport = true

    const mediaQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let reduceMotion = mediaQuery?.matches ?? false

    const applySurface = (x: number, y: number, ripple: number, time: number) => {
      const pressure = clamp(Math.hypot(x, y), 0, 0.56)
      const dirX = pressure > 0.018 ? x / pressure : Math.cos(time * 0.00015)
      const dirY = pressure > 0.018 ? y / pressure : Math.sin(time * 0.00015)

      const refs = {
        glow: glowRef.current,
        silhouette: silhouetteRef.current,
        clip: clipRef.current,
        rim: rimRef.current,
      }
      for (const shape of SHAPE_CONFIG) {
        refs[shape.key]?.setAttribute(
          'd',
          makeSurface(
            shape.rx,
            shape.ry,
            dirX,
            dirY,
            pressure * shape.gain + ripple * 0.075,
            phase,
            shape.gain,
          ),
        )
      }

      orb.style.setProperty('--orb-press', pressure.toFixed(3))
      orb.style.setProperty('--orb-rotate', `${(x * 1.1 - y * 0.8).toFixed(2)}deg`)
      orb.style.setProperty('--orb-x', `${(x * 2.8).toFixed(2)}px`)
      orb.style.setProperty('--orb-y', `${(y * 2.8).toFixed(2)}px`)
    }

    const computePointerTargets = () => {
      const frame = field?.getBoundingClientRect() ?? orb.getBoundingClientRect()
      if (frame.width === 0 || frame.height === 0) {
        pointerDirty = false
        return
      }
      const sphere = orb.getBoundingClientRect()
      const centerX = sphere.left + sphere.width / 2
      const centerY = sphere.top + sphere.height / 2
      const dx = (pendingClientX - centerX) / (frame.width * 0.52)
      const dy = (pendingClientY - centerY) / (frame.height * 0.52)
      const distance = Math.hypot(dx, dy)
      const directionLength = Math.max(distance, 0.0001)
      const amount = 0.52 * smoothstep(0.025, 1.08, distance)
      targetX = clamp((dx / directionLength) * amount, -0.52, 0.52)
      targetY = clamp((dy / directionLength) * amount, -0.52, 0.52)

      if (lastClientX !== null && lastClientY !== null && lastPointerTime) {
        const dt = Math.max(8, pendingSampleTime - lastPointerTime)
        const speed = Math.hypot(pendingClientX - lastClientX, pendingClientY - lastClientY) / dt
        targetRipple = Math.max(targetRipple, clamp(speed / 2.4, 0, 1) * (0.18 + amount * 0.72))
      }
      lastClientX = pendingClientX
      lastClientY = pendingClientY
      lastPointerTime = pendingSampleTime
      pointerDirty = false
    }

    const pointPressure = (event: Event) => {
      if (!(event instanceof PointerEvent)) {
        return
      }
      if (event.pointerType === 'touch' && event.buttons === 0) {
        return
      }
      pendingClientX = event.clientX
      pendingClientY = event.clientY
      pendingSampleTime = performance.now()
      pointerDirty = true
      pointerInside = true
      startLoop()
    }

    const handleEnter = () => {
      pointerInside = true
      startLoop()
    }

    const handleLeave = () => {
      pointerInside = false
      pointerDirty = false
      targetX = 0
      targetY = 0
      targetRipple = Math.max(targetRipple, 0.12)
      lastClientX = null
      lastClientY = null
      lastPointerTime = 0
      startLoop()
    }

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId)
        rafId = 0
      }
    }

    const breathe = (time: number) => {
      rafId = 0
      if (document.hidden || !inViewport) {
        return
      }

      const minInterval = pointerInside || currentRipple > 0.015 || pointerDirty ? ACTIVE_FRAME_MS : IDLE_FRAME_MS
      if (lastAppliedTime && time - lastAppliedTime < minInterval) {
        rafId = requestAnimationFrame(breathe)
        return
      }

      const dt = lastAppliedTime ? Math.min(40, time - lastAppliedTime) : 16.7
      lastAppliedTime = time
      if (pointerDirty) {
        computePointerTargets()
      }
      if (!reduceMotion) {
        phase = time * 0.00031
      }
      const amp = reduceMotion ? 0.4 : 1
      const naturalX = reduceMotion ? 0 : Math.sin(phase * 0.73) * 0.018
      const naturalY = reduceMotion ? 0 : Math.cos(phase * 0.59) * 0.016
      const followMs = pointerInside ? 310 : 1360
      const follow = 1 - Math.exp(-dt / followMs)
      currentX += (targetX * amp + naturalX - currentX) * follow
      currentY += (targetY * amp + naturalY - currentY) * follow
      const rippleFollow = 1 - Math.exp(-dt / 190)
      currentRipple += (targetRipple - currentRipple) * rippleFollow
      targetRipple *= Math.exp(-dt / 330)
      currentRipple *= Math.exp(-dt / 1450)
      applySurface(currentX, currentY, currentRipple * amp, reduceMotion ? 0 : time)

      if (
        reduceMotion &&
        !pointerDirty &&
        Math.abs(targetX * amp - currentX) + Math.abs(targetY * amp - currentY) < 0.0012 &&
        targetRipple < 0.0015 &&
        currentRipple < 0.0015
      ) {
        return
      }

      rafId = requestAnimationFrame(breathe)
    }

    const startLoop = () => {
      if (rafId || document.hidden || !inViewport) {
        return
      }
      lastAppliedTime = 0
      rafId = requestAnimationFrame(breathe)
    }

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop()
      } else {
        startLoop()
      }
    }

    const handleMotionChange = (event: MediaQueryListEvent) => {
      reduceMotion = event.matches
      stopLoop()
      startLoop()
    }

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0]
              inViewport = entry ? entry.isIntersecting : true
              if (inViewport) {
                startLoop()
              } else {
                stopLoop()
              }
            },
            { threshold: 0.05 },
          )
        : null

    field?.addEventListener('pointerenter', handleEnter, { passive: true })
    field?.addEventListener('pointermove', pointPressure, { passive: true })
    field?.addEventListener('pointerleave', handleLeave, { passive: true })
    document.addEventListener('visibilitychange', handleVisibility)
    mediaQuery?.addEventListener('change', handleMotionChange)
    observer?.observe(orb)

    applySurface(0, 0, 0, 0)
    startLoop()

    return () => {
      stopLoop()
      observer?.disconnect()
      field?.removeEventListener('pointerenter', handleEnter)
      field?.removeEventListener('pointermove', pointPressure)
      field?.removeEventListener('pointerleave', handleLeave)
      document.removeEventListener('visibilitychange', handleVisibility)
      mediaQuery?.removeEventListener('change', handleMotionChange)
    }
  }, [active])

  return (
    <div className="plasma-orb" ref={orbRef}>
      <svg viewBox="0 0 260 260" role="img" aria-label="Мягкая жидкая сфера, реагирующая на курсор">
        <defs>
          <radialGradient id={id('liquidBase')} cx="31%" cy="25%" r="80%">
            <stop offset="0" stopColor="#ddd5e9" stopOpacity=".62" />
            <stop offset=".12" stopColor="#b6a9ca" stopOpacity=".72" />
            <stop offset=".28" stopColor="#79679f" stopOpacity=".97" />
            <stop offset=".48" stopColor="#51416f" />
            <stop offset=".7" stopColor="#282139" />
            <stop offset=".88" stopColor="#151421" />
            <stop offset="1" stopColor="#080a13" />
          </radialGradient>
          <radialGradient id={id('liquidPink')} cx="34%" cy="34%" r="72%">
            <stop offset="0" stopColor="#e6deee" stopOpacity=".62" />
            <stop offset=".22" stopColor="#bca9d0" stopOpacity=".56" />
            <stop offset=".48" stopColor="#907ba9" stopOpacity=".46" />
            <stop offset=".76" stopColor="#674a8c" stopOpacity=".18" />
            <stop offset="1" stopColor="#49305e" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('liquidViolet')} cx="54%" cy="44%" r="72%">
            <stop offset="0" stopColor="#b8b0e7" stopOpacity=".82" />
            <stop offset=".26" stopColor="#8176c3" stopOpacity=".76" />
            <stop offset=".56" stopColor="#62558f" stopOpacity=".55" />
            <stop offset=".84" stopColor="#342b52" stopOpacity=".22" />
            <stop offset="1" stopColor="#1d1930" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('liquidRose')} cx="38%" cy="32%" r="74%">
            <stop offset="0" stopColor="#dcd4e9" stopOpacity=".58" />
            <stop offset=".28" stopColor="#b9a8d0" stopOpacity=".48" />
            <stop offset=".58" stopColor="#8b7aa7" stopOpacity=".24" />
            <stop offset="1" stopColor="#563c79" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('liquidIndigo')} cx="54%" cy="48%" r="72%">
            <stop offset="0" stopColor="#c3c1f0" stopOpacity=".58" />
            <stop offset=".3" stopColor="#8880c9" stopOpacity=".5" />
            <stop offset=".64" stopColor="#5f548e" stopOpacity=".27" />
            <stop offset="1" stopColor="#28233f" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('liquidMist')} cx="50%" cy="48%" r="66%">
            <stop offset="0" stopColor="#e0d9f1" stopOpacity=".34" />
            <stop offset=".4" stopColor="#a99bcf" stopOpacity=".2" />
            <stop offset="1" stopColor="#776795" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('liquidBlue')} cx="50%" cy="50%" r="65%">
            <stop offset="0" stopColor="#b5c5ed" stopOpacity=".48" />
            <stop offset=".43" stopColor="#7f91c5" stopOpacity=".27" />
            <stop offset="1" stopColor="#58658d" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('liquidAura')} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#a58bcf" stopOpacity=".35" />
            <stop offset=".58" stopColor="#7860a8" stopOpacity=".14" />
            <stop offset="1" stopColor="#655184" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('liquidDepth')} cx="72%" cy="76%" r="72%">
            <stop offset="0" stopColor="#070911" stopOpacity=".82" />
            <stop offset=".42" stopColor="#171326" stopOpacity=".48" />
            <stop offset=".78" stopColor="#34294b" stopOpacity=".12" />
            <stop offset="1" stopColor="#4d3d68" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id('pearlBloom')} cx="30%" cy="20%" r="64%">
            <stop offset="0" stopColor="#f2edf8" stopOpacity=".56" />
            <stop offset=".28" stopColor="#d4c8e6" stopOpacity=".24" />
            <stop offset=".72" stopColor="#a69abd" stopOpacity=".06" />
            <stop offset="1" stopColor="#a69abd" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('liquidCaustic')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e7def4" stopOpacity="0" />
            <stop offset=".3" stopColor="#d9c9ed" stopOpacity=".42" />
            <stop offset=".58" stopColor="#a99bcf" stopOpacity=".22" />
            <stop offset="1" stopColor="#b9c2e0" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id('liquidRim')} x1=".12" y1=".06" x2=".92" y2=".95">
            <stop offset="0" stopColor="#f5efff" stopOpacity=".78" />
            <stop offset=".18" stopColor="#d3c1ea" stopOpacity=".34" />
            <stop offset=".43" stopColor="#8b83bb" stopOpacity=".1" />
            <stop offset=".7" stopColor="#b3a2d3" stopOpacity=".3" />
            <stop offset="1" stopColor="#eee4f7" stopOpacity=".62" />
          </linearGradient>
          <linearGradient id={id('specularSweep')} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".8" />
            <stop offset=".28" stopColor="#e9e1f5" stopOpacity=".34" />
            <stop offset="1" stopColor="#d1c2ed" stopOpacity="0" />
          </linearGradient>
          <filter id={id('orbCloudBlend')} x="-22%" y="-22%" width="144%" height="144%">
            <feGaussianBlur stdDeviation="8.5" />
          </filter>
          <filter id={id('orbBlur')}>
            <feGaussianBlur stdDeviation="10" />
          </filter>
          <filter id={id('orbSpecular')}>
            <feGaussianBlur stdDeviation="2.8" />
          </filter>
          <filter id={id('orbSoftSpecular')}>
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <clipPath id={id('liquidClip')}>
            <path
              className="liquid-clip-shape"
              ref={clipRef}
              d="M130 18 C192 18 242 68 242 130 C242 192 192 242 130 242 C68 242 18 192 18 130 C18 68 68 18 130 18Z"
            />
          </clipPath>
        </defs>
        <path
          ref={glowRef}
          className="liquid-glow-shape"
          d="M130 3 C201 3 257 59 257 130 C257 201 201 257 130 257 C59 257 3 201 3 130 C3 59 59 3 130 3Z"
          fill={url('liquidAura')}
          opacity=".8"
          filter={url('orbBlur')}
        />
        <path
          ref={silhouetteRef}
          className="liquid-silhouette"
          d="M130 17 C192 17 243 68 243 130 C243 192 192 243 130 243 C68 243 17 192 17 130 C17 68 68 17 130 17Z"
          fill={url('liquidBase')}
        />
        <g clipPath={url('liquidClip')}>
          <ellipse cx="91" cy="78" rx="108" ry="88" fill={url('liquidPink')} className="liquid-blob blob-one" />
          <ellipse cx="176" cy="166" rx="111" ry="102" fill={url('liquidViolet')} className="liquid-blob blob-two" />
          <ellipse cx="196" cy="86" rx="83" ry="71" fill={url('liquidBlue')} className="liquid-blob blob-three" />
          <ellipse cx="173" cy="166" rx="112" ry="92" fill={url('liquidDepth')} opacity=".68" className="depth-lens" />
          <ellipse cx="91" cy="66" rx="80" ry="57" fill={url('pearlBloom')} opacity=".62" className="pearl-bloom" />
          <g className="liquid-clouds" filter={url('orbCloudBlend')}>
            <ellipse className="cloud-rose" cx="82" cy="122" rx="112" ry="91" fill={url('liquidRose')} opacity=".72" />
            <ellipse className="cloud-indigo" cx="177" cy="151" rx="116" ry="104" fill={url('liquidIndigo')} opacity=".76" />
            <ellipse className="cloud-mist" cx="135" cy="76" rx="105" ry="72" fill={url('liquidMist')} opacity=".6" />
          </g>
          <path
            className="liquid-caustic caustic-one"
            d="M35 145 C57 111 88 91 119 103 C148 114 171 137 204 122 C220 115 231 104 240 91"
            fill="none"
            stroke={url('liquidCaustic')}
            strokeWidth="2.1"
            strokeLinecap="round"
            opacity=".22"
            filter={url('orbSoftSpecular')}
          />
          <path
            className="liquid-caustic caustic-two"
            d="M55 198 C79 175 101 167 125 179 C150 192 171 205 196 192"
            fill="none"
            stroke={url('liquidCaustic')}
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity=".13"
            filter={url('orbSpecular')}
          />
          <path
            className="liquid-caustic caustic-three"
            d="M72 58 C96 45 116 47 136 58"
            fill="none"
            stroke="#f1e9fa"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity=".18"
            filter={url('orbSoftSpecular')}
          />
          <ellipse
            cx="76"
            cy="56"
            rx="66"
            ry="38"
            fill={url('specularSweep')}
            opacity=".32"
            filter={url('orbSoftSpecular')}
            transform="rotate(-28 76 56)"
          />
          <ellipse cx="192" cy="207" rx="70" ry="36" fill="#171329" opacity=".3" filter={url('orbBlur')} />
          <path
            d="M36 122 C50 70 94 42 142 42"
            fill="none"
            stroke="#f5efff"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity=".25"
            filter={url('orbSpecular')}
          />
        </g>
        <path
          ref={rimRef}
          className="liquid-rim-shape"
          d="M130 17.5 C192 17.5 242.5 68 242.5 130 C242.5 192 192 242.5 130 242.5 C68 242.5 17.5 192 17.5 130 C17.5 68 68 17.5 130 17.5Z"
          fill="none"
          stroke={url('liquidRim')}
          strokeWidth="1.35"
        />
        <path
          d="M43 94 C55 55 91 29 132 25"
          fill="none"
          stroke={url('specularSweep')}
          strokeWidth="3.4"
          strokeLinecap="round"
          opacity=".42"
          filter={url('orbSpecular')}
        />
        <path
          d="M29 125 C30 107 36 91 45 78"
          fill="none"
          stroke="#fff"
          strokeOpacity=".26"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <ellipse
          cx="82"
          cy="48"
          rx="28"
          ry="8"
          fill="#fff"
          opacity=".28"
          filter={url('orbSoftSpecular')}
          transform="rotate(-27 82 48)"
        />
        <ellipse
          cx="69"
          cy="65"
          rx="8"
          ry="3"
          fill="#fff"
          opacity=".48"
          filter={url('orbSpecular')}
          transform="rotate(-27 69 65)"
        />
      </svg>
    </div>
  )
}
