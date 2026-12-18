import { useQuery } from '@tanstack/react-query'
import { CircleAlert, ChevronLeft, ChevronRight, Film, FolderOpen, Play } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { PlasmaOrb } from '../components/effects/PlasmaOrb'
import { useRouteTransition } from '../components/layout/route-transition-context'
import { fetchLibraryFiles } from '../features/library/api'
import { formatFileSize } from '../features/library/groupTracks'
import type { LibraryFile, MatchStatus } from '../features/library/types'

const PAGE_SIZE = 20

const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  PENDING: 'Не привязан',
  CONFIRMED: 'Привязан',
  REJECTED: 'Отклонён',
}

const COVER_IMAGES = [
  '/posters/blade-runner.svg',
  '/posters/interstellar.svg',
  '/posters/dune.svg',
  '/posters/arrival.svg',
  '/posters/severance.svg',
  '/posters/bear.svg',
]

function baseName(localPath: string): string {
  const parts = localPath.split('/')
  return parts[parts.length - 1] || localPath
}

export function LibraryPage() {
  const [page, setPage] = useState(0)
  const { navigateTo } = useRouteTransition()

  const query = useQuery({
    queryKey: ['library-files', page, PAGE_SIZE],
    queryFn: ({ signal }) => fetchLibraryFiles(page, PAGE_SIZE, signal),
    staleTime: 30_000,
  })

  const openInPlayer = (file: LibraryFile) => {
    navigateTo(`/player?fileId=${file.id}`, {
      state: { localPath: file.localPath },
    })
  }

  return (
    <>
      <div className="page-title">
        <div>
          <span className="eyebrow">Your personal collection</span>
          <h1>My Library</h1>
          <p>Файлы из локальной медиатеки EnSub — нажмите на карточку, чтобы открыть в плеере.</p>
        </div>
        <Link className="btn btn-primary" to="/player">
          ＋ Open player
        </Link>
      </div>

      {query.isPending ? (
        <section className="panel violet-loading-inline" role="status" aria-live="polite">
          <div className="flex flex-col items-center gap-3">
            <PlasmaOrb />
            <p className="m-0 text-xs tracking-widest uppercase text-muted-foreground">
              Загрузка медиатеки…
            </p>
          </div>
        </section>
      ) : null}

      {query.isError ? (
        <section className="empty-state" role="alert">
          <CircleAlert className="mx-auto mb-3 size-8 text-destructive" />
          <p className="mx-auto mb-4 max-w-md text-sm text-foreground">
            {query.error instanceof Error
              ? query.error.message
              : 'Не удалось загрузить медиатеку.'}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Повторить
          </button>
        </section>
      ) : null}

      {query.data && query.data.content.length === 0 ? (
        <section className="empty-state">
          <FolderOpen className="mx-auto mb-3 size-8 text-muted-foreground" />
          <p className="m-0 text-base font-semibold text-foreground">Медиатека пуста</p>
          <p className="mx-auto mt-2 mb-0 max-w-lg text-xs text-muted-foreground">
            Папки можно добавить через API (POST /api/library/folders) — интерфейс управления
            папками появится в следующих версиях.
          </p>
        </section>
      ) : null}

      {query.data && query.data.content.length > 0 ? (
        <>
          <section className="section">
            <div className="section-head">
              <h2>Файлы медиатеки</h2>
              <span className="muted">Всего: {query.data.totalElements}</span>
            </div>
            <div className="shelf">
              {query.data.content.map((file, index) => {
                const cover =
                  COVER_IMAGES[((file.id % COVER_IMAGES.length) + COVER_IMAGES.length) % COVER_IMAGES.length] ??
                  COVER_IMAGES[0]
                return (
                  <button
                    key={file.id}
                    type="button"
                    className="movie group text-left"
                    onClick={() => openInPlayer(file)}
                    aria-label={`Смотреть ${file.localPath}`}
                  >
                    <div className="poster flex items-center justify-center">
                      <img
                        loading="lazy"
                        src={cover}
                        alt=""
                        className="opacity-60 transition-opacity group-hover:opacity-90"
                      />
                      <span className="absolute inset-0 z-[3] flex items-center justify-center">
                        <span className="grid size-12 place-items-center rounded-full border border-white/30 bg-black/60 text-white backdrop-blur-sm transition-transform group-hover:scale-105">
                          <Play className="size-5 fill-current" />
                        </span>
                      </span>
                    </div>
                    <h3 className="truncate" title={file.localPath}>
                      {baseName(file.localPath)}
                    </h3>
                    <small className="flex items-center gap-2 truncate">
                      <span className="truncate">{formatFileSize(file.size)}</span>
                      <Badge
                        variant={file.matchStatus === 'CONFIRMED' ? 'secondary' : 'outline'}
                        className="shrink-0 font-normal"
                      >
                        {MATCH_STATUS_LABELS[file.matchStatus] ?? file.matchStatus}
                      </Badge>
                    </small>
                    <small className="mt-0.5 block truncate text-[10px] text-muted-foreground/70">
                      {index + 1}. {file.localPath}
                    </small>
                  </button>
                )
              })}
            </div>
          </section>

          {query.data.totalPages > 1 ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page === 0 || query.isFetching}
                onClick={() => setPage((current) => Math.max(0, current - 1))}
              >
                <ChevronLeft data-icon="inline-start" />
                Назад
              </Button>
              <span>
                Стр. {query.data.page + 1} из {query.data.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page + 1 >= query.data.totalPages || query.isFetching}
                onClick={() => setPage((current) => current + 1)}
              >
                Вперёд
                <ChevronRight data-icon="inline-end" />
              </Button>
            </div>
          ) : null}
        </>
      ) : null}

      {!query.isPending && !query.isError && !query.data ? (
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <Film className="size-4" /> Подключение к медиатеке…
        </div>
      ) : null}
    </>
  )
}
