// @vitest-environment jsdom

import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePronunciation } from './usePronunciation'

class FakeAudio {
  static instances: FakeAudio[] = []

  src: string
  onerror: (() => void) | null = null
  play: ReturnType<typeof vi.fn>
  pause: ReturnType<typeof vi.fn>
  rejectPlay: (reason: unknown) => void

  constructor(src = '') {
    this.src = src
    let rejectFn: (reason: unknown) => void = () => undefined
    const playPromise = new Promise<void>((_resolve, reject) => {
      rejectFn = reject
    })
    this.play = vi.fn(() => playPromise)
    this.pause = vi.fn()
    this.rejectPlay = (reason: unknown) => rejectFn(reason)
    FakeAudio.instances.push(this)
  }
}

class FakeUtterance {
  text: string
  lang = ''
  rate = 1
  voice: SpeechSynthesisVoice | null = null

  constructor(text: string) {
    this.text = text
  }
}

let speechMock: {
  speak: ReturnType<typeof vi.fn>
  cancel: ReturnType<typeof vi.fn>
  getVoices: ReturnType<typeof vi.fn>
}

describe('usePronunciation', () => {
  beforeEach(() => {
    FakeAudio.instances = []
    speechMock = {
      speak: vi.fn(),
      cancel: vi.fn(),
      getVoices: vi.fn(() => []),
    }
    vi.stubGlobal('speechSynthesis', speechMock)
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
    vi.stubGlobal('Audio', FakeAudio)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('does not start TTS from stale audio A when A play() rejects after speak(B) started', async () => {
    const { result } = renderHook(() => usePronunciation())

    act(() => {
      result.current.speak('alpha', 'https://example.com/a.mp3')
    })
    expect(FakeAudio.instances).toHaveLength(1)
    const handlerA = FakeAudio.instances[0]?.onerror

    act(() => {
      result.current.speak('beta', 'https://example.com/b.mp3')
    })
    expect(FakeAudio.instances).toHaveLength(2)
    expect(FakeAudio.instances[0]?.pause).toHaveBeenCalled()

    await act(async () => {
      FakeAudio.instances[0]?.rejectPlay(new DOMException('play interrupted', 'AbortError'))
      await Promise.resolve()
    })
    expect(speechMock.speak).not.toHaveBeenCalled()

    act(() => {
      handlerA?.()
    })
    expect(speechMock.speak).not.toHaveBeenCalled()

    await act(async () => {
      FakeAudio.instances[1]?.rejectPlay(new Error('provider audio failed'))
      await Promise.resolve()
    })
    expect(speechMock.speak).toHaveBeenCalledTimes(1)
    const utterance = speechMock.speak.mock.calls[0]?.[0] as FakeUtterance
    expect(utterance.text).toBe('beta')
  })

  it('does not re-speak stale audio A after switching to SpeechSynthesis-only B', async () => {
    const { result } = renderHook(() => usePronunciation())

    act(() => {
      result.current.speak('alpha', 'https://example.com/a.mp3')
    })
    act(() => {
      result.current.speak('beta', null)
    })

    expect(speechMock.speak).toHaveBeenCalledTimes(1)

    await act(async () => {
      FakeAudio.instances[0]?.rejectPlay(new Error('late A rejection'))
      await Promise.resolve()
    })

    expect(speechMock.speak).toHaveBeenCalledTimes(1)
    const utterance = speechMock.speak.mock.calls[0]?.[0] as FakeUtterance
    expect(utterance.text).toBe('beta')
  })

  it('stops active audio and cancels speech on unmount', () => {
    const { result, unmount } = renderHook(() => usePronunciation())

    act(() => {
      result.current.speak('alpha', 'https://example.com/a.mp3')
    })
    unmount()

    expect(FakeAudio.instances[0]?.pause).toHaveBeenCalled()
    expect(speechMock.cancel).toHaveBeenCalled()
  })
})
