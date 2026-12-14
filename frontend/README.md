# EnSub — Frontend

React + TypeScript + Vite. Маршрут `/player` — локальный видеоплеер с двойными
интерактивными субтитрами (EN/RU, SRT/VTT).

## Команды

```bash
npm install
npm run dev      # dev-сервер Vite (прокси /api и /healthz → localhost:8080)
npm run build    # строгая проверка типов (tsc -b) + production-сборка
npm run lint     # tsc -b + oxlint
npm run preview  # предпросмотр production-сборки
```

## Структура `src/`

- `app/` — провайдеры (TanStack Query зарезервирован для серверного состояния).
- `pages/` — страница плеера.
- `components/player/` — видео, оверлей субтитров, карточка слова, настройки.
- `features/subtitles/` — парсер SRT/VTT, токенизация, поиск активной cue.
- `features/player/` — подписка на активную cue элемента `<video>`.
- `stores/` — Zustand-хранилище настроек субтитров (localStorage).
