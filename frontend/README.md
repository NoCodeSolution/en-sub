# EnSub — Frontend

React + TypeScript + Vite, Vidstack Player (UI плеера), Tailwind CSS v4 +
shadcn/ui (тёмная тема). Маршрут `/player` — локальный видеоплеер с двойными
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
- `components/ui/` — компоненты shadcn/ui (Radix UI + Tailwind).
- `components/player/` — Vidstack-плеер, оверлей субтитров, карточка слова, настройки.
- `pages/` — страница плеера.
- `features/subtitles/` — парсер SRT/VTT, токенизация, поиск активной cue.
- `features/player/` — подписка на активную cue через store Vidstack (`MediaPlayerInstance`).
- `stores/` — Zustand-хранилище настроек субтитров (localStorage).
- `lib/` — утилиты shadcn/ui.
