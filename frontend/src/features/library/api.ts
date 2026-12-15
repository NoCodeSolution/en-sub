import type {
  LibraryFilePage,
  LibrarySubtitleTrackMeta,
} from './types'

export class ApiError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    })
  } catch (error) {
    if (isAbortError(error)) {
      throw error
    }
    throw new ApiError(
      'Backend недоступен. Проверьте, что сервер запущен на localhost:8080.',
    )
  }

  if (!response.ok) {
    if (
      response.status === 502 ||
      response.status === 503 ||
      response.status === 504
    ) {
      throw new ApiError(
        'Backend недоступен. Проверьте, что сервер запущен на localhost:8080.',
        response.status,
      )
    }
    throw new ApiError(`Ошибка сервера (${response.status})`, response.status)
  }

  return (await response.json()) as T
}

export function fetchLibraryFiles(
  page = 0,
  size = 20,
  signal?: AbortSignal,
): Promise<LibraryFilePage> {
  const params = new URLSearchParams({ page: String(page), size: String(size) })
  return fetchJson<LibraryFilePage>(`/api/library/files?${params.toString()}`, signal)
}

export function fetchLibraryFileSubtitles(
  fileId: number,
  signal?: AbortSignal,
): Promise<LibrarySubtitleTrackMeta[]> {
  return fetchJson<LibrarySubtitleTrackMeta[]>(
    `/api/library/files/${fileId}/subtitles`,
    signal,
  )
}

export function getLibraryStreamUrl(fileId: number): string {
  return `/api/library/files/${fileId}/stream`
}

export async function fetchSubtitleTrackContent(
  trackId: number,
  signal?: AbortSignal,
): Promise<string> {
  let response: Response
  try {
    response = await fetch(`/api/subtitles/${trackId}/content`, { signal })
  } catch (error) {
    if (isAbortError(error)) {
      throw error
    }
    throw new ApiError('Backend недоступен при загрузке субтитров.')
  }

  if (!response.ok) {
    throw new ApiError(
      `Не удалось загрузить субтитры (${response.status})`,
      response.status,
    )
  }

  return response.text()
}
