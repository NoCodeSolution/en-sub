import { hexToRgba } from '../../features/subtitles/color'
import { useSubtitleSettingsStore } from '../../stores/subtitleSettingsStore'

export function CaptionDemo() {
  const fontSizePx = useSubtitleSettingsStore((state) => state.fontSizePx)
  const fontFamily = useSubtitleSettingsStore((state) => state.fontFamily)
  const textColor = useSubtitleSettingsStore((state) => state.textColor)
  const backgroundColor = useSubtitleSettingsStore((state) => state.backgroundColor)
  const backgroundOpacity = useSubtitleSettingsStore((state) => state.backgroundOpacity)
  const position = useSubtitleSettingsStore((state) => state.position)

  return (
    <div
      className="subtitle-demo"
      id="sampleCaption"
      style={{
        display: 'flex',
        alignItems: position === 'top' ? 'flex-start' : 'flex-end',
        justifyContent: 'center',
        padding: '24px 16px',
      }}
      data-testid="caption-demo"
    >
      <span
        className="caption"
        style={{
          fontSize: `${fontSizePx}px`,
          fontFamily: `"${fontFamily}", sans-serif`,
          color: textColor,
          backgroundColor: hexToRgba(backgroundColor, backgroundOpacity),
        }}
      >
        The future is <b style={{ color: '#bd9bff' }}>now.</b>
      </span>
    </div>
  )
}
