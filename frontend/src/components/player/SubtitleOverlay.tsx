import { useMediaPlayer } from '@vidstack/react'
import { cn } from 'cn'
import { useMemo, type CSSProperties, type KeyboardEvent } from 'react'
import { useActiveCue } from '../../features/player/useActiveCue'
import { hexToRgba } from '../../features/subtitles/color'
import { tokenizeSubtitleText } from '../../features/subtitles/tokenize'
import type { SubtitleCue, SubtitleTrack } from '../../features/subtitles/types'
import { useSubtitleSettingsStore } from '../../stores/subtitleSettingsStore'

const EMPTY_CUES: readonly SubtitleCue[] = []

interface SubtitleOverlayProps {
  enTrack: SubtitleTrack | null
  ruTrack: SubtitleTrack | null
  onWordClick: (word: string) => void
}

export function SubtitleOverlay({
  enTrack,
  ruTrack,
  onWordClick,
}: SubtitleOverlayProps) {
  const player = useMediaPlayer()
  const fontSizePx = useSubtitleSettingsStore((state) => state.fontSizePx)
  const fontFamily = useSubtitleSettingsStore((state) => state.fontFamily)
  const textColor = useSubtitleSettingsStore((state) => state.textColor)
  const backgroundColor = useSubtitleSettingsStore((state) => state.backgroundColor)
  const backgroundOpacity = useSubtitleSettingsStore((state) => state.backgroundOpacity)
  const position = useSubtitleSettingsStore((state) => state.position)
  const enVisible = useSubtitleSettingsStore((state) => state.en.visible)
  const ruVisible = useSubtitleSettingsStore((state) => state.ru.visible)
  const enOffset = useSubtitleSettingsStore((state) => state.en.offsetSeconds)
  const ruOffset = useSubtitleSettingsStore((state) => state.ru.offsetSeconds)

  const enCue = useActiveCue(player, enTrack?.cues ?? EMPTY_CUES, enOffset)
  const ruCue = useActiveCue(player, ruTrack?.cues ?? EMPTY_CUES, ruOffset)

  const enTokens = useMemo(
    () => (enCue && enVisible ? tokenizeSubtitleText(enCue.text) : []),
    [enCue, enVisible],
  )

  if (!enTokens.length && !(ruCue && ruVisible)) {
    return null
  }

  const cueStyle: CSSProperties = {
    fontSize: `${fontSizePx}px`,
    fontFamily: `"${fontFamily}", sans-serif`,
    color: textColor,
    backgroundColor: hexToRgba(backgroundColor, backgroundOpacity),
  }

  const handleWordKeyDown = (event: KeyboardEvent<HTMLSpanElement>, word: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      event.stopPropagation()
      onWordClick(word)
    }
  }

  return (
    <div
      className={cn(
        'subtitle-overlay pointer-events-none absolute inset-x-4 z-30 flex flex-col items-center gap-1.5 sm:inset-x-8',
        position === 'bottom' ? 'bottom-20 sm:bottom-24' : 'top-5',
      )}
      data-testid="subtitle-overlay"
    >
      {enTokens.length > 0 ? (
        <div
          className="subtitle-cue subtitle-cue--en max-w-[94%] rounded-md px-[0.5em] py-[0.16em] text-center leading-[1.35] font-medium whitespace-pre-line shadow-md [overflow-wrap:break-word]"
          style={cueStyle}
        >
          {enTokens.map((token, index) =>
            token.type === 'word' ? (
              <span
                key={`${index}:${token.text}`}
                className="subtitle-word pointer-events-auto cursor-pointer rounded-[3px] px-px transition-colors duration-100 hover:bg-indigo-500/75 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-400"
                role="button"
                tabIndex={0}
                onPointerUp={(event) => {
                  event.stopPropagation()
                }}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  onWordClick(token.text)
                }}
                onKeyDown={(event) => handleWordKeyDown(event, token.text)}
              >
                {token.text}
              </span>
            ) : (
              <span
                key={`${index}:${token.text}`}
                className="subtitle-separator whitespace-pre-wrap"
              >
                {token.text}
              </span>
            ),
          )}
        </div>
      ) : null}
      {ruCue && ruVisible ? (
        <div
          className="subtitle-cue subtitle-cue--ru max-w-[94%] rounded-md px-[0.5em] py-[0.16em] text-center leading-[1.35] font-medium whitespace-pre-line opacity-95 shadow-md [overflow-wrap:break-word]"
          style={cueStyle}
        >
          {ruCue.text}
        </div>
      ) : null}
    </div>
  )
}
