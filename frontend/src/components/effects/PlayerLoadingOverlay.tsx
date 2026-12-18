import { Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PlasmaOrb } from './PlasmaOrb'

export type LoaderMode = 'idle' | 'initial' | 'buffering' | 'hidden'

interface PlayerLoadingOverlayProps {
  mode: LoaderMode
  error?: string | null
  onRetry?: () => void
  hintText?: string
  titleText?: string
}

interface VeilState {
  kind: 'initial' | 'idle'
  revealing: boolean
}

const MIN_VISIBLE_MS = 650
// Matches CSS @keyframes playerOverlayOut duration (1.35s) in violet.css.
const REVEAL_MS = 1350

export function PlayerLoadingOverlay({
  mode,
  error = null,
  onRetry,
  hintText = 'A moment. The picture is taking shape.',
  titleText = 'Preparing the film',
}: PlayerLoadingOverlayProps) {
  const [veil, setVeil] = useState<VeilState | null>(() =>
    mode === 'idle' || mode === 'initial' ? { kind: mode, revealing: false } : null,
  )
  const shownAtRef = useRef<number>(0)
  const revealing = veil?.revealing ?? false

  useEffect(() => {
    if (!revealing) {
      return
    }
    const revealTimer = setTimeout(() => {
      setVeil(null)
    }, REVEAL_MS)
    return () => clearTimeout(revealTimer)
  }, [revealing])

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | undefined
    let hideTimer: ReturnType<typeof setTimeout> | undefined

    if (mode === 'initial' || mode === 'idle' || error) {
      const kind: 'initial' | 'idle' = mode === 'idle' && !error ? 'idle' : 'initial'
      if (shownAtRef.current === 0) {
        shownAtRef.current = Date.now()
      }
      showTimer = setTimeout(() => {
        setVeil((prev) =>
          prev && prev.kind === kind && !prev.revealing ? prev : { kind, revealing: false },
        )
      }, 0)
    } else if (mode === 'hidden' && veil && !veil.revealing) {
      const kind = veil.kind
      const remaining =
        kind === 'initial' ? Math.max(0, MIN_VISIBLE_MS - (Date.now() - shownAtRef.current)) : 0
      hideTimer = setTimeout(() => {
        shownAtRef.current = 0
        const reduceMotion =
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
        if (kind !== 'initial' || reduceMotion) {
          setVeil(null)
          return
        }
        setVeil({ kind: 'initial', revealing: true })
      }, remaining)
    }

    return () => {
      if (showTimer) clearTimeout(showTimer)
      if (hideTimer) clearTimeout(hideTimer)
    }
  }, [mode, error, veil])

  if (mode === 'buffering' && !error) {
    return (
      <div className="player-buffering-overlay" role="status" aria-label="Буферизация видео">
        <span className="player-buffering-pill">
          <Loader2 className="size-4 animate-spin" />
          Буферизация…
        </span>
      </div>
    )
  }

  if (!veil || (mode === 'hidden' && veil.kind !== 'initial' && !veil.revealing)) {
    return null
  }

  const isIdle = veil.kind === 'idle' && !veil.revealing && !error
  const state = error ? 'error' : veil.revealing ? 'ready' : 'loading'
  const classes = [
    'player-loading',
    isIdle ? 'player-loading--idle' : '',
    veil.revealing ? 'is-revealing' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={classes} data-state={state} role="status" aria-live="polite">
      <div className="liquid-wash" aria-hidden="true" />
      <div className="loading-content">
        <PlasmaOrb active={!veil.revealing} />
        <div className="loading-message">
          <div className="orb-hint">{hintText}</div>
          <div className="loading-copy">{titleText}</div>
        </div>
      </div>
      {error ? (
        <div className="error-message">
          <span className="error-kicker">Playback interrupted</span>
          <strong>Не удалось начать воспроизведение</strong>
          <p>{error}</p>
          {onRetry ? (
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              ↻ Попробовать снова
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
