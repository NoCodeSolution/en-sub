import { useMediaPlayer } from '@vidstack/react'
import { cn } from 'cn'
import { useCallback, useMemo, useState, type CSSProperties, type MouseEvent } from 'react'
import { tokenizeSubtitleText } from '../../features/subtitles/tokenize'
import {
  useSubtitleSettingsStore,
  type SubtitlePosition,
} from '../../stores/subtitleSettingsStore'
import { PhraseCard } from './PhraseCard'
import { WordCard } from './WordCard'

type CueSelection =
  | {
      kind: 'word'
      tokenIndex: number
      word: string
      anchorEl: HTMLButtonElement
    }
  | {
      kind: 'phrase'
      startTokenIndex: number
      endTokenIndex: number
      phrase: string
      anchorEl: HTMLButtonElement
    }

interface InteractiveCueProps {
  text: string
  style?: CSSProperties
  subtitlePosition?: SubtitlePosition
  onWordClick?: (word: string) => void
}

export function InteractiveCue({
  text,
  style,
  subtitlePosition = 'bottom',
  onWordClick,
}: InteractiveCueProps) {
  const player = useMediaPlayer()
  const autoPause = useSubtitleSettingsStore((state) => state.autoPause)
  const [selection, setSelection] = useState<CueSelection | null>(null)
  const [rangeAnchorIndex, setRangeAnchorIndex] = useState<number | null>(null)

  const tokens = useMemo(() => tokenizeSubtitleText(text), [text])

  const closeSelection = useCallback(() => {
    setSelection(null)
    setRangeAnchorIndex(null)
  }, [])

  const pauseForCard = () => {
    if (autoPause && player) {
      void Promise.resolve(player.pause()).catch(() => undefined)
    }
  }

  const handleWordClick = (
    index: number,
    tokenText: string,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault()
    event.stopPropagation()
    const button = event.currentTarget

    if (event.shiftKey && rangeAnchorIndex !== null) {
      const start = Math.min(rangeAnchorIndex, index)
      const end = Math.max(rangeAnchorIndex, index)
      if (start < end) {
        const phrase = tokens
          .slice(start, end + 1)
          .map((token) => token.text)
          .join('')
          .trim()
        if (phrase) {
          pauseForCard()
          setSelection({
            kind: 'phrase',
            startTokenIndex: start,
            endTokenIndex: end,
            phrase,
            anchorEl: button,
          })
          return
        }
      }
    }

    setRangeAnchorIndex(index)
    pauseForCard()
    setSelection({ kind: 'word', tokenIndex: index, word: tokenText, anchorEl: button })
    onWordClick?.(tokenText)
  }

  return (
    <>
      <div
        className="subtitle-cue subtitle-cue--en max-w-[94%] rounded-md px-[0.5em] py-[0.16em] text-center leading-[1.35] font-medium whitespace-pre-line shadow-md [overflow-wrap:break-word]"
        style={style}
      >
        {tokens.map((token, index) => {
          if (token.type !== 'word') {
            return (
              <span
                key={`${index}:${token.text}`}
                className="subtitle-separator whitespace-pre-wrap"
              >
                {token.text}
              </span>
            )
          }

          const isWordSelected =
            selection?.kind === 'word' && selection.tokenIndex === index
          const inPhraseRange =
            selection?.kind === 'phrase' &&
            index >= selection.startTokenIndex &&
            index <= selection.endTokenIndex
          const isSelected = isWordSelected || inPhraseRange

          return (
            <button
              key={`${index}:${token.text}`}
              type="button"
              data-token-index={index}
              className={cn('subtitle-word', isSelected && 'is-selected')}
              aria-pressed={isSelected}
              onPointerDown={(event) => event.stopPropagation()}
              onPointerUp={(event) => event.stopPropagation()}
              onClick={(event) => handleWordClick(index, token.text, event)}
            >
              {token.text}
            </button>
          )
        })}
      </div>
      {selection?.kind === 'word' ? (
        <WordCard
          key={`word:${selection.tokenIndex}:${selection.word}`}
          word={selection.word}
          context={text}
          anchorEl={selection.anchorEl}
          subtitlePosition={subtitlePosition}
          onClose={closeSelection}
        />
      ) : null}
      {selection?.kind === 'phrase' ? (
        <PhraseCard
          key={`phrase:${selection.startTokenIndex}:${selection.endTokenIndex}`}
          text={selection.phrase}
          context={text}
          anchorEl={selection.anchorEl}
          subtitlePosition={subtitlePosition}
          onClose={closeSelection}
        />
      ) : null}
    </>
  )
}
