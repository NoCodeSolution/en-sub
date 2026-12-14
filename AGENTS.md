# AGENTS.md — EnSub

Онлайн-кинотеатр с интерактивными субтитрами и словарём для изучения
английского. Основной документ: [PRD.md](PRD.md). Архитектурный анализ:
[docs/architecture/](docs/architecture/README.md).

## Стек (зафиксирован, PRD §13)

- **Backend:** Java 21 + Spring Boot, модульный монолит (модули `user`,
  `catalog`, `media`, `subtitle`, `dictionary`, `viewing`, `favorites`),
  Spring Web / Security / Data JPA, Flyway.
- **Frontend:** React + TypeScript + Vite, React Router, TanStack Query,
  Zustand, **Vidstack Player** (UI плеера), **Tailwind CSS + shadcn/ui**
  (стилизация сайта), hls.js при необходимости.
- **Хранение:** PostgreSQL 16; файлы субтитров — в файловой системе;
  медиатека — локальные папки, раздача backend'ом (Range).
- **Инфраструктура:** Docker Compose, Nginx, LibreTranslate/Argos
  (self-hosted), GitHub Actions.

## Оркестрация работы

Работа делится между **тремя сабагентами**, которыми управляет основной
оркестратор. Полный регламент: [rules/orchestration.md](rules/orchestration.md).

| Сабагент | Зона ответственности |
|---|---|
| **backend** | `backend/` — модули Spring Boot, миграции Flyway, REST API, интеграции (TMDB, OpenSubtitles, LibreTranslate) |
| **frontend** | `frontend/` — React-приложение: плеер, субтитры, словарь, каталог, профиль |
| **reviewer** | Ревью изменений: соответствие PRD и спеке, стандарты, безопасность, правила миграций. Код не правит — возвращает findings |

Кратко:

- Оркестратор декомпозирует работу на задачи с критериями приёмки,
  делегирует их backend/frontend сабагентам, интегрирует результат.
- Backend и frontend работают в непересекающихся директориях
  (`backend/`, `frontend/`); контракт API заранее фиксируется
  (PRD §8 — отправная точка).
- Перед завершением каждой задачи изменения проходят reviewer-гейт.
- Оркестратор не пишет код сам, если задачу можно делегировать.

## Правила проекта

- [rules/database.md](rules/database.md) — **любое изменение базы после
  первого настоящего пользователя: делай это миграцией, не пересоздавай
  таблицы, старые данные сохрани, добавь откат.**
- [rules/orchestration.md](rules/orchestration.md) — регламент
  оркестратора и трёх сабагентов.
- [rules/git-workflow.md](rules/git-workflow.md) — **разработка в
  feature-ветках, интеграция rebase'ом на main; прямых коммитов в main
  нет; push на удалённый — только по команде пользователя.**

## Структура репозитория

```text
backend/              Spring Boot модульный монолит (Day-0: healthcheck, Maven Wrapper)
frontend/             React + Vite (не создан — этап 1)
config/nginx/         edge-proxy конфигурация
db/                   init_schema.sql (no-op; схема — Flyway, rules/database.md)
docs/                 PRD, архитектура (docs/architecture/), RUNBOOK, DEPLOYMENT
rules/                правила проекта
docker-compose.yml    Day-0 инфраструктура (nginx + backend + postgres)
PRD.md                продуктовые требования (v1.1, согласовано)
```

## Сборка и запуск

- Типовые операции — **только через скрипты** [scripts/](scripts/README.md)
  (вызов короткий, вывод лаконичный): `scripts/build-backend.sh`,
  `scripts/package-backend.sh`, `scripts/run-backend.sh`,
  `scripts/stop-backend.sh`, `scripts/skill-test.sh`,
  `scripts/status.sh`, `scripts/arch-report.sh`,
  `scripts/db-init-local.sh`, `scripts/backup-db.sh`.
  Новая часто используемая команда сначала становится скриптом.
- Корпоративный MITM (`NBKI-Root-CA-2032`) импортирован в
  `~/.m2/ensub-truststore.jks`; скрипты сборки сами выставляют
  `MAVEN_OPTS` с этим truststore. Без truststore JDK не доверяет
  repo.maven.apache.org (PKIX). Если truststore утерян — пересоздать:
  экспортировать NBKI-Root-CA-2032 из Windows Cert:\LocalMachine\Root
  и nbki.msk из цепочки `openssl s_client`, импортировать keytool'ом.
- PostgreSQL 16 установлен локально (служба `postgresql-x64-16`,
  localhost:5432) — для разработки Docker не обязателен. `psql`:
  `C:\Program Files\PostgreSQL\16\bin\psql.exe`.
- Docker отсутствует: compose-стек (nginx + backend + postgres)
  запускается после установки Docker Desktop
  (`scripts/compose-up.sh`).

## Контекст и правила

- Корневой AGENTS.md (этот файл) агент читает автоматически в начале
  сессии. Он держится коротким: стек, оркестрация, указатели.
- Файлы в `rules/`, `docs/`, `PRD.md` автоматически НЕ загружаются —
  агент открывает их по необходимости. Оркестратор при постановке
  задачи сабагенту **обязан** явно назвать файлы правил, которыми тот
  руководствуется (например, задача с миграцией → `rules/database.md`;
  ревью → чек-лист из `rules/orchestration.md`).
- Перед изменением схемы БД — сначала прочитать
  [rules/database.md](rules/database.md).
