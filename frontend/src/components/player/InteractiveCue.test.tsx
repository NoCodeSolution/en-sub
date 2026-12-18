// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSubtitleSettingsStore } from '../../stores/subtitleSettingsStore'
import { InteractiveCue } from './InteractiveCue'

const { playerMock } = vi.hoisted(() => ({
  playerMock: {
    pause: vi.fn(),
    play: vi.fn(),
  },
}))

vi.mock('@vidstack/react', () => ({
  useMediaPlayer: () => playerMock,
}))

const queryClients: QueryClient[] = []

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

type FetchMockFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

function requestUrl(input: RequestInfo | URL): string {
  return typeof input === 'string'
    ? input
    : input instanceof URL
      ? input.href
      : input.url
}

function requestBody(init?: RequestInit): Record<string, unknown> {
  return JSON.parse(String(init?.body)) as Record<string, unknown>
}

function renderCue(text: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  queryClients.push(client)
  return render(
    <QueryClientProvider client={client}>
      <InteractiveCue text={text} />
    </QueryClientProvider>,
  )
}

function wordButton(name: string): HTMLButtonElement {
  return screen.getByRole('button', { name }) as HTMLButtonElement
}

describe('InteractiveCue — interactive tokens and phrase selection', () => {
  beforeEach(() => {
    playerMock.pause.mockReset().mockResolvedValue(undefined)
    playerMock.play.mockReset().mockResolvedValue(undefined)
    useSubtitleSettingsStore.getState().resetSettings()
    useSubtitleSettingsStore.setState({ autoPause: true })
    window.localStorage.clear()

    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    vi.stubGlobal(
      'speechSynthesis',
      { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] },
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

  it('renders words as buttons and separators as non-clickable spans preserving exact cue text', () => {
    const { container } = renderCue("Don't stop, y'all — 2024")

    expect(container.querySelector('.subtitle-cue--en')?.textContent).toBe(
      "Don't stop, y'all — 2024",
    )
    expect(wordButton("Don't").tagName).toBe('BUTTON')
    expect(wordButton("y'all").tagName).toBe('BUTTON')
    expect(wordButton('2024').tagName).toBe('BUTTON')

    const wordButtons = container.querySelectorAll('button.subtitle-word')
    expect(wordButtons).toHaveLength(4)
    const seps = container.querySelectorAll('.subtitle-separator')
    expect(seps.length).toBeGreaterThan(0)
    for (const sep of seps) {
      expect(sep.tagName).toBe('SPAN')
    }
  })

  it('opens WordCard on click, pauses video with autoPause on and never resumes on close/Escape', async () => {
    const fetchMock = vi.fn<FetchMockFn>(async () =>
      jsonResponse({
        lemma: 'go',
        transcription: null,
        audioUrl: null,
        translations: [{ text: 'идти', partOfSpeech: 'verb' }],
        provider: 'mock',
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    renderCue('He went home')

    const wentButton = wordButton('went')
    fireEvent.click(wentButton)

    expect(playerMock.pause).toHaveBeenCalledTimes(1)
    const dialog = screen.getByRole('dialog')
    expect(dialog.getAttribute('aria-label')).toBe('Карточка слова: went')

    await screen.findByText('идти')
    const wordCall = fetchMock.mock.calls.find(
      (call) => requestUrl(call[0]) === '/api/translations/word',
    )
    expect(wordCall).toBeTruthy()
    expect(requestBody(wordCall?.[1])).toMatchObject({
      word: 'went',
      sourceLang: 'en',
      targetLang: 'ru',
      context: 'He went home',
    })

    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(playerMock.play).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(wentButton)
  })

  it('does not pause video when autoPause is disabled in store', () => {
    useSubtitleSettingsStore.setState({ autoPause: false })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          lemma: 'went',
          translations: [{ text: 'шёл' }],
          provider: 'mock',
        }),
      ),
    )

    renderCue('went')
    fireEvent.click(wordButton('went'))

    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(playerMock.pause).not.toHaveBeenCalled()
  })

  it('selects phrase via shift+click, highlights range, translates phrase with full cue context and clears on outside click', async () => {
    const fetchMock = vi.fn<FetchMockFn>(async (input) => {
      const url = requestUrl(input)
      if (url === '/api/translations/word') {
        return jsonResponse({
          lemma: 'do',
          translations: [{ text: 'делать' }],
          provider: 'mock',
        })
      }
      if (url === '/api/translations/phrase') {
        return jsonResponse({
          translation: 'не переставать верить',
          provider: 'mock-phrase',
        })
      }
      return jsonResponse({ detail: 'unexpected' }, 400)
    })
    vi.stubGlobal('fetch', fetchMock)

    const { container } = renderCue('I think we don\'t stop believing today')

    fireEvent.click(wordButton("don't"))
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe(
      "Карточка слова: don't",
    )

    fireEvent.click(wordButton('believing'), { shiftKey: true })

    const selectedWords = Array.from(
      container.querySelectorAll('.subtitle-word.is-selected'),
    ).map((el) => el.textContent)
    expect(selectedWords).toEqual(["don't", 'stop', 'believing'])
    expect(wordButton("don't").getAttribute('aria-pressed')).toBe('true')
    expect(wordButton('believing').getAttribute('aria-pressed')).toBe('true')

    const phraseDialog = screen.getByRole('dialog', { name: /Карточка фразы/ })
    expect(phraseDialog.textContent).toContain("don't stop believing")
    expect(await screen.findByText('не переставать верить')).toBeTruthy()

    const phraseCall = fetchMock.mock.calls.find(
      (call) => requestUrl(call[0] as RequestInfo | URL) === '/api/translations/phrase',
    )
    expect(phraseCall).toBeTruthy()
    expect(requestBody(phraseCall?.[1] as RequestInit)).toEqual({
      text: "don't stop believing",
      sourceLang: 'en',
      targetLang: 'ru',
      context: "I think we don't stop believing today",
    })

    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(container.querySelectorAll('.subtitle-word.is-selected')).toHaveLength(0)
  })

  it('supports backward shift+click range and replaces word card when clicking another word', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input)
      if (url === '/api/translations/word') {
        return jsonResponse({
          lemma: '',
          translations: [{ text: 'слово' }],
          provider: 'mock',
        })
      }
      return jsonResponse({ translation: 'перевод фразы', provider: 'mock' })
    })
    vi.stubGlobal('fetch', fetchMock)

    renderCue('went back home')

    fireEvent.click(wordButton('home'))
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe(
      'Карточка слова: home',
    )

    fireEvent.click(wordButton('went'))
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe(
      'Карточка слова: went',
    )
    await screen.findAllByText('слово')

    fireEvent.click(wordButton('home'), { shiftKey: true })
    const phraseDialog = screen.getByRole('dialog', { name: /Карточка фразы/ })
    expect(phraseDialog.textContent).toContain('went back home')

    fireEvent.click(wordButton('back'))
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe(
      'Карточка слова: back',
    )
  })

  it('deduplicates identical word requests through queryClient cache', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      jsonResponse({
        lemma: '',
        translations: [{ text: 'перевод' }],
        provider: 'mock',
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    renderCue('go went')

    fireEvent.click(wordButton('go'))
    await screen.findByText('перевод')

    fireEvent.click(wordButton('went'))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))

    fireEvent.click(wordButton('go'))
    await screen.findByText('перевод')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shows phrase card error and retries phrase request', async () => {
    let phraseAttempts = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = requestUrl(input)
        if (url === '/api/translations/word') {
          return jsonResponse({ lemma: 'a', translations: [{ text: 'а' }], provider: 'mock' })
        }
        phraseAttempts += 1
        if (phraseAttempts === 1) {
          return jsonResponse({ status: 504, detail: 'Timeout' }, 504)
        }
        return jsonResponse({ translation: 'успешный перевод', provider: 'mock' })
      }),
    )

    renderCue('alpha beta gamma')
    fireEvent.click(wordButton('alpha'))
    fireEvent.click(wordButton('beta'), { shiftKey: true })

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('504')

    fireEvent.click(screen.getByRole('button', { name: 'Повторить' }))
    expect(await screen.findByText('успешный перевод')).toBeTruthy()
    expect(phraseAttempts).toBe(2)
  })
})
