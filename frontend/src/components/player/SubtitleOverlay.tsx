import { useMemo, type CSSProperties, type KeyboardEvent } from 'react'
import { useActiveCue } from '../../features/player/useActiveCue'
import { hexToRgba } from '../../features/subtitles/color'
import { tokenizeSubtitleText } from '../../features/subtitles/tokenize'
import type { SubtitleCue, SubtitleTrack } from '../../features/subtitles/types'
import { useSubtitleSettingsStore } from '../../stores/subtitleSettingsStore'

const EMPTY_CUES: readonly SubtitleCue[] = []

interface SubtitleOverlayProps {
  video: HTMLVideoElement | null
  enTrack: SubtitleTrack | null
  ruTrack: SubtitleTrack | null
  onWordClick: (word: string) => void
}

export function SubtitleOverlay({
  video,
  enTrack,
  ruTrack,
  onWordClick,
}: SubtitleOverlayProps) {
  const fontSizePx = useSubtitleSettingsStore((state) => state.fontSizePx)
  const textColor = useSubtitleSettingsStore((state) => state.textColor)
  const backgroundColor = useSubtitleSettingsStore((state) => state.backgroundColor)
  const backgroundOpacity = useSubtitleSettingsStore((state) => state.backgroundOpacity)
  const position = useSubtitleSettingsStore((state) => state.position)
  const enVisible = useSubtitleSettingsStore((state) => state.en.visible)
  const ruVisible = useSubtitleSettingsStore((state) => state.ru.visible)
  const enOffset = useSubtitleSettingsStore((state) => state.en.offsetSeconds)
  const ruOffset = useSubtitleSettingsStore((state) => state.ru.offsetSeconds)

  const enCue = useActiveCue(video, enTrack?.cues ?? EMPTY_CUES, enOffset)
  const ruCue = useActiveCue(video, ruTrack?.cues ?? EMPTY_CUES, ruOffset)

  const enTokens = useMemo(
    () => (enCue && enVisible ? tokenizeSubtitleText(enCue.text) : []),
    [enCue, enVisible],
  )

  if (!enTokens.length && !(ruCue && ruVisible)) {
    return null
  }

  const cueStyle: CSSProperties = {
    fontSize: `${fontSizePx}px`,
    color: textColor,
    backgroundColor: hexToRgba(backgroundColor, backgroundOpacity),
  }

  const handleWordKeyDown = (event: KeyboardEvent<HTMLSpanElement>, word: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onWordClick(word)
    }
  }

  return (
    <div
      className={`subtitle-overlay subtitle-overlay--${position}`}
      data-testid="subtitle-overlay"
    >
      {enTokens.length > 0 ? (
        <div className="subtitle-cue subtitle-cue--en" style={cueStyle}>
          {enTokens.map((token, index) =>
            token.type === 'word' ? (
              <span
                key={`${index}:${token.text}`}
                className="subtitle-word"
                role="button"
                tabIndex={0}
                onClick={() => onWordClick(token.text)}
                onKeyDown={(event) => handleWordKeyDown(event, token.text)}
              >
                {token.text}
              </span>
            ) : (
              <span key={`${index}:${token.text}`} className="subtitle-separator">
                {token.text}
              </span>
            ),
          )}
        </div>
      ) : null}
      {ruCue && ruVisible ? (
        <div className="subtitle-cue subtitle-cue--ru" style={cueStyle}>
          {ruCue.text}
        </div>
      ) : null}
    </div>
  )
}
