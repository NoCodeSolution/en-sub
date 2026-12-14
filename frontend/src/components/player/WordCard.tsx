import { useEffect } from 'react'
import type { SubtitlePosition } from '../../stores/subtitleSettingsStore'

interface WordCardProps {
  word: string
  subtitlePosition: SubtitlePosition
  onClose: () => void
}

function pickEnglishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((voice) => voice.lang.toLowerCase() === 'en-us') ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith('en'))
  )
}

export function WordCard({ word, subtitlePosition, onClose }: WordCardProps) {
  const speechSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [word])

  const handleSpeak = () => {
    if (!speechSupported) {
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(word)
    utterance.lang = 'en-US'
    utterance.rate = 0.9
    const voice = pickEnglishVoice()
    if (voice) {
      utterance.voice = voice
    }
    window.speechSynthesis.speak(utterance)
  }

  const placementClass =
    subtitlePosition === 'bottom'
      ? 'word-card--top-right'
      : 'word-card--bottom-right'

  return (
    <aside
      className={`word-card ${placementClass}`}
      role="dialog"
      aria-label={`Карточка слова ${word}`}
    >
      <div className="word-card__header">
        <span className="word-card__word">{word}</span>
        <button
          type="button"
          className="word-card__close"
          aria-label="Закрыть карточку"
          title="Закрыть (Esc)"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <button
        type="button"
        className="word-card__speak"
        onClick={handleSpeak}
        disabled={!speechSupported}
        title={
          speechSupported
            ? 'Озвучить слово (SpeechSynthesis, en-US)'
            : 'SpeechSynthesis не поддерживается в этом браузере'
        }
      >
        ▶ Озвучить (en-US)
      </button>
      <div className="word-card__translation">
        <span className="word-card__translation-label">Перевод</span>
        <p className="word-card__translation-placeholder">
          Перевод появится в этапе 3
        </p>
      </div>
    </aside>
  )
}
