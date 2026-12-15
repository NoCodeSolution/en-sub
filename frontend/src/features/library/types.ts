export type MatchStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED'

export interface LibraryFile {
  id: number
  localPath: string
  size: number
  modifiedAt: string | null
  matchStatus: MatchStatus
  mediaItemId?: number | null
  episodeId?: number | null
}

export interface LibraryFilePage {
  content: LibraryFile[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface LibrarySubtitleTrackMeta {
  id: number
  languageCode: string
  label: string | null
  format: string
  originalFilename?: string | null
  isDefault?: boolean
}
