import type { SubtitleLanguage } from '../../features/subtitles/types'
import {
  useSubtitleSettingsStore,
  type SubtitlePosition,
} from '../../stores/subtitleSettingsStore'

interface OffsetControlProps {
  language: SubtitleLanguage
  label: string
}

function OffsetControl({ language, label }: OffsetControlProps) {
  const offsetSeconds = useSubtitleSettingsStore(
    (state) => state[language].offsetSeconds,
  )
  const visible = useSubtitleSettingsStore((state) => state[language].visible)
  const setTrackOffset = useSubtitleSettingsStore((state) => state.setTrackOffset)
  const setTrackVisible = useSubtitleSettingsStore((state) => state.setTrackVisible)

  const stepOffset = (delta: number) => {
    setTrackOffset(language, Math.round((offsetSeconds + delta) * 10) / 10)
  }

  return (
    <div className="settings-track">
      <div className="settings-track__header">
        <span className="settings-track__title">{label}</span>
        <label className="settings-checkbox">
          <input
            type="checkbox"
            checked={visible}
            onChange={(event) => setTrackVisible(language, event.currentTarget.checked)}
          />
          Показывать
        </label>
      </div>
      <div className="settings-field">
        <span className="settings-field__label">Смещение, сек</span>
        <div className="offset-control">
          <button
            type="button"
            className="offset-control__step"
            aria-label={`Уменьшить смещение ${label}`}
            onClick={() => stepOffset(-0.1)}
          >
            −
          </button>
          <input
            className="offset-control__input"
            type="number"
            step={0.1}
            min={-600}
            max={600}
            value={offsetSeconds}
            aria-label={`Смещение дорожки ${label} в секундах`}
            onChange={(event) => {
              const value = event.currentTarget.valueAsNumber
              if (Number.isFinite(value)) {
                setTrackOffset(language, value)
              }
            }}
          />
          <button
            type="button"
            className="offset-control__step"
            aria-label={`Увеличить смещение ${label}`}
            onClick={() => stepOffset(0.1)}
          >
            +
          </button>
          <button
            type="button"
            className="offset-control__reset"
            onClick={() => setTrackOffset(language, 0)}
          >
            0
          </button>
        </div>
      </div>
    </div>
  )
}

export function SubtitleSettingsPanel() {
  const fontSizePx = useSubtitleSettingsStore((state) => state.fontSizePx)
  const textColor = useSubtitleSettingsStore((state) => state.textColor)
  const backgroundColor = useSubtitleSettingsStore((state) => state.backgroundColor)
  const backgroundOpacity = useSubtitleSettingsStore(
    (state) => state.backgroundOpacity,
  )
  const position = useSubtitleSettingsStore((state) => state.position)
  const autoPause = useSubtitleSettingsStore((state) => state.autoPause)
  const setFontSizePx = useSubtitleSettingsStore((state) => state.setFontSizePx)
  const setTextColor = useSubtitleSettingsStore((state) => state.setTextColor)
  const setBackgroundColor = useSubtitleSettingsStore(
    (state) => state.setBackgroundColor,
  )
  const setBackgroundOpacity = useSubtitleSettingsStore(
    (state) => state.setBackgroundOpacity,
  )
  const setPosition = useSubtitleSettingsStore((state) => state.setPosition)
  const setAutoPause = useSubtitleSettingsStore((state) => state.setAutoPause)
  const resetSettings = useSubtitleSettingsStore((state) => state.resetSettings)

  const selectPosition = (next: SubtitlePosition) => setPosition(next)

  return (
    <section className="settings-panel" aria-label="Настройки субтитров">
      <div className="settings-panel__header">
        <h2 className="settings-panel__title">Настройки субтитров</h2>
        <button type="button" className="button button--ghost" onClick={resetSettings}>
          Сбросить
        </button>
      </div>

      <div className="settings-grid">
        <div className="settings-field">
          <label className="settings-field__label" htmlFor="subtitle-font-size">
            Размер шрифта: <output>{fontSizePx} px</output>
          </label>
          <input
            id="subtitle-font-size"
            type="range"
            min={14}
            max={48}
            step={1}
            value={fontSizePx}
            onChange={(event) => setFontSizePx(event.currentTarget.valueAsNumber)}
          />
        </div>

        <div className="settings-field">
          <span className="settings-field__label">Цвет текста</span>
          <div className="color-field">
            <input
              type="color"
              value={textColor}
              aria-label="Цвет текста субтитров"
              onChange={(event) => setTextColor(event.currentTarget.value)}
            />
            <code>{textColor}</code>
          </div>
        </div>

        <div className="settings-field">
          <span className="settings-field__label">Цвет фона</span>
          <div className="color-field">
            <input
              type="color"
              value={backgroundColor}
              aria-label="Цвет фона субтитров"
              onChange={(event) => setBackgroundColor(event.currentTarget.value)}
            />
            <code>{backgroundColor}</code>
          </div>
        </div>

        <div className="settings-field">
          <label className="settings-field__label" htmlFor="subtitle-bg-opacity">
            Прозрачность фона: <output>{Math.round(backgroundOpacity * 100)}%</output>
          </label>
          <input
            id="subtitle-bg-opacity"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={backgroundOpacity}
            onChange={(event) => setBackgroundOpacity(event.currentTarget.valueAsNumber)}
          />
        </div>

        <div className="settings-field">
          <span className="settings-field__label">Положение субтитров</span>
          <div className="segmented-control" role="group" aria-label="Положение субтитров">
            <button
              type="button"
              className={position === 'bottom' ? 'is-active' : ''}
              aria-pressed={position === 'bottom'}
              onClick={() => selectPosition('bottom')}
            >
              Снизу
            </button>
            <button
              type="button"
              className={position === 'top' ? 'is-active' : ''}
              aria-pressed={position === 'top'}
              onClick={() => selectPosition('top')}
            >
              Сверху
            </button>
          </div>
        </div>

        <div className="settings-field settings-field--switch">
          <label className="settings-checkbox">
            <input
              type="checkbox"
              checked={autoPause}
              onChange={(event) => setAutoPause(event.currentTarget.checked)}
            />
            Автопауза при открытии карточки слова
          </label>
        </div>

        <OffsetControl language="en" label="Английская (EN)" />
        <OffsetControl language="ru" label="Русская (RU)" />
      </div>
      <p className="settings-panel__hint">
        Смещение добавляется к текущему времени видео: «+» показывает реплики раньше,
        «−» — позже.
      </p>
    </section>
  )
}
