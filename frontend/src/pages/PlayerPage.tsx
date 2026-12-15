import { useQuery } from '@tanstack/react-query'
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
import { CircleAlert, Film, HardDrive, Library, Repeat1, Settings2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { FilePicker } from '../components/player/FilePicker'
import { LibraryFileList } from '../components/player/LibraryFileList'
import { SubtitleOverlay } from '../components/player/SubtitleOverlay'
import { SubtitleSettingsPanel } from '../components/player/SubtitleSettingsPanel'
import { WordCard } from '../components/player/WordCard'
import {
  fetchLibraryFileSubtitles,
  fetchSubtitleTrackContent,
  getLibraryStreamUrl,
} from '../features/library/api'
import { pickDefaultTrackByLanguage } from '../features/library/groupTracks'
import type {
  LibraryFile,
  LibrarySubtitleTrackMeta,
} from '../features/library/types'
import { createStreamVideoSource, createVideoSource } from '../features/player/videoSource'
import {
  findRepeatableCue,
  trackTimeMs,
} from '../features/subtitles/findActiveCue'
import {
  parseSubtitleContent,
  parseSubtitleFile,
  SubtitleParseError,
} from '../features/subtitles/parseSubtitles'
import type {
  SubtitleLanguage,
  SubtitleTrack,
} from '../features/subtitles/types'
import { useSubtitleSettingsStore } from '../stores/subtitleSettingsStore'

type SourceMode = 'local' | 'library'
type TrackMap = Record<SubtitleLanguage, SubtitleTrack | null>
type TrackErrorMap = Record<SubtitleLanguage, string | null>
type SequenceMap = Record<SubtitleLanguage, number>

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
  const [sourceMode, setSourceMode] = useState<SourceMode>('local')
  const [player, setPlayer] = useState<MediaPlayerInstance | null>(null)
  const [videoSource, setVideoSource] = useState<VideoSrc | null>(null)
  const [videoFileName, setVideoFileName] = useState<string | null>(null)
  const [videoError, setVideoError] = useState<string | null>(null)
  const [selectedLibraryFile, setSelectedLibraryFile] = useState<LibraryFile | null>(null)
  const [tracks, setTracks] = useState<TrackMap>(INITIAL_TRACKS)
  const [trackErrors, setTrackErrors] = useState<TrackErrorMap>(INITIAL_ERRORS)
  const [selectedWord, setSelectedWord] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(true)

  const wasPlayingBeforeCardRef = useRef(false)
  const loadSequenceRef = useRef<SequenceMap>({ en: 0, ru: 0 })
  const libraryTokenRef = useRef<SequenceMap>({ en: 0, ru: 0 })
  const subtitlePosition = useSubtitleSettingsStore((state) => state.position)
  const selectedLibraryFileId = selectedLibraryFile?.id ?? null

  const librarySubtitlesQuery = useQuery({
    queryKey: ['library-file-subtitles', selectedLibraryFileId],
    enabled: sourceMode === 'library' && selectedLibraryFileId !== null,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      if (selectedLibraryFileId === null) {
        return { enMeta: null, ruMeta: null, enContent: null, ruContent: null }
      }
      const metas = await fetchLibraryFileSubtitles(selectedLibraryFileId, signal)
      const enMeta = pickDefaultTrackByLanguage(metas, 'en')
      const ruMeta = pickDefaultTrackByLanguage(metas, 'ru')
      const [enContent, ruContent] = await Promise.all([
        enMeta ? fetchSubtitleTrackContent(enMeta.id, signal) : Promise.resolve(null),
        ruMeta ? fetchSubtitleTrackContent(ruMeta.id, signal) : Promise.resolve(null),
      ])
      return { enMeta, ruMeta, enContent, ruContent }
    },
  })

  const librarySubtitlesData = librarySubtitlesQuery.data

  useEffect(() => {
    const src = videoSource?.src
    if (typeof src !== 'string' || !src.startsWith('blob:')) {
      return
    }
    return () => URL.revokeObjectURL(src)
  }, [videoSource])

  useEffect(() => {
    return () => {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  useEffect(() => {
    if (sourceMode !== 'library' || !librarySubtitlesData) {
      return
    }

    const entries: readonly [
      SubtitleLanguage,
      LibrarySubtitleTrackMeta | null,
      string | null,
    ][] = [
      ['en', librarySubtitlesData.enMeta, librarySubtitlesData.enContent],
      ['ru', librarySubtitlesData.ruMeta, librarySubtitlesData.ruContent],
    ]

    for (const [language, meta, content] of entries) {
      if (!meta || content === null) {
        continue
      }
      if (loadSequenceRef.current[language] !== libraryTokenRef.current[language]) {
        continue
      }
      try {
        const track = parseSubtitleContent(
          content,
          meta.originalFilename ?? meta.label ?? `${language}.vtt`,
          language,
          'vtt',
        )
        setTracks((previous) => ({ ...previous, [language]: track }))
      } catch (error) {
        setTrackErrors((previous) => ({
          ...previous,
          [language]:
            error instanceof SubtitleParseError
              ? error.message
              : 'Не удалось разобрать субтитры медиатеки.',
        }))
      }
    }
  }, [sourceMode, librarySubtitlesData])

  const resetPlayback = useCallback(() => {
    wasPlayingBeforeCardRef.current = false
    setSelectedWord(null)
    setVideoError(null)
  }, [])

  const handleSourceModeChange = useCallback(
    (nextMode: SourceMode) => {
      if (nextMode === sourceMode) {
        return
      }
      resetPlayback()
      const enToken = loadSequenceRef.current.en + 1
      const ruToken = loadSequenceRef.current.ru + 1
      loadSequenceRef.current = { en: enToken, ru: ruToken }
      libraryTokenRef.current = { en: enToken, ru: ruToken }
      setSourceMode(nextMode)
      setVideoSource(null)
      setVideoFileName(null)
      setSelectedLibraryFile(null)
      setTracks(INITIAL_TRACKS)
      setTrackErrors(INITIAL_ERRORS)
    },
    [sourceMode, resetPlayback],
  )

  const handleLocalVideoSelected = useCallback(
    (file: File) => {
      resetPlayback()
      setVideoFileName(file.name)
      setVideoSource(createVideoSource(file, URL.createObjectURL(file)))
    },
    [resetPlayback],
  )

  const handleLibraryFileSelected = useCallback(
    (file: LibraryFile) => {
      if (file.id === selectedLibraryFileId) {
        return
      }
      resetPlayback()
      const enToken = loadSequenceRef.current.en + 1
      const ruToken = loadSequenceRef.current.ru + 1
      loadSequenceRef.current = { en: enToken, ru: ruToken }
      libraryTokenRef.current = { en: enToken, ru: ruToken }
      setSelectedLibraryFile(file)
      setVideoFileName(file.localPath.split('/').pop() ?? file.localPath)
      setVideoSource(createStreamVideoSource(getLibraryStreamUrl(file.id), file.localPath))
      setTracks(INITIAL_TRACKS)
      setTrackErrors(INITIAL_ERRORS)
    },
    [resetPlayback, selectedLibraryFileId],
  )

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
        <CardContent className="flex flex-col gap-4">
          <Tabs
            value={sourceMode}
            onValueChange={(value) => handleSourceModeChange(value as SourceMode)}
            className="gap-3"
          >
            <TabsList aria-label="Источник видео">
              <TabsTrigger value="local">
                <HardDrive data-icon="inline-start" />
                Локальный файл
              </TabsTrigger>
              <TabsTrigger value="library">
                <Library data-icon="inline-start" />
                Медиатека
              </TabsTrigger>
            </TabsList>
            <TabsContent value="local">
              <FilePicker
                label="Выбрать видео"
                kind="video"
                accept="video/*,.mkv,.avi,.mov,.mp4,.webm"
                fileName={sourceMode === 'local' ? videoFileName : null}
                onFileSelected={handleLocalVideoSelected}
              />
            </TabsContent>
            <TabsContent value="library" className="flex flex-col gap-2">
              <LibraryFileList
                active={sourceMode === 'library'}
                selectedFileId={selectedLibraryFileId}
                onSelectFile={handleLibraryFileSelected}
              />
              {librarySubtitlesQuery.isError ? (
                <p
                  className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground"
                  role="status"
                >
                  <CircleAlert className="size-3.5 shrink-0 text-destructive" />
                  Не удалось загрузить дорожки медиатеки — можно выбрать SRT/VTT вручную.
                </p>
              ) : null}
            </TabsContent>
          </Tabs>

          <Separator />

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            <FilePicker
              label="Субтитры EN"
              accept=".srt,.vtt"
              fileName={tracks.en?.fileName ?? null}
              detail={
                tracks.en
                  ? `${tracks.en.cues.length} реплик`
                  : 'UTF-8 / UTF-16 · SRT или VTT'
              }
              error={trackErrors.en}
              onFileSelected={(file) => void handleSubtitleSelected('en', file)}
            />
            <FilePicker
              label="Субтитры RU"
              accept=".srt,.vtt"
              fileName={tracks.ru?.fileName ?? null}
              detail={
                tracks.ru
                  ? `${tracks.ru.cues.length} реплик`
                  : 'UTF-8 / UTF-16 · SRT или VTT'
              }
              error={trackErrors.ru}
              onFileSelected={(file) => void handleSubtitleSelected('ru', file)}
            />
          </div>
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
              {sourceMode === 'local'
                ? 'Выберите локальный видеофайл и две дорожки субтитров (EN и RU), чтобы начать просмотр.'
                : 'Выберите файл из медиатеки — дорожки EN и RU подхватятся автоматически, либо загрузите SRT/VTT вручную.'}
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
