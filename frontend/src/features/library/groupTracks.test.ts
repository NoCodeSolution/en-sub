import { describe, expect, it } from 'vitest'
import {
  formatFileSize,
  groupTracksByLanguage,
  pickDefaultTrackByLanguage,
} from './groupTracks'
import type { LibrarySubtitleTrackMeta } from './types'

const TRACKS: readonly LibrarySubtitleTrackMeta[] = [
  { id: 1, languageCode: 'en', label: 'English SDH', format: 'VTT' },
  { id: 2, languageCode: 'ru', label: 'Русские', format: 'VTT' },
  { id: 3, languageCode: 'en', label: 'English', format: 'VTT', isDefault: true },
  { id: 4, languageCode: 'de', label: 'Deutsch', format: 'VTT' },
]

describe('groupTracksByLanguage', () => {
  it('groups tracks by languageCode', () => {
    const grouped = groupTracksByLanguage(TRACKS)
    expect(grouped.get('en')?.map((track) => track.id)).toEqual([1, 3])
    expect(grouped.get('ru')?.map((track) => track.id)).toEqual([2])
    expect(grouped.get('fr')).toBeUndefined()
  })
})

describe('pickDefaultTrackByLanguage', () => {
  it('prefers the default track and falls back to the first one', () => {
    expect(pickDefaultTrackByLanguage(TRACKS, 'en')?.id).toBe(3)
    expect(pickDefaultTrackByLanguage(TRACKS, 'ru')?.id).toBe(2)
  })

  it('returns null when the language is absent', () => {
    expect(pickDefaultTrackByLanguage(TRACKS, 'en')).not.toBeNull()
    expect(
      pickDefaultTrackByLanguage(TRACKS.filter((track) => track.languageCode !== 'ru'), 'ru'),
    ).toBeNull()
  })
})

describe('formatFileSize', () => {
  it('formats bytes into human-readable units', () => {
    expect(formatFileSize(512)).toBe('512 Б')
    expect(formatFileSize(2048)).toBe('2.0 КБ')
    expect(formatFileSize(15 * 1024 * 1024)).toBe('15 МБ')
    expect(formatFileSize(Number.NaN)).toBe('')
  })
})
