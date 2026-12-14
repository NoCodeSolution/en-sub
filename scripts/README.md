# scripts/ — типовые операции проекта

Агент и разработчик используют эти скрипты вместо ручного сочинения
команд: вызов короткий, вывод лаконичный (OK/FAIL + хвост лога при
ошибке). Все скрипты — bash (Git Bash на Windows), запуск из корня
репозитория.

| Скрипт | Что делает |
|---|---|
| `scripts/status.sh` | Статус окружения: java, PostgreSQL, docker, сборка, запущенный backend |
| `scripts/build-backend.sh` | Компиляция backend (офлайн, `-o`) |
| `scripts/package-backend.sh` | Сборка `backend/target/app.jar` |
| `scripts/run-backend.sh` | Фоновый запуск backend + проверка `/healthz` |
| `scripts/stop-backend.sh` | Остановка backend |
| `scripts/skill-test.sh` | Тесты скилла stack-architect |
| `scripts/arch-report.sh` | Перегенерация архитектурных отчётов в `docs/architecture/` |
| `scripts/db-init-local.sh` | Создать роль и БД `ensub` в локальном PostgreSQL 16 (нужен `PGPASSWORD` postgres) |
| `scripts/backup-db.sh` | `pg_dump` БД ensub в `backups/` |
| `scripts/compose-up.sh` / `compose-down.sh` | Полный стек через Docker (когда будет Docker Desktop) |

Правила:

- Скрипт делает одну операцию и возвращает ненулевой код при ошибке.
- Успех — одна строка `OK: ...`; ошибка — `FAIL: ...` + последние строки
  лога (полный лог в `/tmp/ensub-*.log`).
- Новая часто используемая команда → сначала становится скриптом сюда,
  потом используется. Не вызывать длинные команды напрямую, если есть
  скрипт.
