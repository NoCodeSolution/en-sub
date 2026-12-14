import { Minus, Plus, RotateCcw } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import type { SubtitleLanguage } from '../../features/subtitles/types'
import {
  useSubtitleSettingsStore,
  type SubtitlePosition,
} from '../../stores/subtitleSettingsStore'

const TEXT_PRESETS = ['#ffffff', '#facc15', '#a5f3fc', '#bbf7d0', '#fecaca']
const BACKGROUND_PRESETS = ['#000000', '#18181b', '#1e3a8a', '#3f3f46', '#450a0a']

interface ColorFieldProps {
  label: string
  value: string
  presets: readonly string[]
  onChange: (color: string) => void
}

function ColorField({ label, value, presets, onChange }: ColorFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="color-field__trigger w-fit gap-2 font-mono text-xs"
            aria-label={`${label}: ${value}`}
          >
            <span
              className="size-4 rounded-sm border border-border"
              style={{ backgroundColor: value }}
            />
            {value}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-56">
          <div className="grid grid-cols-5 gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                aria-label={`Выбрать цвет ${preset}`}
                className={cn(
                  'h-7 rounded-md border border-border transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  value.toLowerCase() === preset && 'ring-2 ring-ring',
                )}
                style={{ backgroundColor: preset }}
                onClick={() => onChange(preset)}
              />
            ))}
          </div>
          <Separator />
          <Label className="justify-between text-xs font-normal text-muted-foreground">
            Свой цвет
            <input
              type="color"
              value={value}
              aria-label={`${label} (произвольный)`}
              className="h-7 w-12 cursor-pointer rounded-md border border-input bg-transparent p-0.5"
              onChange={(event) => onChange(event.currentTarget.value)}
            />
          </Label>
        </PopoverContent>
      </Popover>
    </div>
  )
}

interface TrackSettingsRowProps {
  language: SubtitleLanguage
  title: string
}

function TrackSettingsRow({ language, title }: TrackSettingsRowProps) {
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
    <div className="settings-track flex flex-col gap-3 rounded-lg border border-border/70 bg-muted/20 p-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">{title}</span>
        <Label className="gap-2 text-xs font-normal text-muted-foreground">
          Показывать
          <Switch
            size="sm"
            checked={visible}
            aria-label={`Показывать дорожку ${title}`}
            onCheckedChange={(checked) => setTrackVisible(language, checked)}
          />
        </Label>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs text-muted-foreground">Смещение, сек</span>
        <div className="offset-control flex items-center gap-1.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="offset-control__step px-2"
                aria-label={`Уменьшить смещение ${title} на 0.5 с`}
                onClick={() => stepOffset(-0.5)}
              >
                <Minus data-icon="inline-start" />
                0.5
              </Button>
            </TooltipTrigger>
            <TooltipContent>На 0.5 с позже</TooltipContent>
          </Tooltip>
          <Input
            type="number"
            step={0.1}
            min={-600}
            max={600}
            value={offsetSeconds}
            aria-label={`Смещение дорожки ${title} в секундах`}
            className="offset-control__input h-7 w-20 text-center text-xs"
            onChange={(event) => {
              const value = event.currentTarget.valueAsNumber
              if (Number.isFinite(value)) {
                setTrackOffset(language, value)
              }
            }}
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="offset-control__step px-2"
                aria-label={`Увеличить смещение ${title} на 0.5 с`}
                onClick={() => stepOffset(0.5)}
              >
                <Plus data-icon="inline-start" />
                0.5
              </Button>
            </TooltipTrigger>
            <TooltipContent>На 0.5 с раньше</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="offset-control__reset text-muted-foreground"
                aria-label={`Сбросить смещение ${title}`}
                onClick={() => setTrackOffset(language, 0)}
              >
                <RotateCcw />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Сбросить смещение</TooltipContent>
          </Tooltip>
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

  return (
    <Card className="settings-panel">
      <CardHeader>
        <CardTitle>Настройки субтитров</CardTitle>
        <CardDescription>
          Внешний вид, положение и синхронизация дорожек сохраняются локально
        </CardDescription>
        <CardAction>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                onClick={resetSettings}
              >
                <RotateCcw data-icon="inline-start" />
                Сбросить
              </Button>
            </TooltipTrigger>
            <TooltipContent>Вернуть настройки по умолчанию</TooltipContent>
          </Tooltip>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="settings-field flex flex-col gap-2.5">
            <Label className="justify-between font-normal text-muted-foreground">
              Размер шрифта
              <output className="font-medium text-foreground">{fontSizePx} px</output>
            </Label>
            <Slider
              min={14}
              max={48}
              step={1}
              value={[fontSizePx]}
              aria-label="Размер шрифта субтитров"
              className="py-1.5"
              onValueChange={(values) => {
                const next = values[0]
                if (next !== undefined) {
                  setFontSizePx(next)
                }
              }}
            />
          </div>

          <div className="settings-field flex flex-col gap-2.5">
            <Label className="justify-between font-normal text-muted-foreground">
              Прозрачность фона
              <output className="font-medium text-foreground">
                {Math.round(backgroundOpacity * 100)}%
              </output>
            </Label>
            <Slider
              min={0}
              max={1}
              step={0.05}
              value={[backgroundOpacity]}
              aria-label="Прозрачность фона субтитров"
              className="py-1.5"
              onValueChange={(values) => {
                const next = values[0]
                if (next !== undefined) {
                  setBackgroundOpacity(next)
                }
              }}
            />
          </div>

          <div className="settings-field flex flex-col gap-2">
            <span className="text-sm text-muted-foreground">Положение субтитров</span>
            <Select
              value={position}
              onValueChange={(value) => setPosition(value as SubtitlePosition)}
            >
              <SelectTrigger
                className="w-full"
                aria-label="Положение субтитров"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bottom">Снизу</SelectItem>
                <SelectItem value="top">Сверху</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <ColorField
            label="Цвет текста"
            value={textColor}
            presets={TEXT_PRESETS}
            onChange={setTextColor}
          />
          <ColorField
            label="Цвет фона"
            value={backgroundColor}
            presets={BACKGROUND_PRESETS}
            onChange={setBackgroundColor}
          />

          <div className="flex flex-col justify-end pb-1">
            <Label className="justify-between rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5 text-sm font-normal">
              Автопауза при клике по слову
              <Switch
                checked={autoPause}
                aria-label="Автопауза при открытии карточки слова"
                onCheckedChange={setAutoPause}
              />
            </Label>
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TrackSettingsRow language="en" title="Английская (EN)" />
          <TrackSettingsRow language="ru" title="Русская (RU)" />
        </div>

        <p className="m-0 text-xs text-muted-foreground">
          Смещение добавляется к текущему времени видео: «+» показывает реплики раньше,
          «−» — позже.
        </p>
      </CardContent>
    </Card>
  )
}
