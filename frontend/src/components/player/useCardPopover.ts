import {
  useCallback,
  useEffect,
  useLayoutEffect,
  type RefObject,
} from 'react'

interface UseCardPopoverOptions {
  anchorEl: HTMLElement | null
  cardRef: RefObject<HTMLDivElement | null>
  onClose: () => void
  preferredSide: 'top' | 'bottom'
}

function computePosition(
  anchorEl: HTMLElement | null,
  cardWidth: number,
  cardHeight: number,
  preferredSide: 'top' | 'bottom',
): { top: number; left: number; maxHeight: number } {
  const viewportWidth =
    window.innerWidth || document.documentElement.clientWidth || 1024
  const viewportHeight =
    window.innerHeight || document.documentElement.clientHeight || 768
  const padding = 8
  const gap = 10
  const maxHeight = Math.max(120, viewportHeight - padding * 2)

  let preferredTop: number
  let fallbackTop: number
  let left: number

  if (anchorEl) {
    const rect = anchorEl.getBoundingClientRect()
    left = rect.left + rect.width / 2 - cardWidth / 2
    const aboveTop = rect.top - cardHeight - gap
    const belowTop = rect.bottom + gap
    preferredTop = preferredSide === 'top' ? aboveTop : belowTop
    fallbackTop = preferredSide === 'top' ? belowTop : aboveTop
  } else {
    left = (viewportWidth - cardWidth) / 2
    preferredTop =
      preferredSide === 'top'
        ? Math.min(viewportHeight * 0.24, viewportHeight - cardHeight - padding)
        : viewportHeight - cardHeight - Math.max(96, viewportHeight * 0.2)
    fallbackTop = (viewportHeight - cardHeight) / 2
  }

  let top = preferredTop
  if (top < padding || top + cardHeight > viewportHeight - padding) {
    if (fallbackTop >= padding && fallbackTop + cardHeight <= viewportHeight - padding) {
      top = fallbackTop
    }
  }

  const clampedLeft = Math.min(
    Math.max(left, padding),
    Math.max(padding, viewportWidth - cardWidth - padding),
  )
  const clampedTop = Math.min(
    Math.max(top, padding),
    Math.max(padding, viewportHeight - cardHeight - padding),
  )

  return { top: clampedTop, left: clampedLeft, maxHeight }
}

export function useCardPopover({
  anchorEl,
  cardRef,
  onClose,
  preferredSide,
}: UseCardPopoverOptions) {
  const closeAndRestoreFocus = useCallback(() => {
    if (anchorEl && anchorEl.isConnected) {
      anchorEl.focus({ preventScroll: true })
    }
    onClose()
  }, [anchorEl, onClose])

  const updatePosition = useCallback(() => {
    const card = cardRef.current
    if (!card) {
      return
    }
    const rect = card.getBoundingClientRect()
    const fallbackWidth = Math.min(320, Math.max(200, (window.innerWidth || 1024) - 16))
    const fallbackHeight = Math.min(260, Math.max(140, (window.innerHeight || 768) - 16))
    const cardWidth = rect.width || card.offsetWidth || fallbackWidth
    const cardHeight = rect.height || card.offsetHeight || fallbackHeight
    const { top, left, maxHeight } = computePosition(
      anchorEl,
      cardWidth,
      cardHeight,
      preferredSide,
    )
    card.style.left = `${Math.round(left)}px`
    card.style.top = `${Math.round(top)}px`
    card.style.maxHeight = `${Math.round(maxHeight)}px`
  }, [anchorEl, cardRef, preferredSide])

  useLayoutEffect(() => {
    updatePosition()
  })

  useEffect(() => {
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    document.addEventListener('fullscreenchange', updatePosition)

    const observer =
      typeof ResizeObserver !== 'undefined' && cardRef.current
        ? new ResizeObserver(() => updatePosition())
        : null
    if (observer && cardRef.current) {
      observer.observe(cardRef.current)
    }

    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
      document.removeEventListener('fullscreenchange', updatePosition)
      observer?.disconnect()
    }
  }, [cardRef, updatePosition])

  useEffect(() => {
    const handlePointerDown = (event: Event) => {
      const target = event.target
      if (!(target instanceof Node)) {
        return
      }
      if (cardRef.current?.contains(target)) {
        return
      }
      if (target instanceof Element && target.closest('.subtitle-word')) {
        return
      }
      closeAndRestoreFocus()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [cardRef, closeAndRestoreFocus])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      closeAndRestoreFocus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [closeAndRestoreFocus])

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true })
  }, [cardRef])

  return { closeAndRestoreFocus }
}
