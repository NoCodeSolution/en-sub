# Техдолг EnSub

## Из reviewer-гейта #3 этапа 1 (15.12.2026) — minor

1. `docker-compose.yml`: `MEDIA_LIBRARY_ROOT` не читается backend —
   убрать переменную или автоматически регистрировать `/media` как
   стартовую папку медиатеки при старте.
2. `LibraryUploadService`: для загрузки субтитров `Location` указывает
   на `/api/library/folders`; возвращать
   `/api/library/files/{videoFileId}/subtitles` или id дорожки.
3. `LibraryUploadService`: имя временного файла фиксировано
   (`<name>.part`) — при одновременной загрузке одного имени возможна
   гонка; использовать `Files.createTempFile`.
4. `MediaScannerTest`: единичный флейк очистки `@TempDir` на Windows
   (транзиентная блокировка ОС/антивируса); при повторении —
   `CleanupMode.NEVER` локально или retry-очистка.

## Отложено в этапы 2–3 (осознанно)

- Проверка владельца субтитров (`created_by`) и backfill — этап 3
  (аккаунты). PRD 1.3.
- Привязка файлов к TMDB (`suggestions`/`match`) — этап 2.
- Компонентные тесты `LibraryFileList`, управление папками из UI.
