// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { TooltipProvider } from '@/components/ui/tooltip'
import { PlayerPage } from './PlayerPage'

const EN_VTT = 'WEBVTT\n\n1\n00:00:00.000 --> 00:00:04.000\nHello, world!\n'
const RU_VTT = 'WEBVTT\n\n1\n00:00:00.000 --> 00:00:05.000\nПривет, мир!\n'

const originalCurrentTimeDesc = Object.getOwnPropertyDescriptor(
  HTMLMediaElement.prototype,
  'currentTime',
)
let currentTimeWrites: number[] = []

function jsonResponse(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

function stubBrowserApis() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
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

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })

  Object.defineProperty(window, 'requestAnimationFrame', {
    writable: true,
    value: (callback: FrameRequestCallback) => setTimeout(() => callback(Date.now()), 16),
  })
  Object.defineProperty(window, 'cancelAnimationFrame', {
    writable: true,
    value: (id: number) => clearTimeout(id),
  })

  Object.defineProperty(HTMLMediaElement.prototype, 'canPlayType', {
    configurable: true,
    value: vi.fn().mockReturnValue('maybe'),
  })
  Object.defineProperty(HTMLMediaElement.prototype, 'play', {
    configurable: true,
    value: vi.fn().mockResolvedValue(undefined),
  })
  Object.defineProperty(HTMLMediaElement.prototype, 'pause', {
    configurable: true,
    value: vi.fn(),
  })
  Object.defineProperty(HTMLMediaElement.prototype, 'load', {
    configurable: true,
    value: vi.fn(),
  })

  currentTimeWrites = []
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', {
    configurable: true,
    get(this: HTMLMediaElement) {
      return originalCurrentTimeDesc?.get ? originalCurrentTimeDesc.get.call(this) : 0
    },
    set(this: HTMLMediaElement, value: number) {
      currentTimeWrites.push(value)
      originalCurrentTimeDesc?.set?.call(this, value)
    },
  })
}

function stubLibraryFetch(extraFile = false) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url

    if (url === '/api/translations/word') {
      return jsonResponse({
        lemma: 'hello',
        transcription: null,
        audioUrl: null,
        translations: [{ text: 'привет', partOfSpeech: 'intj' }],
        provider: 'mock',
      })
    }
    if (url === '/api/translations/phrase') {
      return jsonResponse({ translation: 'привет мир', provider: 'mock' })
    }

    if (url.startsWith('/api/library/files?')) {
      const content = [
        {
          id: 7,
          localPath: 'movies/Sample.Movie.2023.mp4',
          size: 1_413_634,
          modifiedAt: '2026-12-14T10:00:00Z',
          matchStatus: 'CONFIRMED',
        },
      ]
      if (extraFile) {
        content.push({
          id: 9,
          localPath: 'movies/Second.Movie.2024.mp4',
          size: 2_000_000,
          modifiedAt: '2026-12-14T10:00:00Z',
          matchStatus: 'CONFIRMED',
        })
      }
      return jsonResponse({
        content,
        page: 0,
        size: 20,
        totalElements: content.length,
        totalPages: 1,
      })
    }
    if (url === '/api/library/files/9/subtitles') {
      return jsonResponse([])
    }
    if (url === '/api/library/files/7/subtitles') {
      return jsonResponse([
        { id: 101, languageCode: 'en', label: 'English', format: 'VTT' },
        { id: 102, languageCode: 'ru', label: 'Русские', format: 'VTT' },
      ])
    }
    if (url === '/api/subtitles/101/content') {
      return new Response(EN_VTT, { headers: { 'Content-Type': 'text/vtt' } })
    }
    if (url === '/api/subtitles/102/content') {
      return new Response(RU_VTT, { headers: { 'Content-Type': 'text/vtt' } })
    }
    return jsonResponse({ message: 'Not found' })
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="router-location">{location.pathname + location.search}</output>
}

