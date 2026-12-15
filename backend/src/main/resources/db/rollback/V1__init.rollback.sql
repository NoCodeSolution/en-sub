-- Откат V1__init.sql: удаляет все таблицы начальной схемы в обратном порядке зависимостей
-- (учитывает FK subtitle_tracks -> media_source_items -> library_folders).
-- Разрушает данные V1; без CASCADE, чтобы не задеть объекты более поздних миграций.

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

DROP TABLE IF EXISTS user_favorites;
DROP TABLE IF EXISTS watch_progress;
DROP TABLE IF EXISTS watch_history;
DROP TABLE IF EXISTS word_contexts;
DROP TABLE IF EXISTS word_translations;
DROP TABLE IF EXISTS user_words;
DROP TABLE IF EXISTS subtitle_tracks;
DROP TABLE IF EXISTS media_source_items;
DROP TABLE IF EXISTS library_folders;
DROP TABLE IF EXISTS media_sources;
DROP TABLE IF EXISTS episodes;
DROP TABLE IF EXISTS seasons;
DROP TABLE IF EXISTS media_items;
DROP TABLE IF EXISTS user_provider_accounts;
DROP TABLE IF EXISTS user_settings;
DROP TABLE IF EXISTS users;
