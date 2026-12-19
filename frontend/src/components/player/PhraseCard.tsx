import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import type { SubtitlePosition } from '../../stores/subtitleSettingsStore'
import {
  TRANSLATION_GC_MS,
  WORD_TRANSLATION_STALE_MS,
  translatePhrase,
} from '../../features/translation/api'
import {
  TranslationCardError,
  TranslationCardLoading,
  TranslationCardShell,
} from './TranslationCardShell'
import { useCardPopover } from './useCardPopover'

interface PhraseCardProps {
  text: string
  onClose: () => void
  context?: string
  anchorEl?: HTMLElement | null
  subtitlePosition?: SubtitlePosition
  sourceLang?: string
  targetLang?: string
}

export function PhraseCard({
  text,
  onClose,
  context,
  anchorEl = null,
  subtitlePosition = 'bottom',
  sourceLang = 'en',
  targetLang = 'ru',
}: PhraseCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const normalizedPhrase = text.trim()

  const { closeAndRestoreFocus } = useCardPopover({
    anchorEl,
    cardRef,
    onClose,
    preferredSide: subtitlePosition === 'bottom' ? 'top' : 'bottom',
  })

  const query = useQuery({
    queryKey: [
      'translation',
      'phrase',
      normalizedPhrase.toLowerCase(),
      sourceLang,
      targetLang,
    ],
    queryFn: ({ signal }) =>
      translatePhrase(
        {
          text: normalizedPhrase,
          sourceLang,
          targetLang,
          context: context ?? normalizedPhrase,
        },
        signal,
      ),
    enabled: normalizedPhrase.length > 0,
    staleTime: WORD_TRANSLATION_STALE_MS,
    gcTime: TRANSLATION_GC_MS,
    retry: false,
  })

  return (
    <TranslationCardShell
      cardRef={cardRef}
      ariaLabel={`Карточка фразы: ${text}`}
      onClose={closeAndRestoreFocus}
      busy={query.isPending}
      footerMeta={query.data?.provider}
      title={
        <>
          <span className="translation-card__kicker">Фраза</span>
          <h3 className="translation-card__phrase">{text}</h3>
        </>
      }
    >
      {query.isPending ? (
        <TranslationCardLoading label="Переводим фразу…" />
      ) : query.isError ? (
        <TranslationCardError
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : query.data ? (
        <div className="translation-card__body">
          <span className="translation-card__kicker">Перевод</span>
          <p className="translation-card__phrase-translation">
            {query.data.translation || 'Перевод не найден'}
          </p>
        </div>
      ) : null}
    </TranslationCardShell>
  )
}
