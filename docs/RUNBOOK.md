# EnSub — Operational Runbook

Локальное развёртывание (Docker Compose). RPO 24ч / RTO 1ч
(из `docs/architecture/ensub-constraints.json`).

## 1. Высокая задержка БД или ожидание блокировок

```sql
SELECT pid, state, wait_event_type, query
FROM pg_stat_activity
WHERE state != 'idle';
-- Отменить зависший запрос:
SELECT pg_cancel_backend(<pid>);
```

## 2. Бэкап и проверка восстановления (RPO 24ч)

```bash
docker compose exec -T postgres pg_dump -U ensub -Fc ensub > backup.dump
pg_restore --list backup.dump   # проверка читаемости
```

Рекомендуется ежедневный бэкап `pg_data` и пользовательских файлов
(субтитры, медиатека) по расписанию ОС.

## 3. Миграции БД

Только Flyway из backend (см. `rules/database.md`): миграцией, без
пересоздания таблиц, с сохранением данных и откатом. Бэкап перед
миграцией обязателен.

## 4. Сервис не отвечает

```bash
docker compose ps
docker compose logs --tail=200 backend
curl -v http://localhost/healthz        # через Nginx
docker compose exec backend wget -qO- http://127.0.0.1:8080/healthz
```

## 5. Переполнение диска

```bash
docker system df
docker compose exec postgres psql -U ensub -d ensub -c \
  "SELECT pg_size_pretty(pg_database_size('ensub'));"
```
