export interface WordTranslationItem {
  text: string
  partOfSpeech?: string | null
}

export interface WordTranslationResponse {
  lemma: string
  transcription?: string | null
  audioUrl?: string | null
  translations: WordTranslationItem[]
  provider: string
}

export interface PhraseTranslationResponse {
  translation: string
  provider: string
}

export interface TranslateWordParams {
  word: string
  sourceLang?: string
  targetLang?: string
  context?: string
}

export interface TranslatePhraseParams {
  text: string
  sourceLang?: string
  targetLang?: string
  context?: string
}

export class TranslationApiError extends Error {
  readonly status: number | null
  readonly detail?: string

  constructor(message: string, status: number | null = null, detail?: string) {
    super(message)
    this.name = 'TranslationApiError'
    this.status = status
    this.detail = detail
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function extractProblemDetail(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null) {
    return undefined
  }
  const detail = (body as { detail?: unknown }).detail
  return typeof detail === 'string' && detail.trim() ? detail : undefined
}

function defaultStatusMessage(status: number): string {
  if (status === 400) {
    return 'Некорректный запрос перевода (400)'
  }
  if (status === 502) {
    return 'Сервис перевода недоступен (502)'
  }
  if (status === 504) {
    return 'Сервис перевода не ответил вовремя (504)'
  }
  return `Ошибка сервиса перевода (${status})`
}

async function postTranslationJson<T>(
  path: string,
  body: Record<string, string | undefined>,
  signal?: AbortSignal,
): Promise<T> {
  const cleanBody: Record<string, string> = {}
  for (const [key, value] of Object.entries(body)) {
    if (typeof value === 'string' && value.length > 0) {
      cleanBody[key] = value
    }
  }

  let response: Response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(cleanBody),
      signal,
    })
  } catch (error) {
    if (isAbortError(error)) {
      throw error
    }
    throw new TranslationApiError('Не удалось связаться с сервером перевода.', null)
  }

  if (!response.ok) {
    const raw = await response.text().catch(() => '')
    let problemDetail: string | undefined
    if (raw) {
      try {
        problemDetail = extractProblemDetail(JSON.parse(raw))
      } catch {
        problemDetail = undefined
      }
    }
    throw new TranslationApiError(
      problemDetail ?? defaultStatusMessage(response.status),
      response.status,
      problemDetail,
    )
  }

  return (await response.json()) as T
}

export async function translateWord(
  params: TranslateWordParams,
  signal?: AbortSignal,
): Promise<WordTranslationResponse> {
  const data = await postTranslationJson<WordTranslationResponse>(
    '/api/translations/word',
    {
      word: params.word.trim().slice(0, 500),
      sourceLang: params.sourceLang ?? 'en',
      targetLang: params.targetLang ?? 'ru',
      context: params.context?.slice(0, 500),
    },
    signal,
  )
  return {
    lemma: typeof data?.lemma === 'string' ? data.lemma : params.word,
    transcription: data?.transcription ?? null,
    audioUrl: data?.audioUrl ?? null,
    translations: Array.isArray(data?.translations) ? data.translations : [],
    provider: typeof data?.provider === 'string' ? data.provider : '',
  }
}

export async function translatePhrase(
  params: TranslatePhraseParams,
  signal?: AbortSignal,
): Promise<PhraseTranslationResponse> {
  const data = await postTranslationJson<PhraseTranslationResponse>(
    '/api/translations/phrase',
    {
      text: params.text.trim().slice(0, 500),
      sourceLang: params.sourceLang ?? 'en',
      targetLang: params.targetLang ?? 'ru',
      context: params.context?.slice(0, 500),
    },
    signal,
  )
  return {
    translation: typeof data?.translation === 'string' ? data.translation : '',
    provider: typeof data?.provider === 'string' ? data.provider : '',
  }
}

export function formatTranslationError(error: unknown): string {
  if (error instanceof TranslationApiError) {
    if (error.status !== null) {
      return defaultStatusMessage(error.status)
    }
    return error.message || 'Не удалось связаться с сервером перевода.'
  }
  return 'Не удалось загрузить перевод.'
}

export const WORD_TRANSLATION_STALE_MS = 10 * 60_000
export const TRANSLATION_GC_MS = 30 * 60_000
