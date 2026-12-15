export class SubtitleParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'SubtitleParseError'
  }
}

export const SUBTITLE_ENCODING_ERROR_MESSAGE =
  'Неподдерживаемая кодировка субтитров. Сохраните файл в UTF-8 или UTF-16 (Windows-1251 не поддерживается).'
