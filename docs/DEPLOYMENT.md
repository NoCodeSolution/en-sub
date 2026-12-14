# EnSub — Deployment (Day-0)

## Локальный запуск

```bash
cp .env.example .env
# Заполнить секрет для POSTGRES (файл /run/secrets/pg_auth в контейнере;
# для локального запуска допустимо заменить *_FILE на переменную с паролем)
docker compose up -d --build
# Проверка:
curl http://localhost/healthz   # {"status":"ok","service":"ensub-backend"}
```

Сервисы: `nginx` (порт 80) → `backend` (Spring Boot, 8080) →
`postgres` (16, volume `pg_data`).

## Сборка backend без Docker

```bash
cd backend
./mvnw -q -B compile        # Windows: mvnw.cmd
./mvnw spring-boot:run      # нужна поднятая PostgreSQL
```

Maven не требуется: используется Maven Wrapper (`backend/mvnw`).

## Миграции БД

Схема создаётся Flyway-миграциями backend (этап 1). Файл
`db/init_schema.sql` — намеренный no-op. Правила изменений БД —
`rules/database.md`.

## CI

GitHub Actions (`.github/workflows/ci.yml`): сборка backend через
Maven Wrapper на Temurin 21.
