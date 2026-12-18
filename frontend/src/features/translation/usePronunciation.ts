import { useCallback, useEffect, useRef } from 'react'

function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    Boolean(window.speechSynthesis) &&
    typeof SpeechSynthesisUtterance === 'function'
  )
}

function pickEnglishVoice(): SpeechSynthesisVoice | undefined {
  try {
    const voices = window.speechSynthesis.getVoices() ?? []
    return (
      voices.find((voice) => voice.lang.toLowerCase() === 'en-us') ??
      voices.find((voice) => voice.lang.toLowerCase() === 'en-gb') ??
      voices.find((voice) => voice.lang.toLowerCase().startsWith('en'))
    )
  } catch {
    return undefined
  }
}

function speakWithSpeechSynthesis(text: string): boolean {
  if (!isSpeechSynthesisSupported()) {
    return false
  }
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  const voice = pickEnglishVoice()
  if (voice) {
    utterance.voice = voice
  }
  utterance.lang =
    voice && voice.lang.toLowerCase().startsWith('en-gb') ? 'en-GB' : 'en-US'
  utterance.rate = 0.95
  window.speechSynthesis.speak(utterance)
  return true
}

function resolveAudioSrc(audioUrl: string): string {
  if (audioUrl.startsWith('//')) {
    const protocol =
      typeof window !== 'undefined' && window.location.protocol
        ? window.location.protocol
        : 'https:'
    return `${protocol}${audioUrl}`
  }
  return audioUrl
}

export function usePronunciation() {
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const stop = useCallback(() => {
    const audio = audioRef.current
    if (audio) {
      audio.onerror = null
      try {
        audio.pause()
      } finally {
        audioRef.current = null
      }
    }
    if (isSpeechSynthesisSupported()) {
      window.speechSynthesis.cancel()
    }
  }, [])

  useEffect(() => stop, [stop])

  const canSpeak = useCallback(
    (audioUrl?: string | null) =>
      Boolean(audioUrl?.trim()) || isSpeechSynthesisSupported(),
    [],
  )

  const speak = useCallback(
    (text: string, audioUrl?: string | null) => {
      stop()
      const trimmedAudioUrl = audioUrl?.trim()
      if (trimmedAudioUrl) {
        const audio = new Audio(resolveAudioSrc(trimmedAudioUrl))
        audioRef.current = audio
        let fallbackUsed = false
        const fallbackToSpeech = () => {
          if (fallbackUsed || audioRef.current !== audio) {
            return
          }
          fallbackUsed = true
          audioRef.current = null
          speakWithSpeechSynthesis(text)
        }
        audio.onerror = fallbackToSpeech
        try {
          const result = audio.play()
          if (result && typeof result.catch === 'function') {
            result.catch(() => fallbackToSpeech())
          }
        } catch {
          fallbackToSpeech()
        }
        return
      }
      speakWithSpeechSynthesis(text)
    },
    [stop],
  )

  return { speak, stop, canSpeak }
}
