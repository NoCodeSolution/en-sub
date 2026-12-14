import { Captions, Film, type LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface FilePickerProps {
  label: string
  accept: string
  fileName: string | null
  kind?: 'video' | 'subtitles'
  detail?: string | null
  error?: string | null
  onFileSelected: (file: File) => void
}

export function FilePicker({
  label,
  accept,
  fileName,
  kind = 'subtitles',
  detail,
  error,
  onFileSelected,
}: FilePickerProps) {
  const inputId = useId()
  const Icon: LucideIcon = kind === 'video' ? Film : Captions

  return (
    <div className="file-picker flex min-w-0 flex-col gap-1.5">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <Button
          type="button"
          variant={fileName ? 'secondary' : 'outline'}
          size="sm"
          className="file-picker__button shrink-0"
          asChild
        >
          <label htmlFor={inputId} className="cursor-pointer">
            <Icon data-icon="inline-start" />
            {label}
          </label>
        </Button>
        <input
          id={inputId}
          className="file-picker__input sr-only"
          type="file"
          accept={accept}
          aria-label={label}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) {
              onFileSelected(file)
            }
            event.currentTarget.value = ''
          }}
        />
        <span
          className="file-picker__name min-w-0 flex-1 truncate text-sm text-muted-foreground"
          title={fileName ?? undefined}
        >
          {fileName ?? 'Файл не выбран'}
        </span>
        {detail ? (
          <Badge variant="secondary" className="file-picker__detail shrink-0 font-normal">
            {detail}
          </Badge>
        ) : null}
      </div>
      {error ? (
        <p className="file-picker__error m-0 text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
