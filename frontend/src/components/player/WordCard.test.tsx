// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { WordCard } from './WordCard'

interface SpeechMock {
  speak: ReturnType<typeof vi.fn>
  cancel: ReturnType<typeof vi.fn>
  getVoices: ReturnType<typeof vi.fn>
}

class MockUtterance {
  text: string
  lang = ''
  rate = 1
  voice: SpeechSynthesisVoice | null = null

  constructor(text: string) {
    this.text = text
  }
}

interface MockAudioInstance {
  src: string
  play: ReturnType<typeof vi.fn>
  pause: ReturnType<typeof vi.fn>
  onerror: (() => void) | null
}

let audioInstances: MockAudioInstance[]
let audioPlayImpl: () => Promise<void>
let speechMock: SpeechMock
const queryClients: QueryClient[] = []

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  })
}

function stubSpeech(voices: Array<Partial<SpeechSynthesisVoice>> = []) {
  speechMock = {
    speak: vi.fn(),
    cancel: vi.fn(),
    getVoices: vi.fn(() => voices as SpeechSynthesisVoice[]),
  }
  vi.stubGlobal('speechSynthesis', speechMock)
  vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance)
}

function renderCard(ui: ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  queryClients.push(client)
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

type FetchMockFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

function requestUrl(input: RequestInfo | URL | undefined): string {
  if (typeof input === 'string') {
    return input
  }
  if (input instanceof URL) {
    return input.href
  }
  return input?.url ?? ''
}

function requestBody(init: RequestInit | undefined): Record<string, unknown> {
  return JSON.parse(String(init?.body)) as Record<string, unknown>
}

const WORD_PAYLOAD = {
  lemma: 'go',
  transcription: '/ɡoʊ/',
  audioUrl: null,
  translations: [
    { text: 'идти', partOfSpeech: 'verb' },
    { text: 'уходить', partOfSpeech: null },
  ],
  provider: 'test-provider',
}

describe('WordCard', () => {
  beforeEach(() => {
    audioInstances = []
    audioPlayImpl = () => Promise.resolve()
    stubSpeech()
    vi.stubGlobal(
      'Audio',
      class {
        src: string
        onerror: (() => void) | null = null
        play: ReturnType<typeof vi.fn>
        pause: ReturnType<typeof vi.fn>

        constructor(src = '') {
          this.src = src
          this.play = vi.fn(() => audioPlayImpl())
          this.pause = vi.fn()
          audioInstances.push(this as unknown as MockAudioInstance)
        }
      },
    )
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
  })

  afterEach(() => {
    cleanup()
    for (const client of queryClients.splice(0)) {
      client.clear()
    }
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('renders loading state then lemma arrow, transcription, translations with POS and sends POST contract', async () => {
    let resolveFetch: ((value: Response) => void) | undefined
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveFetch = resolve
    })
    const fetchMock = vi.fn<FetchMockFn>(() => pendingResponse)
    vi.stubGlobal('fetch', fetchMock)

    renderCard(<WordCard word="went" context="He went home." onClose={vi.fn()} />)

    const status = screen.getByRole('status')
    expect(status.textContent).toContain('Загрузка перевода')
    expect(screen.getByRole('dialog').getAttribute('aria-busy')).toBe('true')

    await act(async () => {
      resolveFetch?.(jsonResponse(WORD_PAYLOAD))
      await pendingResponse
    })
    await screen.findByText('went → go')

    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('dialog').getAttribute('aria-busy')).toBeNull()
    expect(screen.getByText('went → go')).toBeTruthy()
    expect(screen.getByText('/ɡoʊ/')).toBeTruthy()
    expect(screen.getByText('идти')).toBeTruthy()
    expect(screen.getByText('уходить')).toBeTruthy()
    expect(screen.getByText('verb')).toBeTruthy()

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const firstCall = fetchMock.mock.calls[0]
    expect(requestUrl(firstCall?.[0])).toBe('/api/translations/word')
    expect(firstCall?.[1]?.method).toBe('POST')
    expect(requestBody(firstCall?.[1])).toEqual({
      word: 'went',
      sourceLang: 'en',
      targetLang: 'ru',
      context: 'He went home.',
    })
  })

  it('hides lemma arrow when lemma matches word case-insensitively and handles null transcription/audio', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          lemma: 'go',
          transcription: null,
          audioUrl: null,
          translations: [{ text: 'идти', partOfSpeech: null }],
          provider: 'p',
        }),
      ),
    )

    renderCard(<WordCard word="Go" onClose={vi.fn()} />)

    expect(await screen.findByText('идти')).toBeTruthy()
    expect(screen.queryByText(/→/)).toBeNull()
    expect(screen.queryByText('/ɡoʊ/')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('shows compact ProblemDetail status error and retries on «Повторить» without closing card', async () => {
    const fetchMock = vi
      .fn<FetchMockFn>()
      .mockResolvedValueOnce(
        jsonResponse({ status: 502, detail: 'Provider unavailable', error: 'UPSTREAM_ERROR' }, 502),
      )
      .mockResolvedValueOnce(jsonResponse(WORD_PAYLOAD))
    vi.stubGlobal('fetch', fetchMock)
    const onClose = vi.fn()

    renderCard(<WordCard word="went" context="He went home" onClose={onClose} />)

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('502')
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    expect(await screen.findByText('идти')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('handles 504 timeout and network failure as error card states', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(
        jsonResponse({ status: 504, detail: 'Upstream timeout' }, 504),
      )
    vi.stubGlobal('fetch', fetchMock)

    renderCard(<WordCard word="go" onClose={vi.fn()} />)

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('сервером перевода')
    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('504'),
    )
  })

  it('falls back to SpeechSynthesis with lang en-US and rate 0.95 when audioUrl is null (no Audio element, missing voices)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(WORD_PAYLOAD)),
    )

    renderCard(<WordCard word="went" onClose={vi.fn()} />)

    await screen.findByText('идти')
    fireEvent.click(screen.getByRole('button', { name: 'Озвучить' }))

    expect(audioInstances).toHaveLength(0)
    expect(speechMock.speak).toHaveBeenCalledTimes(1)
    const utterance = speechMock.speak.mock.calls[0]?.[0] as MockUtterance
    expect(utterance.text).toBe('went')
    expect(utterance.lang).toBe('en-US')
    expect(utterance.rate).toBe(0.95)
    expect(utterance.voice).toBeNull()
  })

  it('selects en-GB voice and sets lang en-GB when only en-GB voice is available', async () => {
    const britishVoice = { lang: 'en-GB', name: 'British English' } as SpeechSynthesisVoice
    stubSpeech([britishVoice])
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ ...WORD_PAYLOAD, audioUrl: null })),
    )

    renderCard(<WordCard word="went" onClose={vi.fn()} />)

    await screen.findByText('идти')
    fireEvent.click(screen.getByRole('button', { name: 'Озвучить' }))

    const utterance = speechMock.speak.mock.calls[0]?.[0] as MockUtterance
    expect(utterance.voice).toBe(britishVoice)
    expect(utterance.lang).toBe('en-GB')
    expect(utterance.rate).toBe(0.95)
  })

  it('plays audioUrl via Audio element first and falls back to SpeechSynthesis if play rejects', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({ ...WORD_PAYLOAD, audioUrl: 'https://cdn.example.com/go.mp3' }),
      ),
    )

    const { unmount } = renderCard(<WordCard word="went" onClose={vi.fn()} />)
    await screen.findByText('идти')
    fireEvent.click(screen.getByRole('button', { name: 'Озвучить' }))

    expect(audioInstances).toHaveLength(1)
    expect(audioInstances[0]?.src).toBe('https://cdn.example.com/go.mp3')
    expect(audioInstances[0]?.play).toHaveBeenCalledTimes(1)
    expect(speechMock.speak).not.toHaveBeenCalled()

    unmount()
    expect(audioInstances[0]?.pause).toHaveBeenCalled()

    audioPlayImpl = () => Promise.reject(new Error('autoplay blocked'))
    renderCard(<WordCard word="went" onClose={vi.fn()} />)
    await screen.findByText('идти')
    fireEvent.click(screen.getByRole('button', { name: 'Озвучить' }))

    await waitFor(() => expect(speechMock.speak).toHaveBeenCalledTimes(1))
  })

  it('renders disabled «В словарь» button with «Этап 3» tooltip trigger', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(WORD_PAYLOAD)),
    )
    renderCard(<WordCard word="went" onClose={vi.fn()} />)

    const saveButton = screen.getByRole('button', {
      name: 'В словарь',
    }) as HTMLButtonElement
    expect(saveButton.disabled).toBe(true)
    const wrapper = saveButton.closest('.translation-card__save-wrap')
    expect(wrapper?.getAttribute('title')).toBe('Этап 3')
    expect(screen.queryByRole('tooltip', { hidden: true })).toBeNull()
  })

  it('does not close on inside click, closes on outside pointerdown and on Escape', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(WORD_PAYLOAD)),
    )
    const onOutsideClose = vi.fn()
    const { unmount } = renderCard(
      <WordCard word="went" onClose={onOutsideClose} />,
    )

    fireEvent.pointerDown(screen.getByRole('dialog'))
    expect(onOutsideClose).not.toHaveBeenCalled()

    fireEvent.pointerDown(document.body)
    expect(onOutsideClose).toHaveBeenCalledTimes(1)
    unmount()

    const anchor = document.createElement('button')
    document.body.appendChild(anchor)
    const onEscapeClose = vi.fn()
    renderCard(<WordCard word="went" anchorEl={anchor} onClose={onEscapeClose} />)

    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onEscapeClose).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(anchor)
    anchor.remove()
  })

  it('restores focus to connected anchorEl on × click and outside pointerdown, without mousedown listener', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(WORD_PAYLOAD)),
    )
    const anchor = document.createElement('button')
    anchor.textContent = 'anchor word'
    document.body.appendChild(anchor)
    const onClose = vi.fn()

    const first = renderCard(<WordCard word="went" anchorEl={anchor} onClose={onClose} />)
    fireEvent.mouseDown(document.body)
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.pointerDown(document.body)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(anchor)
    first.unmount()

    onClose.mockClear()
    const second = renderCard(<WordCard word="went" anchorEl={anchor} onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'Закрыть карточку' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(document.activeElement).toBe(anchor)
    second.unmount()

    anchor.remove()
  })

  it('does not force focus to anchorEl when card unmounts without close (cue change)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(WORD_PAYLOAD)),
    )
    const anchor = document.createElement('button')
    const other = document.createElement('button')
    document.body.append(anchor, other)

    const { unmount } = renderCard(
      <WordCard word="went" anchorEl={anchor} onClose={vi.fn()} />,
    )
    other.focus()
    expect(document.activeElement).toBe(other)

    unmount()
    expect(document.activeElement).toBe(other)
    anchor.remove()
    other.remove()
  })

  it('does not crash on close when anchorEl is disconnected from DOM', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(WORD_PAYLOAD)),
    )
    const anchor = document.createElement('button')
    const onClose = vi.fn()
    renderCard(<WordCard word="went" anchorEl={anchor} onClose={onClose} />)

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть карточку' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('moves portal into fullscreenElement and back on fullscreenchange without refetching', async () => {
    let currentFullscreen: HTMLElement | null = null
    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => currentFullscreen,
    })
    const fsEl = document.createElement('div')
    document.body.appendChild(fsEl)
    const fetchMock = vi.fn<FetchMockFn>(async () => jsonResponse(WORD_PAYLOAD))
    vi.stubGlobal('fetch', fetchMock)

    try {
      renderCard(<WordCard word="went" onClose={vi.fn()} />)
      expect(await screen.findByText('идти')).toBeTruthy()
      expect(screen.getByRole('dialog').parentElement).toBe(document.body)

      currentFullscreen = fsEl
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'))
      })
      expect(screen.getByRole('dialog').parentElement).toBe(fsEl)
      expect(fsEl.querySelector('.translation-card')?.textContent).toContain('идти')
      expect(fetchMock).toHaveBeenCalledTimes(1)

      currentFullscreen = null
      act(() => {
        document.dispatchEvent(new Event('fullscreenchange'))
      })
      expect(screen.getByRole('dialog').parentElement).toBe(document.body)
      expect(fetchMock).toHaveBeenCalledTimes(1)
    } finally {
      Reflect.deleteProperty(document, 'fullscreenElement')
      fsEl.remove()
    }
  })

  it('stops Space/K/arrows/R and Escape in capture phase before native bubble listeners on document/window', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(WORD_PAYLOAD)),
    )
    const onClose = vi.fn()
    renderCard(<WordCard word="went" onClose={onClose} />)

    const card = screen.getByRole('dialog')
    const inner = card.querySelector('.translation-card__title-group') as HTMLElement
    const windowBubbleSpy = vi.fn()
    const documentBubbleSpy = vi.fn()
    window.addEventListener('keydown', windowBubbleSpy)
    document.addEventListener('keydown', documentBubbleSpy)

    try {
      for (const key of [' ', 'k', 'K', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'r']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        act(() => {
          inner.dispatchEvent(event)
        })
        expect(event.defaultPrevented).toBe(false)
      }

      expect(windowBubbleSpy).not.toHaveBeenCalled()
      expect(documentBubbleSpy).not.toHaveBeenCalled()
      expect(onClose).not.toHaveBeenCalled()

      const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      act(() => {
        inner.dispatchEvent(escapeEvent)
      })
      expect(onClose).toHaveBeenCalledTimes(1)
      expect(escapeEvent.defaultPrevented).toBe(true)
      expect(windowBubbleSpy).not.toHaveBeenCalled()
      expect(documentBubbleSpy).not.toHaveBeenCalled()
    } finally {
      window.removeEventListener('keydown', windowBubbleSpy)
      document.removeEventListener('keydown', documentBubbleSpy)
    }
  })
})
