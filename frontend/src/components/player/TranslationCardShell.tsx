import { Loader2, Plus, RotateCcw, X } from 'lucide-react'
import { useEffect, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { cn } from 'cn'
import { formatTranslationError } from '../../features/translation/api'

interface TranslationCardShellProps {
  title: ReactNode
  ariaLabel: string
  onClose: () => void
  cardRef: RefObject<HTMLDivElement | null>
  children: ReactNode
  footerMeta?: ReactNode
  busy?: boolean
  className?: string
}

function getPortalTarget(): HTMLElement | null {
  if (typeof document === 'undefined') {
    return null
  }
  const fullscreen = document.fullscreenElement
  if (fullscreen instanceof HTMLElement) {
    return fullscreen
  }
  return document.body
}

export function TranslationCardShell({
  title,
  ariaLabel,
  onClose,
  cardRef,
  children,
  footerMeta,
  busy = false,
  className,
}: TranslationCardShellProps) {
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(getPortalTarget)

  useEffect(() => {
    const handleFullscreenChange = () => {
      setPortalTarget(getPortalTarget())
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  if (!portalTarget) {
    return null
  }

  return createPortal(
    <div
      ref={cardRef}
      className={cn('translation-card', className)}
      role="dialog"
      aria-modal="false"
      aria-label={ariaLabel}
      aria-busy={busy || undefined}
      tabIndex={-1}
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onKeyDownCapture={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.nativeEvent.stopPropagation()
          event.stopPropagation()
          onClose()
          return
        }
        event.nativeEvent.stopPropagation()
        event.stopPropagation()
      }}
    >
      <div className="translation-card__header">
        <div className="translation-card__title-group">{title}</div>
        <button
          type="button"
          className="translation-card__close"
          aria-label="Закрыть карточку"
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </button>
      </div>
      {children}
      <div className="translation-card__footer">
        {footerMeta ? <span className="translation-card__provider">{footerMeta}</span> : null}
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="translation-card__save-wrap" tabIndex={0} title="Этап 3">
                <button
                  type="button"
                  className="translation-card__btn translation-card__btn--save"
                  disabled
                >
                  <Plus aria-hidden="true" />
                  В словарь
                </button>
              </span>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={6} className="z-[1300]">
              Этап 3
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>,
    portalTarget,
  )
}

export function TranslationCardLoading({ label }: { label: string }) {
  return (
    <div className="translation-card__loading" role="status">
      <div className="translation-card__loading-line">
        <Loader2 className="translation-card__spinner" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <span className="translation-card__skeleton" style={{ width: '84%' }} />
      <span className="translation-card__skeleton" style={{ width: '66%' }} />
      <span className="translation-card__skeleton" style={{ width: '48%' }} />
    </div>
  )
}

interface TranslationCardErrorProps {
  error: unknown
  onRetry: () => void
  retrying: boolean
}

export function TranslationCardError({
  error,
  onRetry,
  retrying,
}: TranslationCardErrorProps) {
  return (
    <div className="translation-card__error" role="alert">
      <p
        className="translation-card__error-text"
        title={error instanceof Error ? error.message : undefined}
      >
        {formatTranslationError(error)}
      </p>
      <button
        type="button"
        className="translation-card__btn"
        onClick={onRetry}
        disabled={retrying}
      >
        <RotateCcw aria-hidden="true" />
        Повторить
      </button>
    </div>
  )
}
