import { useQuery } from '@tanstack/react-query'
import { Volume2 } from 'lucide-react'
import { useRef } from 'react'
import type { SubtitlePosition } from '../../stores/subtitleSettingsStore'
import {
  TRANSLATION_GC_MS,
  WORD_TRANSLATION_STALE_MS,
  translateWord,
} from '../../features/translation/api'
import { usePronunciation } from '../../features/translation/usePronunciation'
import {
  TranslationCardError,
  TranslationCardLoading,
  TranslationCardShell,
} from './TranslationCardShell'
import { useCardPopover } from './useCardPopover'

interface WordCardProps {
  word: string
  onClose: () => void
  context?: string
  anchorEl?: HTMLElement | null
  subtitlePosition?: SubtitlePosition
  sourceLang?: string
  targetLang?: string
}

export function WordCard({
  word,
  onClose,
  context,
  anchorEl = null,
  subtitlePosition = 'bottom',
  sourceLang = 'en',
  targetLang = 'ru',
}: WordCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const normalizedWord = word.trim()
  const { speak, canSpeak } = usePronunciation()

  const { closeAndRestoreFocus } = useCardPopover({
    anchorEl,
    cardRef,
    onClose,
    preferredSide: subtitlePosition === 'bottom' ? 'top' : 'bottom',
  })

  const query = useQuery({
    queryKey: ['translation', normalizedWord.toLowerCase(), sourceLang, targetLang],
    queryFn: ({ signal }) =>
      translateWord(
        {
          word: normalizedWord,
          sourceLang,
          targetLang,
          context: context ?? normalizedWord,
        },
        signal,
      ),
    enabled: normalizedWord.length > 0,
    staleTime: WORD_TRANSLATION_STALE_MS,
    gcTime: TRANSLATION_GC_MS,
    retry: false,
  })

  const data = query.data
  const lemma = data?.lemma?.trim() ?? ''
  const transcription = data?.transcription?.trim() ?? ''
  const showLemma =
    lemma.length > 0 && lemma.toLowerCase() !== normalizedWord.toLowerCase()
  const speakable = canSpeak(data?.audioUrl)
  const translations = data?.translations.filter((item) => item.text?.trim()) ?? []

  return (
    <TranslationCardShell
      cardRef={cardRef}
      ariaLabel={`Карточка слова: ${word}`}
      onClose={closeAndRestoreFocus}
      busy={query.isPending}
      footerMeta={data?.provider}
      title={
        <>
          <h3 className="translation-card__word">{word}</h3>
          {showLemma ? (
            <p className="translation-card__lemma">{normalizedWord} → {lemma}</p>
          ) : null}
        </>
      }
    >
      {query.isPending ? (
        <TranslationCardLoading label="Загрузка перевода…" />
      ) : query.isError ? (
        <TranslationCardError
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : data ? (
        <div className="translation-card__body">
          <div className="translation-card__pronunciation">
            {transcription ? (
              <span className="translation-card__transcription">{data.transcription}</span>
            ) : null}
            <button
              type="button"
              className="translation-card__btn translation-card__btn--speak"
              onClick={() => speak(normalizedWord, data.audioUrl)}
              disabled={!speakable}
              title={
                !speakable
                  ? 'Озвучка недоступна в этом браузере'
                  : data.audioUrl
                    ? 'Прослушать аудио словаря'
                    : 'Озвучить через SpeechSynthesis (en)'
              }
            >
              <Volume2 aria-hidden="true" />
              Озвучить
            </button>
          </div>
          {translations.length > 0 ? (
            <ul className="translation-card__list" aria-label="Переводы">
              {translations.map((item, index) => (
                <li
                  key={`${item.text}:${index}`}
                  className="translation-card__item"
                >
                  <span className="translation-card__translation">{item.text}</span>
                  {item.partOfSpeech ? (
                    <span className="translation-card__pos">{item.partOfSpeech}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="translation-card__muted">Перевод не найден</p>
          )}
        </div>
      ) : null}
    </TranslationCardShell>
  )
}
