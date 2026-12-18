import { useMediaPlayer } from '@vidstack/react'
import { cn } from 'cn'
import { type CSSProperties } from 'react'
import { useActiveCue } from '../../features/player/useActiveCue'
import { hexToRgba } from '../../features/subtitles/color'
import type { SubtitleCue, SubtitleTrack } from '../../features/subtitles/types'
import { useSubtitleSettingsStore } from '../../stores/subtitleSettingsStore'
import { InteractiveCue } from './InteractiveCue'

const EMPTY_CUES: readonly SubtitleCue[] = []

interface SubtitleOverlayProps {
  enTrack: SubtitleTrack | null
  ruTrack: SubtitleTrack | null
  resetKey?: string
  onWordClick?: (word: string) => void
}

export function SubtitleOverlay({
  enTrack,
  ruTrack,
  resetKey = '',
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

  const showEn = Boolean(enCue && enVisible)
  const showRu = Boolean(ruCue && ruVisible)

  if (!showEn && !showRu) {
    return null
  }

  const cueStyle: CSSProperties = {
    fontSize: `${fontSizePx}px`,
    fontFamily: `"${fontFamily}", sans-serif`,
    color: textColor,
    backgroundColor: hexToRgba(backgroundColor, backgroundOpacity),
  }

  return (
    <div
      className={cn(
        'subtitle-overlay pointer-events-none absolute inset-x-4 z-30 flex flex-col items-center gap-1.5 sm:inset-x-8',
        position === 'bottom' ? 'bottom-20 sm:bottom-24' : 'top-5',
      )}
      data-testid="subtitle-overlay"
    >
      {showEn && enCue ? (
        <InteractiveCue
          key={`${resetKey}:${enCue.startMs}:${enCue.endMs}:${enCue.text}`}
          text={enCue.text}
          style={cueStyle}
          subtitlePosition={position}
          onWordClick={onWordClick}
        />
      ) : null}
      {showRu && ruCue ? (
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
