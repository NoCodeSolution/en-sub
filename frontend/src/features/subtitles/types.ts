export type SubtitleFormat = 'srt' | 'vtt'

export type SubtitleLanguage = 'en' | 'ru'

export interface SubtitleCue {
  startMs: number
  endMs: number
  text: string
}

export interface SubtitleTrack {
  language: SubtitleLanguage
  fileName: string
  format: SubtitleFormat
  cues: SubtitleCue[]
}

export type SubtitleTokenType = 'word' | 'separator'

export interface SubtitleToken {
  type: SubtitleTokenType
  text: string
}
