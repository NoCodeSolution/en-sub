import { useCallback, useEffect, useRef, useState } from 'react'
import { FilePicker } from '../components/player/FilePicker'
import { SubtitleOverlay } from '../components/player/SubtitleOverlay'
import { SubtitleSettingsPanel } from '../components/player/SubtitleSettingsPanel'
import { WordCard } from '../components/player/WordCard'
import {
  findRepeatableCue,
  trackTimeMs,
} from '../features/subtitles/findActiveCue'
import {
  parseSubtitleFile,
  SubtitleParseError,
} from '../features/subtitles/parseSubtitles'
import type {
  SubtitleLanguage,
  SubtitleTrack,
} from '../features/subtitles/types'
import { useSubtitleSettingsStore } from '../stores/subtitleSettingsStore'
import './PlayerPage.css'

type TrackMap = Record<SubtitleLanguage, SubtitleTrack | null>
type TrackErrorMap = Record<SubtitleLanguage, string | null>

const INITIAL_TRACKS: TrackMap = { en: null, ru: null }
const INITIAL_ERRORS: TrackErrorMap = { en: null, ru: null }

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  )
}

export function PlayerPage() {
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null)
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [videoFileName, setVideoFileName] = useState<string | null>(null)
  const [tracks, setTracks] = useState<TrackMap>(INITIAL_TRACKS)
  const [trackErrors, setTrackErrors] = useState<TrackErrorMap>(INITIAL_ERRORS)
  const [selectedWord, setSelectedWord] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(true)

  const wasPlayingBeforeCardRef = useRef(false)
  const loadSequenceRef = useRef<Record<SubtitleLanguage, number>>({ en: 0, ru: 0 })
  const subtitlePosition = useSubtitleSettingsStore((state) => state.position)

  useEffect(() => {
    if (!videoUrl) {
      return
    }
    return () => URL.revokeObjectURL(videoUrl)
  }, [videoUrl])

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const handleVideoSelected = useCallback((file: File) => {
    wasPlayingBeforeCardRef.current = false
    setSelectedWord(null)
    setVideoFileName(file.name)
    setVideoUrl(URL.createObjectURL(file))
  }, [])

  const handleSubtitleSelected = useCallback(
    async (language: SubtitleLanguage, file: File) => {
      const requestId = loadSequenceRef.current[language] + 1
      loadSequenceRef.current[language] = requestId
      setTrackErrors((previous) => ({ ...previous, [language]: null }))

      try {
        const track = await parseSubtitleFile(file, language)
        if (loadSequenceRef.current[language] !== requestId) {
          return
        }
        setTracks((previous) => ({ ...previous, [language]: track }))
      } catch (error) {
        if (loadSequenceRef.current[language] !== requestId) {
          return
        }
        setTracks((previous) => ({ ...previous, [language]: null }))
        setTrackErrors((previous) => ({
          ...previous,
          [language]:
            error instanceof SubtitleParseError
              ? error.message
              : 'Не удалось прочитать файл субтитров.',
        }))
      }
    },
    [],
  )

  const handleWordClick = useCallback(
    (word: string) => {
      if (useSubtitleSettingsStore.getState().autoPause) {
        if (selectedWord === null && videoElement) {
          wasPlayingBeforeCardRef.current =
            !videoElement.paused && !videoElement.ended
        }
        videoElement?.pause()
      }
      setSelectedWord(word)
    },
    [selectedWord, videoElement],
  )

  const handleCloseCard = useCallback(() => {
    setSelectedWord(null)
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }

    const shouldResume =
      useSubtitleSettingsStore.getState().autoPause &&
      wasPlayingBeforeCardRef.current
    wasPlayingBeforeCardRef.current = false

    if (shouldResume && videoElement) {
      void videoElement.play().catch(() => undefined)
    }
  }, [videoElement])

  const repeatCurrentCue = useCallback(() => {
    if (!videoElement) {
      return
    }

    const settings = useSubtitleSettingsStore.getState()
    const languages: readonly SubtitleLanguage[] = ['en', 'ru']

    for (const language of languages) {
      const track = tracks[language]
      if (!track) {
        continue
      }
      const offsetSeconds = settings[language].offsetSeconds
      const cue = findRepeatableCue(
        track.cues,
        trackTimeMs(videoElement.currentTime, offsetSeconds),
      )
      if (cue) {
        videoElement.currentTime = Math.max(0, cue.startMs / 1000 - offsetSeconds)
        return
      }
    }
  }, [videoElement, tracks])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
        return
      }

      if (event.key === 'Escape' && selectedWord !== null) {
        event.preventDefault()
        handleCloseCard()
        return
      }

      if (isEditableTarget(event.target)) {
        return
      }

      const key = event.key.toLowerCase()
      if (key === 'r' || key === 'к') {
        event.preventDefault()
        repeatCurrentCue()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedWord, handleCloseCard, repeatCurrentCue])

  const hasTracks = Boolean(tracks.en || tracks.ru)

  return (
    <div className="player-page">
      <section className="source-panel" aria-label="Источники воспроизведения">
        <FilePicker
          label="Выбрать видео"
          accept="video/*,.mkv,.avi,.mov,.mp4,.webm"
          fileName={videoFileName}
          onFileSelected={handleVideoSelected}
        />
        <FilePicker
          label="Субтитры EN"
          accept=".srt,.vtt"
          fileName={tracks.en?.fileName ?? null}
          detail={tracks.en ? `${tracks.en.cues.length} реплик` : 'SRT или VTT'}
          error={trackErrors.en}
          onFileSelected={(file) => void handleSubtitleSelected('en', file)}
        />
        <FilePicker
          label="Субтитры RU"
          accept=".srt,.vtt"
          fileName={tracks.ru?.fileName ?? null}
          detail={tracks.ru ? `${tracks.ru.cues.length} реплик` : 'SRT или VTT'}
          error={trackErrors.ru}
          onFileSelected={(file) => void handleSubtitleSelected('ru', file)}
        />
      </section>

      <section className="player-stage" aria-label="Видеоплеер">
        {videoUrl ? (
          <video
            ref={setVideoElement}
            className="player-video"
            src={videoUrl}
            controls
            preload="metadata"
          />
        ) : (
          <div className="player-placeholder">
            <p className="player-placeholder__title">EnSub Player</p>
            <p>Выберите локальный видеофайл и две дорожки субтитров (EN и RU).</p>
          </div>
        )}
        {videoUrl ? (
          <SubtitleOverlay
            video={videoElement}
            enTrack={tracks.en}
            ruTrack={tracks.ru}
            onWordClick={handleWordClick}
          />
        ) : null}
        {selectedWord !== null ? (
          <WordCard
            word={selectedWord}
            subtitlePosition={subtitlePosition}
            onClose={handleCloseCard}
          />
        ) : null}
      </section>

      <div className="player-toolbar">
        <button
          type="button"
          className="button button--primary"
          onClick={repeatCurrentCue}
          disabled={!videoUrl || !hasTracks}
          title="Переход к началу текущей реплики (клавиша R)"
        >
          ↺ Повторить реплику <kbd>R</kbd>
        </button>
        <button
          type="button"
          className="button button--secondary"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((open) => !open)}
        >
          {settingsOpen ? 'Скрыть настройки' : 'Настройки субтитров'}
        </button>
      </div>

      {settingsOpen ? <SubtitleSettingsPanel /> : null}
    </div>
  )
}
