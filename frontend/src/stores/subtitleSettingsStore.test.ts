import { beforeEach, describe, expect, it, vi } from 'vitest'

const STORAGE_KEY = 'ensub.subtitle-settings'

function createMemoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
    removeItem: (key: string) => {
      map.delete(key)
    },
    clear: () => {
      map.clear()
    },
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    get length() {
      return map.size
    },
  }
}

const memoryStorage = createMemoryStorage()
vi.stubGlobal('localStorage', memoryStorage)
vi.stubGlobal('window', { localStorage: memoryStorage })

const { DEFAULT_SUBTITLE_SETTINGS, useSubtitleSettingsStore } = await import(
  './subtitleSettingsStore'
)

describe('useSubtitleSettingsStore', () => {
  beforeEach(() => {
    memoryStorage.clear()
    useSubtitleSettingsStore.getState().resetSettings()
  })

  it('starts with expected defaults', () => {
    const state = useSubtitleSettingsStore.getState()
    expect(state.fontSizePx).toBe(24)
    expect(state.fontFamily).toBe('DM Sans')
    expect(state.textColor).toBe('#ffffff')
    expect(state.backgroundColor).toBe('#000000')
    expect(state.backgroundOpacity).toBe(0.65)
    expect(state.position).toBe('bottom')
    expect(state.autoPause).toBe(true)
    expect(state.en).toEqual({ offsetSeconds: 0, visible: true })
    expect(state.ru).toEqual({ offsetSeconds: 0, visible: true })
  })

  it('updates and clamps appearance settings', () => {
    const state = useSubtitleSettingsStore.getState()
    state.setFontSizePx(100)
    expect(useSubtitleSettingsStore.getState().fontSizePx).toBe(64)
    state.setFontSizePx(4)
    expect(useSubtitleSettingsStore.getState().fontSizePx).toBe(12)

    state.setBackgroundOpacity(2)
    expect(useSubtitleSettingsStore.getState().backgroundOpacity).toBe(1)
    state.setBackgroundOpacity(-0.5)
    expect(useSubtitleSettingsStore.getState().backgroundOpacity).toBe(0)

    state.setTextColor('not-a-color')
    expect(useSubtitleSettingsStore.getState().textColor).toBe('#ffffff')
    state.setTextColor('#ffcc00')
    state.setBackgroundColor('#112244')
    state.setPosition('top')
    state.setAutoPause(false)

    const updated = useSubtitleSettingsStore.getState()
    expect(updated.textColor).toBe('#ffcc00')
    expect(updated.backgroundColor).toBe('#112244')
    expect(updated.position).toBe('top')
    expect(updated.autoPause).toBe(false)
  })

  it('updates and validates font family with persistence', () => {
    useSubtitleSettingsStore.getState().setFontFamily('Georgia')
    expect(useSubtitleSettingsStore.getState().fontFamily).toBe('Georgia')

    const raw = memoryStorage.getItem(STORAGE_KEY) ?? ''
    expect(raw).toContain('"fontFamily":"Georgia"')

    useSubtitleSettingsStore.getState().setFontFamily('InvalidFont' as never)
    expect(useSubtitleSettingsStore.getState().fontFamily).toBe('Georgia')
  })

  it('rounds track offsets and toggles visibility independently', () => {
    const state = useSubtitleSettingsStore.getState()
    state.setTrackOffset('en', 0.1 + 0.2)
    state.setTrackOffset('ru', -1.25)
    state.setTrackVisible('ru', false)

    const updated = useSubtitleSettingsStore.getState()
    expect(updated.en.offsetSeconds).toBe(0.3)
    expect(updated.en.visible).toBe(true)
    expect(updated.ru.offsetSeconds).toBe(-1.25)
    expect(updated.ru.visible).toBe(false)
  })

  it('persists only settings (without actions) to localStorage', () => {
    useSubtitleSettingsStore.getState().setFontSizePx(30)
    useSubtitleSettingsStore.getState().setTrackOffset('en', 1.5)

    const raw = memoryStorage.getItem(STORAGE_KEY)
    expect(raw).not.toBeNull()
    const parsed = JSON.parse(raw ?? '{}') as {
      state: Record<string, unknown>
      version: number
    }
    expect(parsed.version).toBe(1)
    expect(parsed.state.fontSizePx).toBe(30)
    expect(parsed.state.en).toEqual({ offsetSeconds: 1.5, visible: true })
    expect(parsed.state.setFontSizePx).toBeUndefined()
  })

  it('sanitizes invalid persisted values on rehydrate', async () => {
    memoryStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: 1,
        state: {
          fontSizePx: 999,
          textColor: 'red',
          backgroundOpacity: -3,
          position: 'middle',
          autoPause: 'yes',
          en: { offsetSeconds: 'fast', visible: 'yes' },
          ru: { offsetSeconds: 0.1 + 0.2, visible: false },
        },
      }),
    )

    await useSubtitleSettingsStore.persist.rehydrate()
    const state = useSubtitleSettingsStore.getState()
    expect(state.fontSizePx).toBe(64)
    expect(state.textColor).toBe(DEFAULT_SUBTITLE_SETTINGS.textColor)
    expect(state.backgroundOpacity).toBe(0)
    expect(state.position).toBe('bottom')
    expect(state.autoPause).toBe(true)
    expect(state.en).toEqual({ offsetSeconds: 0, visible: true })
    expect(state.ru).toEqual({ offsetSeconds: 0.3, visible: false })
  })
})
