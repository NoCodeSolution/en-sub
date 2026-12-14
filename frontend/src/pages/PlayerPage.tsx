import {
  MediaPlayer,
  MediaProvider,
  type MediaPlayerInstance,
  type VideoSrc,
} from '@vidstack/react'
import {
  DefaultVideoLayout,
  defaultLayoutIcons,
} from '@vidstack/react/player/layouts/default'
import { Film, Repeat1, Settings2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { FilePicker } from '../components/player/FilePicker'
import { SubtitleOverlay } from '../components/player/SubtitleOverlay'
import { SubtitleSettingsPanel } from '../components/player/SubtitleSettingsPanel'
import { WordCard } from '../components/player/WordCard'
import { createVideoSource } from '../features/player/videoSource'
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

type TrackMap = Record<SubtitleLanguage, SubtitleTrack | null>
type TrackErrorMap = Record<SubtitleLanguage, string | null>

const INITIAL_TRACKS: TrackMap = { en: null, ru: null }
const INITIAL_ERRORS: TrackErrorMap = { en: null, ru: null }

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  if (target.closest('[role="listbox"], [role="menu"]')) {
    return true
  }
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  )
}

export function PlayerPage() {
  const [player, setPlayer] = useState<MediaPlayerInstance | null>(null)
  const [videoSource, setVideoSource] = useState<VideoSrc | null>(null)
  const [videoFileName, setVideoFileName] = useState<string | null>(null)
  const [videoError, setVideoError] = useState<string | null>(null)
  const [tracks, setTracks] = useState<TrackMap>(INITIAL_TRACKS)
  const [trackErrors, setTrackErrors] = useState<TrackErrorMap>(INITIAL_ERRORS)
  const [selectedWord, setSelectedWord] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(true)

  const wasPlayingBeforeCardRef = useRef(false)
  const loadSequenceRef = useRef<Record<SubtitleLanguage, number>>({ en: 0, ru: 0 })
  const subtitlePosition = useSubtitleSettingsStore((state) => state.position)

  useEffect(() => {
    const objectUrl = videoSource?.src
    if (typeof objectUrl !== 'string') {
      return
    }
    return () => URL.revokeObjectURL(objectUrl)
  }, [videoSource])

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
    setVideoError(null)
    setVideoFileName(file.name)
    setVideoSource(createVideoSource(file, URL.createObjectURL(file)))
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
        if (selectedWord === null && player) {
          wasPlayingBeforeCardRef.current = !player.paused && !player.$state.ended()
        }
        if (player) {
          void player.pause().catch(() => undefined)
        }
      }
      setSelectedWord(word)
    },
    [selectedWord, player],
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

    if (shouldResume && player) {
      void player.play().catch(() => undefined)
    }
  }, [player])

  const repeatCurrentCue = useCallback(() => {
    if (!player) {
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
        trackTimeMs(player.$state.realCurrentTime(), offsetSeconds),
      )
      if (cue) {
        player.currentTime = Math.max(0, cue.startMs / 1000 - offsetSeconds)
        return
      }
    }
  }, [player, tracks])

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
    <div className="player-page mx-auto flex w-full max-w-6xl flex-col gap-4">
      <Card className="source-panel" aria-label="Источники воспроизведения">
        <CardContent className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <FilePicker
            label="Выбрать видео"
            kind="video"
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
        </CardContent>
      </Card>

      <section className="player-stage w-full" aria-label="Видеоплеер">
        {videoSource ? (
          <MediaPlayer
            ref={setPlayer}
            src={videoSource}
            title={videoFileName ?? 'EnSub Player'}
            preload="metadata"
            playsInline
            className="player-video w-full overflow-hidden rounded-xl ring-1 ring-foreground/10"
            onError={(detail) =>
              setVideoError(
                detail.message ||
                  'Браузер не смог воспроизвести этот видеофайл (проверьте кодек).',
              )
            }
          >
            <MediaProvider />
            <SubtitleOverlay
              enTrack={tracks.en}
              ruTrack={tracks.ru}
              onWordClick={handleWordClick}
            />
            {selectedWord !== null ? (
              <WordCard
                word={selectedWord}
                subtitlePosition={subtitlePosition}
                onClose={handleCloseCard}
              />
            ) : null}
            <DefaultVideoLayout icons={defaultLayoutIcons} colorScheme="dark" />
          </MediaPlayer>
        ) : (
          <div className="player-placeholder flex aspect-video max-h-[74vh] w-full flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-border bg-card/40 p-8 text-center">
            <Film className="size-10 text-muted-foreground/50" />
            <p className="m-0 text-lg font-medium text-foreground">EnSub Player</p>
            <p className="m-0 max-w-md text-sm text-muted-foreground">
              Выберите локальный видеофайл и две дорожки субтитров (EN и RU), чтобы
              начать просмотр.
            </p>
          </div>
        )}
        {videoError ? (
          <p className="mt-2 text-sm text-destructive" role="alert">
            {videoError}
          </p>
        ) : null}
      </section>

      <div className="player-toolbar flex flex-wrap items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              className="repeat-cue-button"
              onClick={repeatCurrentCue}
              disabled={!videoSource || !hasTracks}
            >
              <Repeat1 data-icon="inline-start" />
              Повторить реплику
              <kbd className="ml-1 rounded bg-primary-foreground/15 px-1.5 py-0.5 font-mono text-[10px] leading-none">
                R
              </kbd>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Переход к началу текущей реплики (клавиша R)</TooltipContent>
        </Tooltip>
        <Button
          type="button"
          variant="outline"
          className="settings-toggle-button"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((open) => !open)}
        >
          <Settings2 data-icon="inline-start" />
          {settingsOpen ? 'Скрыть настройки' : 'Настройки субтитров'}
        </Button>
      </div>

      {settingsOpen ? <SubtitleSettingsPanel /> : null}
    </div>
  )
}
