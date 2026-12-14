import { useId } from 'react'

interface FilePickerProps {
  label: string
  accept: string
  fileName: string | null
  detail?: string | null
  error?: string | null
  onFileSelected: (file: File) => void
}

export function FilePicker({
  label,
  accept,
  fileName,
  detail,
  error,
  onFileSelected,
}: FilePickerProps) {
  const inputId = useId()

  return (
    <div className={`file-picker${error ? ' file-picker--error' : ''}`}>
      <div className="file-picker__row">
        <label className="file-picker__button" htmlFor={inputId}>
          {label}
        </label>
        <input
          id={inputId}
          className="file-picker__input"
          type="file"
          accept={accept}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) {
              onFileSelected(file)
            }
            event.currentTarget.value = ''
          }}
        />
        <span className="file-picker__name" title={fileName ?? undefined}>
          {fileName ?? 'Файл не выбран'}
        </span>
        {detail ? <span className="file-picker__detail">{detail}</span> : null}
      </div>
      {error ? <p className="file-picker__error">{error}</p> : null}
    </div>
  )
}
