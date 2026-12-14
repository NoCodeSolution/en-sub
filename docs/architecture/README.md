# Архитектурный анализ EnSub (stack-architect)

Прогон скилла `stack-architect` (ciago-labs) от 13.12.2026 по ограничениям
из [PRD.md](../../PRD.md) (личный инструмент, en→ru субтитры, Docker Compose).

## Входные ограничения

[ensub-constraints.json](ensub-constraints.json): 5 конкурентных
пользователей (запас на бету), 5 RPS, 90:10 read/write, 5 ГБ данных,
p95 ≤ 150 мс, бюджет $15/мес, команда 1 человек, low ops.

## Результаты прогона

| Шаг | Отчёт | Итог |
|---|---|---|
| 1. Валидация ограничений | [report-1-requirements.json](report-1-requirements.json) | ok, 18 ограничений нормализованы |
| 2. Расчёт нагрузки | [report-2-workload.json](report-2-workload.json) | пик 15 RPS, 39 DB IOPS, ~222 ГБ/мес egress |
| 3. Сайзинг | [report-3-sizing.json](report-3-sizing.json) | app: 2 vCPU / 4 GiB; DB: 2 vCPU / 8 GiB; 23 ГБ NVMe на год 1 |
| 4. Стоимость | [report-4-costs.json](report-4-costs.json) | warning: в $15/мес не влезает ни один облачный вариант (дешевле всех AWS single EC2 — $49.06) |
| 5. Выбор стека | [report-5-stack.json](report-5-stack.json) | см. override ниже |
| Blueprint | [blueprint.md](blueprint.md) | полный текст с ADR |

## Выводы для EnSub

1. **Мощности минимальны.** Даже с запасом на бету нагрузка крошечная:
   одной машины уровня 2 vCPU / 4–8 GiB достаточно для app + PostgreSQL +
   LibreTranslate. Это подтверждает решение PRD о локальном
   развёртывании (Docker Compose на машине владельца, $0/мес).
2. **Облако не нужно.** При переходе к закрытой бете самый дешёвый
   верифицированный вариант из каталога скилла — $49/мес (AWS single
   EC2). На практике хватит VPS уровня Hetzner Cloud CX32 (~€8/мес,
   вне верифицированного каталога — цену перепроверить при миграции).
3. **Архитектура без излишеств.** In-process кэш, очередь на
   `SKIP LOCKED` в PostgreSQL, stateless JWT — совпадает с PRD
   (Redis не нужен).

## Рантайм — Java 21 + Spring Boot (скилл адаптирован)

Рантайм EnSub зафиксирован в PRD §13: **Java 21 + Spring Boot
(модульный монолит)**. Изначально `stack-architect` генерировал
скаффолды только для Go / Rust / Node.js / Python — 13.12.2026 скилл
(локальная проектная копия, v1.1.0) адаптирован: добавлен пятый рантайм
**Java 21 + Spring Boot 3** (Maven, multi-stage Dockerfile на
`eclipse-temurin`, healthcheck, CI). Для constraints EnSub селектор
теперь честно выбирает `java`, и Day-0 каркас генерируется под
Spring Boot (проверено: 18 файлов, валидация ok).

Остающиеся override'ы к генерации скилла:

- reverse proxy — по PRD используется **Nginx**, а не Caddy из шаблона;
- пакет и имя приложения в каркасе (`com.example.day0`) при генерации
  заменяются на реальные для EnSub.

Остальные слои (PostgreSQL 16, in-process cache, очередь на
SKIP LOCKED, stateless JWT в HttpOnly cookie, Docker Compose,
S3-совместимое хранилище как перспектива) — совпадают с PRD и
принимаются.

## Day-0 каркас (13.12.2026)

Сгенерирован адаптированным скиллом и разложен по структуре проекта:
`backend/` (Spring Boot 3.5.16, Java 21, пакет `com.ensub`, Maven
Wrapper), корневой `docker-compose.yml` (nginx + backend + postgres),
`config/nginx/nginx.conf`, `db/init_schema.sql` (no-op — схема будет
создана Flyway), `docs/RUNBOOK.md`, `docs/DEPLOYMENT.md`,
`.github/workflows/ci.yml`, ADR в `docs/architecture/adr/`.

Проверено end-to-end на Windows: `./mvnw -o -B package` собирает
`target/app.jar`, приложение стартует и отвечает
`{"service":"ensub-backend","status":"ok"}` на `/healthz` и `/readyz`.

Отличия от шаблона скилла: Spring Boot поднят с 3.4.1 до **3.5.16**
(версия, доступная в локальном `~/.m2/repository` — на машине
разработчика у JDK нет доверия к корпоративному CA, поэтому сборка
офлайн, `-o`); Caddy заменён на Nginx (ADR-003); имена БД `ensub`;
generic-схема (`accounts`, `background_jobs`) заменена no-op заглушкой
под будущие Flyway-миграции.