function renderPlayer(initialEntry = '/player') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <PlayerPage />
          <LocationProbe />
        </TooltipProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('PlayerPage — library source', () => {
  beforeEach(() => {
    stubBrowserApis()
    window.localStorage.clear()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('keeps auto-loaded subtitles when the already selected library file is clicked again', async () => {
    const fetchMock = stubLibraryFetch()
    renderPlayer()

    const libraryTab = screen.getByRole('tab', { name: /Медиатека/ })
    fireEvent.mouseDown(libraryTab, { button: 0, ctrlKey: false })
    fireEvent.click(libraryTab)
    const fileButton = await screen.findByRole('button', {
      name: /Sample\.Movie\.2023\.mp4/,
    })
    fireEvent.click(fileButton)

    await screen.findByText('Привет, мир!')
    await waitFor(() => {
      expect(document.querySelector('.subtitle-cue--en')?.textContent).toBe('Hello, world!')
    })

    fireEvent.click(fileButton)

    expect(screen.getByText('Привет, мир!')).toBeTruthy()
    expect(document.querySelector('.subtitle-cue--en')?.textContent).toBe('Hello, world!')

    await waitFor(() => {
      const subtitleCalls = fetchMock.mock.calls.filter(([input]) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
        return url === '/api/library/files/7/subtitles'
      })
      expect(subtitleCalls).toHaveLength(1)
    })
  })

  it('auto-selects a library file when opened with ?fileId=7', async () => {
    stubLibraryFetch()
    renderPlayer('/player?fileId=7')

    await screen.findByText('Привет, мир!')
    await waitFor(() => {
      expect(document.querySelector('.subtitle-cue--en')?.textContent).toBe('Hello, world!')
    })
    expect(
      screen.getByRole('tab', { name: /Медиатека/ }).getAttribute('aria-selected'),
    ).toBe('true')
  })

  it('updates ?fileId in URL when selecting another library file from the list', async () => {
    stubLibraryFetch(true)
    renderPlayer('/player?fileId=7')

    await screen.findByText('Привет, мир!')

    const libraryTab = screen.getByRole('tab', { name: /Медиатека/ })
    fireEvent.mouseDown(libraryTab, { button: 0, ctrlKey: false })
    fireEvent.click(libraryTab)

    const secondFile = await screen.findByRole('button', { name: /Second\.Movie\.2024\.mp4/ })
    fireEvent.click(secondFile)

    await waitFor(() => {
      expect(screen.getByTestId('router-location').textContent).toBe('/player?fileId=9')
    })
  })

  it('does not trigger R repeat or player play/seek shortcuts from inside an open card', async () => {
    stubLibraryFetch()
    renderPlayer('/player?fileId=7')

    const helloButton = await screen.findByRole('button', { name: 'Hello' })
    await waitFor(() => {
      expect(document.querySelector('.subtitle-cue--en')?.textContent).toBe('Hello, world!')
    })

    const controlEvent = new KeyboardEvent('keydown', { key: 'r', bubbles: true, cancelable: true })
    act(() => {
      document.body.dispatchEvent(controlEvent)
    })
    expect(controlEvent.defaultPrevented).toBe(true)

    fireEvent.click(helloButton)
    const card = await screen.findByRole('dialog', { name: /Карточка слова: Hello/ })
    await screen.findByText('привет')

    const playMock = HTMLMediaElement.prototype.play as unknown as ReturnType<typeof vi.fn>
    const playCallsBefore = playMock.mock.calls.length
    const writesBeforeCardKeys = currentTimeWrites.length
    const windowBubbleSpy = vi.fn()
    window.addEventListener('keydown', windowBubbleSpy)

    try {
      const innerTarget = card.querySelector('.translation-card__title-group') as HTMLElement
      for (const key of ['r', 'R', ' ', 'k', 'ArrowLeft', 'ArrowRight']) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        act(() => {
          innerTarget.dispatchEvent(event)
        })
        expect(event.defaultPrevented).toBe(false)
      }

      expect(windowBubbleSpy).not.toHaveBeenCalled()
      expect(playMock.mock.calls.length).toBe(playCallsBefore)
      expect(currentTimeWrites.length).toBe(writesBeforeCardKeys)
      expect(screen.getByRole('dialog')).toBe(card)
    } finally {
      window.removeEventListener('keydown', windowBubbleSpy)
    }
  })
})
