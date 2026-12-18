# EnSub — Frontend

React + TypeScript + Vite, **дизайн-система Violet Cinema v11.1** (тёмная фиолетовая
тема, sidebar + topbar, ambient linework, plasma-orb), Vidstack Player,
Tailwind CSS v4 + shadcn/ui (shadcn-токены переопределены в фиолетовую палитру).

## Маршруты

- `/` — Home (витрина прототипа, демо-контент этапа 2, карточки ведут в плеер).
- `/discover` — Discover (статичная витрина с фильтром жанров).
- `/series` — Series (витрина сериалов и демо-гид по эпизодам).
- `/library` — My Library с реальными файлами из `GET /api/library/files`.
  Выбор карточки открывает `/player?fileId=N`. Состояния загрузки (plasma-orb),
  пустой медиатеки и недоступности backend обрабатываются на странице.
- `/movie` — карточка фильма (демо Interstellar, этап 2).
- `/player` — реальный плеер EnSub (Vidstack + двойные интерактивные субтитры
  EN/RU, карточка слова на shadcn Dialog, автопауза, повтор реплики R/К,
  настройки в Zustand + localStorage). Поддерживает источники «Локальный файл» и
  «Медиатека», query-параметр `?fileId=N`, plasma-orb поверх при загрузке и
  буферизации, правую панель быстрых настроек и полную панель настроек.
- `/settings` — Preferences: настройки субтитров из стора с живым демо-кадром,
  автопауза, видимость и offset дорожек, переключатель ambient-фона.
- `/profile` — Profile (демо-профиль, аккаунты на этапе 3).

## Дизайн-система

- `src/styles/violet.css` — стили прототипа Violet Cinema v11.1 в `@layer components`
  (токены, sidebar/topbar, panels, hero, shelves, episode cards, subtitle-demo,
  liquid-lines, player-loading, keyframes и `prefers-reduced-motion`).
- `src/index.css` — переопределённые CSS-переменные shadcn/ui под палитру Violet.
- `src/components/effects/AmbientBackground.tsx` — фоновое свечение и линии,
  плавно реагирующие на курсор (отключаются при `prefers-reduced-motion`).
- `src/components/effects/PlasmaOrb.tsx` — жидкая сфера (SVG + деформация силуэта
  к курсору), `PlayerLoadingOverlay.tsx` — лоадер поверх кадра плеера с reveal-анимацией.
- Постеры скопированы в `public/posters/` (без внешних image-хостов и Google Fonts).

## Кодировка субтитров

Поддерживаются входные файлы только в **UTF-8** (с BOM и без) и **UTF-16**
(LE/BE). Файлы в других кодировках (например, Windows-1251) отклоняются с
понятной ошибкой — проверка строгим UTF-8-декодером и по `U+FFFD`/NUL-байтам.

## Команды

```bash
npm install
npm run dev      # dev-сервер Vite (прокси /api и /healthz → localhost:8080)
npm run build    # строгая проверка типов (tsc -b) + production-сборка
npm run lint     # tsc -b + oxlint
npm test         # Vitest: парсер SRT/VTT, кодировки, токены, cue, стор, плеер, сфера
npm run preview  # предпросмотр production-сборки
```
