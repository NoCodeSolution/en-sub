import { useEffect, useRef, useState } from 'react'
import { PlasmaOrb } from './PlasmaOrb'

interface PlayerLoadingOverlayProps {
  visible: boolean
  error?: string | null
  onRetry?: () => void
  hintText?: string
  titleText?: string
}

const MIN_VISIBLE_MS = 650
const REVEAL_MS = 700

export function PlayerLoadingOverlay({
  visible,
  error = null,
  onRetry,
  hintText = 'A moment. The picture is taking shape.',
  titleText = 'Preparing the film',
}: PlayerLoadingOverlayProps) {
  const [rendered, setRendered] = useState(visible)
  const [revealing, setRevealing] = useState(false)
  const shownAtRef = useRef<number>(0)

  useEffect(() => {
    let showTimer: ReturnType<typeof setTimeout> | undefined
    let hideTimer: ReturnType<typeof setTimeout> | undefined
    let revealTimer: ReturnType<typeof setTimeout> | undefined

    if (visible || error) {
      if (shownAtRef.current === 0) {
        shownAtRef.current = Date.now()
      }
      if (!rendered || revealing) {
        showTimer = setTimeout(() => {
          setRendered(true)
          setRevealing(false)
        }, 0)
      }
    } else if (rendered) {
      const remaining = Math.max(0, MIN_VISIBLE_MS - (Date.now() - shownAtRef.current))
      hideTimer = setTimeout(() => {
        shownAtRef.current = 0
        const reduceMotion =
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
        if (reduceMotion) {
          setRendered(false)
          return
        }
        setRevealing(true)
        revealTimer = setTimeout(() => {
          setRendered(false)
          setRevealing(false)
        }, REVEAL_MS)
      }, remaining)
    }

    return () => {
      if (showTimer) clearTimeout(showTimer)
      if (hideTimer) clearTimeout(hideTimer)
      if (revealTimer) clearTimeout(revealTimer)
    }
  }, [visible, error, rendered, revealing])

  if (!rendered) {
    return null
  }

  const state = error ? 'error' : revealing ? 'ready' : 'loading'

  return (
    <div
      className={`player-loading${revealing ? ' is-revealing' : ''}`}
      data-state={state}
      role="status"
      aria-live="polite"
    >
      <div className="liquid-wash" aria-hidden="true" />
      <div className="loading-content">
        <PlasmaOrb active={!revealing} />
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
