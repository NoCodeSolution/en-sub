# EnSub — Frontend

React + TypeScript + Vite, **дизайн-система Violet Cinema v11.1** (тёмная фиолетовая
тема, sidebar + topbar, ambient linework, plasma-orb, route transitions, custom
selects, toasts), Vidstack Player, Tailwind CSS v4 + shadcn/ui (shadcn-токены
переопределены в фиолетовую палитру).

## Маршруты

- `/` — Home (витрина прототипа с бейджами «Этап 2 · Демо»; «Watch now», «Details»
  и карточки ведут на `/library` с реальными данными).
- `/discover` — Discover: жанровые фильтры на React state, счётчик «N titles found»,
  сортировка. Поиск работает из топбара (ввод фильтрует вживую через `?q=`, Enter
  с другой страницы ведёт на `/discover?q=…`).
- `/series` — Series (витрина сериалов и демо-гид по эпизодам, выбор сезона через
  кастомный `VioletSelect`).
- `/library` — My Library с реальными файлами из `GET /api/library/files`.
  Выбор карточки открывает `/player?fileId=N` с плавным переходом. Состояния загрузки
  (plasma-orb), пустой медиатеки и недоступности backend обрабатываются на странице.
- `/movie` — карточка фильма (демо Interstellar, «My List» disabled с тултипом «Этап 4»).
- `/player` — реальный плеер EnSub (Vidstack + двойные интерактивные субтитры
  EN/RU, карточка слова на shadcn Dialog, автопауза, повтор реплики R/К,
  настройки в Zustand + localStorage). Поддерживает «Локальный файл» и «Медиатека»,
  синхронный `?fileId=N` (с разделением ошибки сети и «не найден»), plasma-orb на
  старте загрузки (reveal 1.35s как `playerOverlayOut`) и компактный неблокирующий
  индикатор (`pointer-events: none`) при буферизации уже играющего видео.
- `/settings` — Preferences: размер и семейство шрифта, цвет текста, фон
  (тогл/цвет/прозрачность), положение, автопауза, видимость и offset дорожек,
  переключатель ambient-фона и живое превью (`CaptionDemo`).
- `/profile` — Profile (демо-профиль, кнопка «Edit profile» показывает toast этапа 3).

## Дизайн-система

- `src/styles/violet.css` — сконсолидированный CSS Violet Cinema v11.1 в одном
  `@layer components` (без дублирующих версий и мёртвых селекторов, с правилами
  `is-leaving`, `pageArrive`/`contentArrive`, `.toast`, `.select-*`, `liquid-lines`
  и plasma-orb).
- `src/components/effects/AmbientBackground.tsx` — SVG `liquid-lines`
  (`line-wide/line-core/line-fine`, фильтры `ambientWideGlow/ambientLineGlow/ambientFineGlow`)
  с параллаксом за курсором; уважает `prefers-reduced-motion` и `document.hidden`.
- `src/components/effects/PlasmaOrb.tsx` — жидкая сфера (`liquidSilhouette`,
  `liquidClipShape`, `liquidGlowShape`, `liquidRimShape`): магнитная деформация
  силуэта к курсору по кадру плеера, ripple от скорости, дыхание. rAF останавливается
  при скрытии оверлея, вне viewport (`IntersectionObserver`), на скрытой вкладке и
  при `prefers-reduced-motion`; фоновое дыхание ~30fps, взаимодействие 60fps; чтение
  `getBoundingClientRect` — только в rAF-тике; `drop-shadow` задаётся в CSS.
- `src/components/layout/AppLayout.tsx` — sidebar/topbar и плавные переходы
  (`is-leaving` на уход, `pageArrive`/`contentArrive` на приход; при
  `prefers-reduced-motion` переход мгновенный).
- `src/components/ui/ToastProvider.tsx` + `toast-context.ts` — React-система тостов
  (`useToast().notify`) на стилях `.toast`/`.show`.
- `src/components/ui/select-control.tsx` — доступный кастомный `VioletSelect`
  (роли `combobox`/`listbox`/`option`, клавиатура ArrowUp/ArrowDown/Home/End/Enter/Escape,
  закрытие по клику вне меню, возврат фокуса на триггер).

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
npm test         # Vitest (50 тестов)
npm run preview  # предпросмотр production-сборки
```
