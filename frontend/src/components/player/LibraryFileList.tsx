import { useQuery } from '@tanstack/react-query'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  FileVideo,
  FolderOpen,
  Loader2,
} from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from 'cn'
import { fetchLibraryFiles } from '../../features/library/api'
import { formatFileSize } from '../../features/library/groupTracks'
import type { LibraryFile, MatchStatus } from '../../features/library/types'

const PAGE_SIZE = 20

const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  PENDING: 'Не привязан',
  CONFIRMED: 'Привязан',
  REJECTED: 'Отклонён',
}

interface LibraryFileListProps {
  active: boolean
  selectedFileId: number | null
  onSelectFile: (file: LibraryFile) => void
}

export function LibraryFileList({
  active,
  selectedFileId,
  onSelectFile,
}: LibraryFileListProps) {
  const [page, setPage] = useState(0)
  const query = useQuery({
    queryKey: ['library-files', page, PAGE_SIZE],
    queryFn: ({ signal }) => fetchLibraryFiles(page, PAGE_SIZE, signal),
    enabled: active,
    staleTime: 30_000,
  })

  if (query.isPending) {
    return (
      <div
        className="library-files__loading flex items-center justify-center gap-2 rounded-lg border border-dashed border-border py-6 text-sm text-muted-foreground"
        role="status"
      >
        <Loader2 className="size-4 animate-spin" />
        Загрузка медиатеки…
      </div>
    )
  }

  if (query.isError) {
    return (
      <div
        className="library-files__error flex flex-col items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3.5 text-sm"
        role="alert"
      >
        <div className="flex items-center gap-2 text-destructive">
          <CircleAlert className="size-4 shrink-0" />
          <span>
            {query.error instanceof Error
              ? query.error.message
              : 'Не удалось загрузить медиатеку.'}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          Повторить
        </Button>
      </div>
    )
  }

  const files = query.data.content
  if (files.length === 0) {
    return (
      <div className="library-files__empty flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-6 text-center">
        <FolderOpen className="size-7 text-muted-foreground/60" />
        <p className="m-0 text-sm font-medium text-foreground">Медиатека пуста</p>
        <p className="m-0 max-w-md text-xs text-muted-foreground">
          Папки можно добавить через API (POST /api/library/folders) — интерфейс
          управления папками появится в следующих версиях.
        </p>
      </div>
    )
  }

  return (
    <div className="library-files flex flex-col gap-2">
      <ul
        className="m-0 flex max-h-56 list-none flex-col gap-1 overflow-y-auto rounded-lg border border-border p-1"
        aria-label="Файлы медиатеки"
      >
        {files.map((file) => {
          const selected = file.id === selectedFileId
          return (
            <li key={file.id}>
              <button
                type="button"
                className={cn(
                  'library-file-item flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  selected && 'bg-secondary text-secondary-foreground',
                )}
                aria-pressed={selected}
                onClick={() => onSelectFile(file)}
              >
                <FileVideo className="size-4 shrink-0 text-muted-foreground" />
                <span
                  className="min-w-0 flex-1 truncate text-sm text-foreground"
                  title={file.localPath}
                >
                  {file.localPath}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {formatFileSize(file.size)}
                </span>
                <Badge
                  variant={file.matchStatus === 'CONFIRMED' ? 'secondary' : 'outline'}
                  className="shrink-0 font-normal"
                >
                  {MATCH_STATUS_LABELS[file.matchStatus] ?? file.matchStatus}
                </Badge>
                {selected ? <Check className="size-4 shrink-0" /> : null}
              </button>
            </li>
          )
        })}
      </ul>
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
            Стр. {query.data.page + 1} из {query.data.totalPages} · всего{' '}
            {query.data.totalElements}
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
    </div>
  )
}
