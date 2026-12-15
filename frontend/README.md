# EnSub — Frontend

React + TypeScript + Vite, Vidstack Player (UI плеера), Tailwind CSS v4 +
shadcn/ui (тёмная тема). Маршрут `/player` — видеоплеер с двойными
интерактивными субтитрами (EN/RU, SRT/VTT).

## Источники видео

На странице `/player` переключатель «Локальный файл» / «Медиатека»:

- **Локальный файл** — выбор файла через `<input type="file">` (object URL,
  без отправки на сервер).
- **Медиатека** — список файлов из `GET /api/library/files?page=&size=`
  (TanStack Query: загрузка, пустая медиатека, ошибка недоступности backend).
  Воспроизведение идёт напрямую по `GET /api/library/files/{fileId}/stream`
  (Range-запросы выполняет браузер). При выборе файла автоматически
  запрашиваются дорожки `GET /api/library/files/{fileId}/subtitles`, группируются
  по `languageCode`, и для `en`/`ru` загружается WebVTT через
  `GET /api/subtitles/{trackId}/content`.

Ручная загрузка субтитров (`.srt` / `.vtt`) для EN и RU доступна в обоих режимах
и имеет приоритет над автозагруженными дорожками, если пользователь выбрал свой
файл до завершения запроса к backend.

## Кодировка субтитров

Поддерживаются входные файлы только в **UTF-8** (с BOM и без) и **UTF-16**
(LE/BE, с BOM или с характерным чередованием NUL-байтов). Файлы в других
кодировках (например, Windows-1251) отклоняются с понятной ошибкой — проверка
выполняется строгим UTF-8-декодером и по наличию символа замены `U+FFFD`
(``) или NUL-байтов в декодированном тексте.

## Команды

```bash
npm install
npm run dev      # dev-сервер Vite (прокси /api и /healthz → localhost:8080)
npm run build    # строгая проверка типов (tsc -b) + production-сборка
npm run lint     # tsc -b + oxlint
npm test         # Vitest: парсер SRT/VTT, кодировки, токенизация, cue, store
npm run preview  # предпросмотр production-сборки
```

## Структура `src/`

- `app/` — `queryClient` TanStack Query для серверного состояния.
- `components/ui/` — компоненты shadcn/ui (Radix UI + Tailwind, `cn()` из пакета `cn`).
- `components/player/` — Vidstack-плеер, список медиатеки, оверлей субтитров,
  карточка слова (shadcn Dialog), настройки.
- `pages/` — страница плеера.
- `features/library/` — API-клиент медиатеки, типы DTO, группировка дорожек.
- `features/subtitles/` — декодер UTF-8/UTF-16, парсер SRT/VTT, токенизация,
  поиск активной cue.
- `features/player/` — подписка на активную cue через store Vidstack
  (`MediaPlayerInstance`) и формирование `VideoSrc`.
- `stores/` — Zustand-хранилище настроек субтитров (localStorage).
