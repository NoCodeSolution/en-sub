import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { isHexColor } from '../features/subtitles/color'
import type { SubtitleLanguage } from '../features/subtitles/types'

export type SubtitlePosition = 'top' | 'bottom'

export const SUBTITLE_FONT_FAMILIES = ['DM Sans', 'Arial', 'Georgia'] as const
export type SubtitleFontFamily = (typeof SUBTITLE_FONT_FAMILIES)[number]

function isFontFamily(value: unknown): value is SubtitleFontFamily {
  return typeof value === 'string' && (SUBTITLE_FONT_FAMILIES as readonly string[]).includes(value)
}

export interface TrackSettings {
  offsetSeconds: number
  visible: boolean
}

export interface SubtitleSettings {
  fontSizePx: number
  fontFamily: SubtitleFontFamily
  textColor: string
  backgroundColor: string
  backgroundOpacity: number
  position: SubtitlePosition
  autoPause: boolean
  en: TrackSettings
  ru: TrackSettings
}

interface SubtitleSettingsActions {
  setFontSizePx: (fontSizePx: number) => void
  setFontFamily: (fontFamily: SubtitleFontFamily) => void
  setTextColor: (textColor: string) => void
  setBackgroundColor: (backgroundColor: string) => void
  setBackgroundOpacity: (backgroundOpacity: number) => void
  setPosition: (position: SubtitlePosition) => void
  setAutoPause: (autoPause: boolean) => void
  setTrackOffset: (language: SubtitleLanguage, offsetSeconds: number) => void
  setTrackVisible: (language: SubtitleLanguage, visible: boolean) => void
  resetSettings: () => void
}

export type SubtitleSettingsState = SubtitleSettings & SubtitleSettingsActions

export const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  fontSizePx: 24,
  fontFamily: 'DM Sans',
  textColor: '#ffffff',
  backgroundColor: '#000000',
  backgroundOpacity: 0.65,
  position: 'bottom',
  autoPause: true,
  en: { offsetSeconds: 0, visible: true },
  ru: { offsetSeconds: 0, visible: true },
}

const STORAGE_KEY = 'ensub.subtitle-settings'

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) {
    return fallback
  }
  return Math.min(max, Math.max(min, value))
}

function roundOffset(value: number): number {
  return Math.round(clamp(value, -600, 600, 0) * 100) / 100
}

function sanitizeTrack(value: unknown, fallback: TrackSettings): TrackSettings {
  if (typeof value !== 'object' || value === null) {
    return fallback
  }
  const candidate = value as Partial<TrackSettings>
  return {
    offsetSeconds:
      typeof candidate.offsetSeconds === 'number'
        ? roundOffset(candidate.offsetSeconds)
        : fallback.offsetSeconds,
    visible:
      typeof candidate.visible === 'boolean' ? candidate.visible : fallback.visible,
  }
}

function sanitizeSettings(value: unknown): SubtitleSettings {
  const candidate =
    typeof value === 'object' && value !== null
      ? (value as Partial<SubtitleSettings>)
      : {}
  const defaults = DEFAULT_SUBTITLE_SETTINGS

  return {
    fontSizePx:
      typeof candidate.fontSizePx === 'number'
        ? Math.round(clamp(candidate.fontSizePx, 12, 64, defaults.fontSizePx))
        : defaults.fontSizePx,
    fontFamily: isFontFamily(candidate.fontFamily) ? candidate.fontFamily : defaults.fontFamily,
    textColor: isHexColor(candidate.textColor) ? candidate.textColor : defaults.textColor,
    backgroundColor: isHexColor(candidate.backgroundColor)
      ? candidate.backgroundColor
      : defaults.backgroundColor,
    backgroundOpacity:
      typeof candidate.backgroundOpacity === 'number'
        ? clamp(candidate.backgroundOpacity, 0, 1, defaults.backgroundOpacity)
        : defaults.backgroundOpacity,
    position:
      candidate.position === 'top' || candidate.position === 'bottom'
        ? candidate.position
        : defaults.position,
    autoPause:
      typeof candidate.autoPause === 'boolean'
        ? candidate.autoPause
        : defaults.autoPause,
    en: sanitizeTrack(candidate.en, defaults.en),
    ru: sanitizeTrack(candidate.ru, defaults.ru),
  }
}

export const useSubtitleSettingsStore = create<SubtitleSettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SUBTITLE_SETTINGS,
      setFontSizePx: (fontSizePx) =>
        set({ fontSizePx: Math.round(clamp(fontSizePx, 12, 64, 24)) }),
      setFontFamily: (fontFamily) => {
        if (isFontFamily(fontFamily)) {
          set({ fontFamily })
        }
      },
      setTextColor: (textColor) => {
        if (isHexColor(textColor)) {
          set({ textColor })
        }
      },
      setBackgroundColor: (backgroundColor) => {
        if (isHexColor(backgroundColor)) {
          set({ backgroundColor })
        }
      },
      setBackgroundOpacity: (backgroundOpacity) =>
        set({ backgroundOpacity: clamp(backgroundOpacity, 0, 1, 0.65) }),
      setPosition: (position) => set({ position }),
      setAutoPause: (autoPause) => set({ autoPause }),
      setTrackOffset: (language, offsetSeconds) =>
        set((state) => ({
          [language]: { ...state[language], offsetSeconds: roundOffset(offsetSeconds) },
        })),
      setTrackVisible: (language, visible) =>
        set((state) => ({
          [language]: { ...state[language], visible },
        })),
      resetSettings: () => set({ ...DEFAULT_SUBTITLE_SETTINGS }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      partialize: (state) => ({
        fontSizePx: state.fontSizePx,
        fontFamily: state.fontFamily,
        textColor: state.textColor,
        backgroundColor: state.backgroundColor,
        backgroundOpacity: state.backgroundOpacity,
        position: state.position,
        autoPause: state.autoPause,
        en: state.en,
        ru: state.ru,
      }),
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...sanitizeSettings(persistedState),
      }),
    },
  ),
)
