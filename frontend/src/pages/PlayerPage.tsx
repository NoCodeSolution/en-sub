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
import { CircleAlert, HardDrive, Library, Repeat1 } from 'lucide-react'
import { cn } from 'cn'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { VioletSelect } from '@/components/ui/select-control'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  PlayerLoadingOverlay,
  type LoaderMode,
} from '../components/effects/PlayerLoadingOverlay'
import { FilePicker } from '../components/player/FilePicker'
import { LibraryFileList } from '../components/player/LibraryFileList'
import { SubtitleOverlay } from '../components/player/SubtitleOverlay'
import { SubtitleSettingsPanel } from '../components/player/SubtitleSettingsPanel'
import { WordCard } from '../components/player/WordCard'
import {
  fetchLibraryFiles,
  fetchLibraryFileSubtitles,
  fetchSubtitleTrackContent,
  getLibraryStreamUrl,
} from '../features/library/api'
import { parseLibraryFileId } from '../features/library/fileParams'
import { pickDefaultTrackByLanguage } from '../features/library/groupTracks'
import type {
  LibraryFile,
  LibrarySubtitleTrackMeta,
} from '../features/library/types'
import { createStreamVideoSource, createVideoSource } from '../features/player/videoSource'
import { usePlayerLoading } from '../features/player/usePlayerLoading'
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
import {
  useSubtitleSettingsStore,
  type SubtitlePosition,
} from '../stores/subtitleSettingsStore'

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
  const [searchParams, setSearchParams] = useSearchParams()
  const location = useLocation()
  const queryFileId = parseLibraryFileId(searchParams.get('fileId'))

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
  const [initialLoadedSrc, setInitialLoadedSrc] = useState<string | null>(null)
  const [episodeStubSeason, setEpisodeStubSeason] = useState('2')

  const wasPlayingBeforeCardRef = useRef(false)
  const loadSequenceRef = useRef<SequenceMap>({ en: 0, ru: 0 })
  const libraryTokenRef = useRef<SequenceMap>({ en: 0, ru: 0 })
  const lastQueryKeyRef = useRef<string | null>(null)

  const fontSizePx = useSubtitleSettingsStore((state) => state.fontSizePx)
  const backgroundOpacity = useSubtitleSettingsStore((state) => state.backgroundOpacity)
  const position = useSubtitleSettingsStore((state) => state.position)
  const enVisible = useSubtitleSettingsStore((state) => state.en.visible)
  const ruVisible = useSubtitleSettingsStore((state) => state.ru.visible)
  const setFontSizePx = useSubtitleSettingsStore((state) => state.setFontSizePx)
  const setBackgroundOpacity = useSubtitleSettingsStore((state) => state.setBackgroundOpacity)
  const setPosition = useSubtitleSettingsStore((state) => state.setPosition)
  const setTrackVisible = useSubtitleSettingsStore((state) => state.setTrackVisible)

  const selectedLibraryFileId = selectedLibraryFile?.id ?? null
  const isBuffering = usePlayerLoading(player, Boolean(videoSource))
  const currentSrcKey = typeof videoSource?.src === 'string' ? videoSource.src : null
  const initialLoadingDone = currentSrcKey !== null && initialLoadedSrc === currentSrcKey

  const routerLocalPath =
    location.state && typeof location.state === 'object' && 'localPath' in location.state
      ? (location.state as { localPath?: unknown }).localPath
      : undefined
  const initialLocalPath = typeof routerLocalPath === 'string' ? routerLocalPath : null

  const fileLookupQuery = useQuery({
    queryKey: ['library-file-lookup', queryFileId],
    enabled: queryFileId !== null && selectedLibraryFileId !== queryFileId,
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      for (let page = 0; page < 10; page += 1) {
        const result = await fetchLibraryFiles(page, 50, signal)
        const found = result.content.find((item) => item.id === queryFileId)
        if (found) {
          return found
        }
        if (page + 1 >= result.totalPages) {
          return null
        }
      }
      return null
    },
  })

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
    if (!player || !currentSrcKey) {
      return
    }
    return player.subscribe((state) => {
      if (state.canPlay && !state.waiting) {
        setInitialLoadedSrc(currentSrcKey)
      }
    })
  }, [player, currentSrcKey])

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
      lastQueryKeyRef.current = null
      setSourceMode(nextMode)
      setVideoSource(null)
      setVideoFileName(null)
      setSelectedLibraryFile(null)
      setTracks(INITIAL_TRACKS)
      setTrackErrors(INITIAL_ERRORS)
      if (queryFileId !== null) {
        setSearchParams({}, { replace: true })
      }
    },
    [sourceMode, resetPlayback, queryFileId, setSearchParams],
  )

  const handleLocalVideoSelected = useCallback(
    (file: File) => {
      resetPlayback()
      setVideoFileName(file.name)
      setVideoSource(createVideoSource(file, URL.createObjectURL(file)))
      if (queryFileId !== null) {
        setSearchParams({}, { replace: true })
      }
    },
    [resetPlayback, queryFileId, setSearchParams],
  )

  const applyLibraryFile = useCallback(
    (file: LibraryFile) => {
      if (file.id === selectedLibraryFileId && videoSource) {
        return
      }
      resetPlayback()
      const enToken = loadSequenceRef.current.en + 1
      const ruToken = loadSequenceRef.current.ru + 1
      loadSequenceRef.current = { en: enToken, ru: ruToken }
      libraryTokenRef.current = { en: enToken, ru: ruToken }
      setSourceMode('library')
      setSelectedLibraryFile(file)
      setVideoFileName(file.localPath.split('/').pop() ?? file.localPath)
      setVideoSource(createStreamVideoSource(getLibraryStreamUrl(file.id), file.localPath))
      setTracks(INITIAL_TRACKS)
      setTrackErrors(INITIAL_ERRORS)
    },
    [resetPlayback, selectedLibraryFileId, videoSource],
  )

  const handleLibraryFileSelected = useCallback(
    (file: LibraryFile) => {
      applyLibraryFile(file)
      if (queryFileId !== file.id) {
        setSearchParams({ fileId: String(file.id) }, { replace: true })
      }
    },
    [applyLibraryFile, queryFileId, setSearchParams],
  )

  useEffect(() => {
    if (queryFileId === null) {
      lastQueryKeyRef.current = null
      return
    }

    const resolvedPath = initialLocalPath ?? fileLookupQuery.data?.localPath ?? null
    if (!resolvedPath) {
      return
    }

    const key = `${queryFileId}:${resolvedPath}`
    if (lastQueryKeyRef.current === key) {
      return
    }
    lastQueryKeyRef.current = key

    if (
      selectedLibraryFileId === queryFileId &&
      videoSource?.src === getLibraryStreamUrl(queryFileId)
    ) {
      return
    }

    const file: LibraryFile =
      fileLookupQuery.data && fileLookupQuery.data.id === queryFileId
        ? fileLookupQuery.data
        : {
            id: queryFileId,
            localPath: resolvedPath,
            size: 0,
            modifiedAt: null,
            matchStatus: 'PENDING',
          }
    applyLibraryFile(file)
  }, [
    queryFileId,
    initialLocalPath,
    fileLookupQuery.data,
    selectedLibraryFileId,
    videoSource,
    applyLibraryFile,
  ])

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

  const handleRetryVideo = () => {
    setVideoError(null)
    if (videoSource) {
      setVideoSource({ ...videoSource })
    }
  }

  const hasTracks = Boolean(tracks.en || tracks.ru)
  const languageMode = enVisible && ruVisible ? 'both' : enVisible ? 'en' : ruVisible ? 'ru' : 'none'
  const displayTitle = videoFileName ?? (queryFileId !== null ? `Файл #${queryFileId}` : 'EnSub Player')
  const isFileApplied = selectedLibraryFileId === queryFileId && Boolean(videoSource)
  const showLookupError =
    queryFileId !== null && !isFileApplied && fileLookupQuery.isError
  const showMissingFileNotice =
    queryFileId !== null &&
    !isFileApplied &&
    !initialLocalPath &&
    !fileLookupQuery.isPending &&
    fileLookupQuery.isSuccess &&
    fileLookupQuery.data === null

  const loaderMode: LoaderMode = !videoSource
    ? 'idle'
    : videoError || (isBuffering && !initialLoadingDone)
      ? 'initial'
      : isBuffering
        ? 'buffering'
        : 'hidden'

  return (
    <div className="player-route flex flex-col gap-5">
      <div className="page-title">
        <div>
          <span className="eyebrow">Now playing · EnSub</span>
          <h1 style={{ fontSize: 30 }}>{displayTitle}</h1>
          <p>
            {videoFileName
              ? sourceMode === 'library'
                ? selectedLibraryFile?.localPath ?? 'Из медиатеки EnSub'
                : 'Локальный видеофайл · двойные интерактивные субтитры'
              : 'Выберите файл из медиатеки или локальный видеофайл ниже'}
          </p>
        </div>
        <span className="tag">Soft Liquid Cinema</span>
      </div>

      {showLookupError ? (
        <div
          className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-foreground"
          role="alert"
        >
          <span className="flex items-center gap-2">
            <CircleAlert className="size-4 shrink-0 text-destructive" />
            Не удалось связаться с backend при загрузке файла медиатеки.
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fileLookupQuery.refetch()}
            disabled={fileLookupQuery.isFetching}
          >
            Повторить
          </Button>
        </div>
      ) : null}

      {showMissingFileNotice ? (
        <p className="m-0 flex items-center gap-2 text-xs text-muted-foreground" role="status">
          <CircleAlert className="size-3.5 text-destructive" />
          Файл с ID {queryFileId} не найден в медиатеке. Выберите файл вручную ниже.
        </p>
      ) : null}

      <div className="player-page">
        <div className="player-main-col">
          <div
            className={cn('video-frame', videoSource && 'video-frame--active')}
            data-testid="video-frame"
          >
            {videoSource ? (
              <MediaPlayer
                ref={setPlayer}
                src={videoSource}
                title={videoFileName ?? 'EnSub Player'}
                preload="metadata"
                playsInline
                className="player-video h-full w-full"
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
                    subtitlePosition={position}
                    onClose={handleCloseCard}
                  />
                ) : null}
                <DefaultVideoLayout icons={defaultLayoutIcons} colorScheme="dark" />
              </MediaPlayer>
            ) : null}

            <PlayerLoadingOverlay
              mode={loaderMode}
              error={videoSource ? videoError : null}
              onRetry={handleRetryVideo}
              hintText={
                videoSource
                  ? 'A moment. The picture is taking shape.'
                  : 'Выберите файл в медиатеке или локальный видеофайл'
              }
              titleText={videoSource ? 'Preparing the film' : 'Violet Cinema'}
            />
          </div>

          <div className="section-head" style={{ margin: '0' }}>
            <div>
              <h2>{videoFileName ?? 'Video source'}</h2>
              <p>
                {videoSource
                  ? 'Клик по английскому слову открывает карточку · клавиша R повторяет реплику'
                  : 'Дорожки EN и RU автоматически загружаются для файлов медиатеки'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="tag">{videoSource ? 'Готово к просмотру' : 'Ожидание видео'}</span>
            </div>
          </div>

          <section className="panel" aria-label="Источники воспроизведения">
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

            <Separator className="my-4" />

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <FilePicker
                label="Субтитры EN"
                accept=".srt,.vtt"
                fileName={tracks.en?.fileName ?? null}
                detail={
                  tracks.en ? `${tracks.en.cues.length} реплик` : 'UTF-8 / UTF-16 · SRT или VTT'
                }
                error={trackErrors.en}
                onFileSelected={(file) => void handleSubtitleSelected('en', file)}
              />
              <FilePicker
                label="Субтитры RU"
                accept=".srt,.vtt"
                fileName={tracks.ru?.fileName ?? null}
                detail={
                  tracks.ru ? `${tracks.ru.cues.length} реплик` : 'UTF-8 / UTF-16 · SRT или VTT'
                }
                error={trackErrors.ru}
                onFileSelected={(file) => void handleSubtitleSelected('ru', file)}
              />
            </div>
          </section>

          <section className="episode-browser panel" aria-labelledby="episodesHeading">
            <div className="episode-browser__head">
              <div>
                <span className="eyebrow">Keep watching</span>
                <h2 id="episodesHeading">Episodes</h2>
                <p className="muted">Сезоны и эпизоды сериалов появятся в этапе 2.</p>
              </div>
              <span className="stage-badge">Этап 2</span>
            </div>
            <div className="mb-3 flex items-center gap-3">
              <label id="episodeStubSeasonLabel" htmlFor="episodeStubSeason" className="text-xs text-muted-foreground">
                Season (демо)
              </label>
              <div className="w-40">
                <VioletSelect
                  id="episodeStubSeason"
                  labelId="episodeStubSeasonLabel"
                  ariaLabel="Сезон (демо, этап 2)"
                  value={episodeStubSeason}
                  options={[
                    { value: '1', label: 'Season 1' },
                    { value: '2', label: 'Season 2' },
                    { value: '3', label: 'Season 3' },
                  ]}
                  onChange={setEpisodeStubSeason}
                />
              </div>
            </div>
            <div className="episode-stub">
              Подборка эпизодов сезона {episodeStubSeason} из TMDB и переход между сериями
              появятся в этапе 2. Сейчас можно выбрать любой видеофайл из медиатеки или открыть
              локальный файл.
            </div>
          </section>
        </div>

        <aside className="panel player-quick-panel" aria-label="Быстрые настройки субтитров">
          <h2>Subtitle settings</h2>
          <p className="muted" style={{ fontSize: 12, lineHeight: 1.6, margin: '8px 0 14px' }}>
            Быстрые настройки во время просмотра.
          </p>

          <div className="form-row" style={{ gridTemplateColumns: '1fr' }}>
            <label id="quickLanguageLabel" htmlFor="quickLanguage">Language</label>
            <VioletSelect
              id="quickLanguage"
              labelId="quickLanguageLabel"
              ariaLabel="Язык субтитров"
              value={languageMode}
              options={[
                { value: 'both', label: 'English + Русский (EN + RU)' },
                { value: 'en', label: 'Только English (EN)' },
                { value: 'ru', label: 'Только Русский (RU)' },
                { value: 'none', label: 'Скрыть субтитры' },
              ]}
              onChange={(mode) => {
                setTrackVisible('en', mode === 'both' || mode === 'en')
                setTrackVisible('ru', mode === 'both' || mode === 'ru')
              }}
            />
          </div>

          <div className="form-row" style={{ gridTemplateColumns: '1fr' }}>
            <label htmlFor="quickFontSize">
              Text size <b>{fontSizePx}px</b>
            </label>
            <input
              id="quickFontSize"
              className="range"
              type="range"
              min={14}
              max={48}
              step={1}
              value={fontSizePx}
              onChange={(event) => setFontSizePx(event.currentTarget.valueAsNumber)}
            />
          </div>

          <div className="form-row" style={{ gridTemplateColumns: '1fr' }}>
            <label>Background</label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                className={cn('toggle', backgroundOpacity > 0 && 'on')}
                aria-pressed={backgroundOpacity > 0}
                aria-label="Фон субтитров"
                onClick={() => setBackgroundOpacity(backgroundOpacity > 0 ? 0 : 0.65)}
              />
              <span className="muted text-xs">
                {backgroundOpacity > 0 ? `Вкл · ${Math.round(backgroundOpacity * 100)}%` : 'Выкл'}
              </span>
            </div>
          </div>

          <div className="form-row" style={{ gridTemplateColumns: '1fr' }}>
            <label id="quickPositionLabel" htmlFor="quickPosition">Position</label>
            <VioletSelect
              id="quickPosition"
              labelId="quickPositionLabel"
              ariaLabel="Положение субтитров"
              value={position}
              options={[
                { value: 'bottom', label: 'Снизу' },
                { value: 'top', label: 'Сверху' },
              ]}
              onChange={(next) => setPosition(next as SubtitlePosition)}
            />
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="w-full">
                  <Button
                    type="button"
                    className="repeat-cue-button w-full"
                    onClick={repeatCurrentCue}
                    disabled={!videoSource || !hasTracks}
                  >
                    <Repeat1 data-icon="inline-start" />
                    Повторить реплику
                    <kbd className="ml-1 rounded bg-primary-foreground/15 px-1.5 py-0.5 font-mono text-[10px] leading-none">
                      R
                    </kbd>
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Переход к началу текущей реплики (клавиша R)</TooltipContent>
            </Tooltip>

            <Button
              type="button"
              variant="outline"
              className="settings-toggle-button w-full"
              aria-expanded={settingsOpen}
              onClick={() => setSettingsOpen((open) => !open)}
            >
              {settingsOpen ? 'Скрыть полные настройки' : 'Все настройки субтитров'}
            </Button>

            <Link to="/settings" className="btn btn-ghost w-full">
              All subtitle settings ↗
            </Link>
          </div>
        </aside>
      </div>

      {settingsOpen ? <SubtitleSettingsPanel /> : null}
    </div>
  )
}
