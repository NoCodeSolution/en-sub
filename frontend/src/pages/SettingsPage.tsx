import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { VioletSelect } from '@/components/ui/select-control'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/ui/toast-context'
import { cn } from 'cn'
import { CaptionDemo } from '../components/catalog/CaptionDemo'
import {
  SUBTITLE_FONT_FAMILIES,
  useSubtitleSettingsStore,
  type SubtitleFontFamily,
  type SubtitlePosition,
} from '../stores/subtitleSettingsStore'
import { useUiPreferencesStore } from '../stores/uiPreferencesStore'

const TEXT_SWATCHES = ['#ffffff', '#f4f2fa', '#a78bfa', '#e45abf', '#f3c86a']
const BG_SWATCHES = ['#000000', '#14161c', '#292c35', '#1e3a8a', '#450a0a']

export function SettingsPage() {
  const fontSizePx = useSubtitleSettingsStore((state) => state.fontSizePx)
  const fontFamily = useSubtitleSettingsStore((state) => state.fontFamily)
  const textColor = useSubtitleSettingsStore((state) => state.textColor)
  const backgroundColor = useSubtitleSettingsStore((state) => state.backgroundColor)
  const backgroundOpacity = useSubtitleSettingsStore((state) => state.backgroundOpacity)
  const position = useSubtitleSettingsStore((state) => state.position)
  const autoPause = useSubtitleSettingsStore((state) => state.autoPause)
  const enVisible = useSubtitleSettingsStore((state) => state.en.visible)
  const ruVisible = useSubtitleSettingsStore((state) => state.ru.visible)
  const enOffset = useSubtitleSettingsStore((state) => state.en.offsetSeconds)
  const ruOffset = useSubtitleSettingsStore((state) => state.ru.offsetSeconds)

  const setFontSizePx = useSubtitleSettingsStore((state) => state.setFontSizePx)
  const setFontFamily = useSubtitleSettingsStore((state) => state.setFontFamily)
  const setTextColor = useSubtitleSettingsStore((state) => state.setTextColor)
  const setBackgroundColor = useSubtitleSettingsStore((state) => state.setBackgroundColor)
  const setBackgroundOpacity = useSubtitleSettingsStore((state) => state.setBackgroundOpacity)
  const setPosition = useSubtitleSettingsStore((state) => state.setPosition)
  const setAutoPause = useSubtitleSettingsStore((state) => state.setAutoPause)
  const setTrackVisible = useSubtitleSettingsStore((state) => state.setTrackVisible)
  const setTrackOffset = useSubtitleSettingsStore((state) => state.setTrackOffset)
  const resetSettings = useSubtitleSettingsStore((state) => state.resetSettings)

  const ambientEnabled = useUiPreferencesStore((state) => state.ambientEnabled)
  const setAmbientEnabled = useUiPreferencesStore((state) => state.setAmbientEnabled)
  const { notify } = useToast()

  return (
    <>
      <div className="page-title">
        <div>
          <span className="eyebrow">Make it comfortable</span>
          <h1>Preferences</h1>
          <p>Настройки субтитров и просмотра сохраняются на этом устройстве автоматически.</p>
        </div>
        <span className="tag">Saved on this device</span>
      </div>

      <div className="grid-two">
        <section className="panel">
          <h2>Subtitle appearance</h2>
          <p className="muted" style={{ fontSize: 12, margin: '7px 0 4px' }}>
            Демо-кадр ниже обновляется сразу при изменении настроек.
          </p>
          <div style={{ margin: '18px 0' }}>
            <CaptionDemo />
          </div>

          <div className="form-row">
            <label>Font size</label>
            <div className="flex items-center gap-4">
              <Slider
                min={14}
                max={48}
                step={1}
                value={[fontSizePx]}
                aria-label="Размер шрифта субтитров"
                onValueChange={(values) => {
                  const next = values[0]
                  if (next !== undefined) setFontSizePx(next)
                }}
              />
              <small className="muted w-12 shrink-0 text-right" id="sizeValue">
                {fontSizePx}px
              </small>
            </div>
          </div>

          <div className="form-row">
            <label id="settingsFontFamilyLabel" htmlFor="settingsFontFamily">Font family</label>
            <VioletSelect
              id="settingsFontFamily"
              labelId="settingsFontFamilyLabel"
              ariaLabel="Шрифт субтитров"
              value={fontFamily}
              options={SUBTITLE_FONT_FAMILIES.map((family) => ({ value: family, label: family }))}
              onChange={(next) => setFontFamily(next as SubtitleFontFamily)}
            />
          </div>

          <div className="form-row">
            <label>Text color</label>
            <div className="swatches items-center">
              {TEXT_SWATCHES.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={cn('swatch', textColor.toLowerCase() === color && 'selected')}
                  style={{ '--swatch': color } as CSSProperties}
                  aria-label={`Цвет текста ${color}`}
                  aria-pressed={textColor.toLowerCase() === color}
                  onClick={() => setTextColor(color)}
                />
              ))}
              <input
                type="color"
                value={textColor}
                aria-label="Свой цвет текста"
                className="ml-2 size-7 cursor-pointer rounded border border-border bg-transparent"
                onChange={(event) => setTextColor(event.currentTarget.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <label htmlFor="bgToggle">Background</label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                id="bgToggle"
                className={cn('toggle', backgroundOpacity > 0 && 'on')}
                aria-pressed={backgroundOpacity > 0}
                onClick={() => setBackgroundOpacity(backgroundOpacity > 0 ? 0 : 0.65)}
              />
              <span className="muted text-xs">
                {backgroundOpacity > 0 ? `Вкл · ${Math.round(backgroundOpacity * 100)}%` : 'Выкл'}
              </span>
            </div>
          </div>

          <div className="form-row">
            <label>Background color</label>
            <div className="swatches items-center">
              {BG_SWATCHES.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={cn('swatch', backgroundColor.toLowerCase() === color && 'selected')}
                  style={{ '--swatch': color } as CSSProperties}
                  aria-label={`Цвет фона ${color}`}
                  onClick={() => {
                    setBackgroundColor(color)
                    if (backgroundOpacity === 0) {
                      setBackgroundOpacity(0.65)
                    }
                  }}
                />
              ))}
            </div>
          </div>

          <div className="form-row">
            <label>Background opacity</label>
            <div className="flex items-center gap-4">
              <Slider
                min={0}
                max={1}
                step={0.05}
                value={[backgroundOpacity]}
                aria-label="Прозрачность фона субтитров"
                onValueChange={(values) => {
                  const next = values[0]
                  if (next !== undefined) setBackgroundOpacity(next)
                }}
              />
              <small className="muted w-12 shrink-0 text-right">
                {Math.round(backgroundOpacity * 100)}%
              </small>
            </div>
          </div>

          <div className="form-row">
            <label id="settingsPositionLabel" htmlFor="settingsPosition">Default position</label>
            <VioletSelect
              id="settingsPosition"
              labelId="settingsPositionLabel"
              ariaLabel="Положение субтитров"
              value={position}
              options={[
                { value: 'bottom', label: 'Снизу (Bottom)' },
                { value: 'top', label: 'Сверху (Top)' },
              ]}
              onChange={(next) => setPosition(next as SubtitlePosition)}
            />
          </div>
        </section>

        <section className="panel">
          <h2>Playback &amp; interaction</h2>
          <p className="muted" style={{ fontSize: 12, margin: '7px 0 15px' }}>
            Автопауза при изучении слов, дорожки и синхронизация.
          </p>

          <div className="form-row">
            <label>Autopause on word click</label>
            <Switch
              checked={autoPause}
              aria-label="Автопауза при открытии карточки слова"
              onCheckedChange={setAutoPause}
            />
          </div>
          <div className="form-row">
            <label>Show English track (EN)</label>
            <Switch
              checked={enVisible}
              aria-label="Показывать английскую дорожку"
              onCheckedChange={(checked) => setTrackVisible('en', checked)}
            />
          </div>
          <div className="form-row">
            <label>Show Russian track (RU)</label>
            <Switch
              checked={ruVisible}
              aria-label="Показывать русскую дорожку"
              onCheckedChange={(checked) => setTrackVisible('ru', checked)}
            />
          </div>
          <div className="form-row">
            <label htmlFor="settingsEnOffset">EN offset, sec</label>
            <Input
              id="settingsEnOffset"
              type="number"
              step={0.1}
              value={enOffset}
              aria-label="Смещение дорожки EN в секундах"
              className="control h-10"
              onChange={(event) => {
                const value = event.currentTarget.valueAsNumber
                if (Number.isFinite(value)) setTrackOffset('en', value)
              }}
            />
          </div>
          <div className="form-row">
            <label htmlFor="settingsRuOffset">RU offset, sec</label>
            <Input
              id="settingsRuOffset"
              type="number"
              step={0.1}
              value={ruOffset}
              aria-label="Смещение дорожки RU в секундах"
              className="control h-10"
              onChange={(event) => {
                const value = event.currentTarget.valueAsNumber
                if (Number.isFinite(value)) setTrackOffset('ru', value)
              }}
            />
          </div>
          <div className="form-row">
            <label>Ambient effects</label>
            <Switch
              checked={ambientEnabled}
              aria-label="Фоновые aurora-ленты и свечение"
              onCheckedChange={setAmbientEnabled}
            />
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link to="/player" className="btn btn-primary">
              Open player ↗
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                resetSettings()
                notify('Настройки субтитров сброшены')
              }}
            >
              Сбросить настройки субтитров
            </Button>
          </div>
        </section>
      </div>
    </>
  )
}
