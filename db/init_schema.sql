-- EnSub Day-0: сознательно пустая инициализация.
-- Реальная схема (PRD §6) создаётся и версионируется Flyway-миграциями
-- из backend (см. rules/database.md). Этот файл остаётся no-op, чтобы
-- docker-entrypoint-initdb.d не создавал таблицы в обход миграций.
SET lock_timeout = '2s';
SET statement_timeout = '30s';
