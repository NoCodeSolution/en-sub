-- EnSub: начальная схема БД (PRD §6–§7, PostgreSQL 16).
-- Откат: db/rollback/V1__init.rollback.sql

SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(320) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_users_email UNIQUE (email)
);

CREATE TABLE user_settings (
    user_id BIGINT PRIMARY KEY,
    settings JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_user_settings_user_id FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE user_provider_accounts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    provider_code VARCHAR(50) NOT NULL,
    credentials JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_user_provider_accounts_user_id FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_user_provider_accounts_user_provider UNIQUE (user_id, provider_code)
);

CREATE TABLE media_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    media_type VARCHAR(20) NOT NULL,
    title VARCHAR(500) NOT NULL,
    original_title VARCHAR(500),
    description TEXT,
    release_year SMALLINT,
    poster_url TEXT,
    metadata_provider VARCHAR(50),
    external_id VARCHAR(150),
    synced_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_media_items_provider_external_id
    ON media_items (metadata_provider, external_id)
    WHERE metadata_provider IS NOT NULL AND external_id IS NOT NULL;

CREATE TABLE seasons (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    media_item_id BIGINT NOT NULL,
    season_number INTEGER NOT NULL,
    title VARCHAR(500),
    CONSTRAINT fk_seasons_media_item_id FOREIGN KEY (media_item_id)
        REFERENCES media_items (id) ON DELETE CASCADE,
    CONSTRAINT uq_seasons_media_item_season_number UNIQUE (media_item_id, season_number)
);

CREATE TABLE episodes (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    season_id BIGINT NOT NULL,
    episode_number INTEGER NOT NULL,
    title VARCHAR(500),
    description TEXT,
    duration_seconds INTEGER,
    external_id VARCHAR(150),
    CONSTRAINT fk_episodes_season_id FOREIGN KEY (season_id)
        REFERENCES seasons (id) ON DELETE CASCADE,
    CONSTRAINT uq_episodes_season_episode_number UNIQUE (season_id, episode_number)
);

CREATE TABLE media_sources (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(150) NOT NULL,
    source_type VARCHAR(30) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    CONSTRAINT uq_media_sources_code UNIQUE (code)
);

CREATE TABLE library_folders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    media_source_id BIGINT NOT NULL,
    path TEXT NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_scanned_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_library_folders_media_source_id FOREIGN KEY (media_source_id)
        REFERENCES media_sources (id) ON DELETE CASCADE,
    CONSTRAINT uq_library_folders_media_source_path UNIQUE (media_source_id, path)
);

CREATE TABLE media_source_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    media_source_id BIGINT NOT NULL,
    library_folder_id BIGINT NOT NULL,
    media_item_id BIGINT,
    episode_id BIGINT,
    external_id VARCHAR(255),
    external_url TEXT,
    local_path TEXT,
    file_size BIGINT,
    file_modified_at TIMESTAMPTZ,
    match_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_media_source_items_media_source_id FOREIGN KEY (media_source_id)
        REFERENCES media_sources (id),
    CONSTRAINT fk_media_source_items_library_folder_id FOREIGN KEY (library_folder_id)
        REFERENCES library_folders (id) ON DELETE CASCADE,
    CONSTRAINT fk_media_source_items_media_item_id FOREIGN KEY (media_item_id)
        REFERENCES media_items (id),
    CONSTRAINT fk_media_source_items_episode_id FOREIGN KEY (episode_id)
        REFERENCES episodes (id),
    CONSTRAINT uq_media_source_items_folder_local_path UNIQUE (library_folder_id, local_path),
    CONSTRAINT chk_media_source_items_match_status
        CHECK (match_status IN ('PENDING', 'CONFIRMED', 'REJECTED')),
    CONSTRAINT chk_media_source_items_confirmed_target
        CHECK (match_status <> 'CONFIRMED' OR num_nonnulls(media_item_id, episode_id) = 1)
);

CREATE INDEX idx_media_source_items_media_source_id ON media_source_items (media_source_id);
CREATE INDEX idx_media_source_items_media_item_id ON media_source_items (media_item_id);
CREATE INDEX idx_media_source_items_episode_id ON media_source_items (episode_id);

CREATE TABLE subtitle_tracks (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    media_item_id BIGINT,
    episode_id BIGINT,
    media_source_item_id BIGINT,
    language_code VARCHAR(10) NOT NULL,
    label VARCHAR(150),
    format VARCHAR(10) NOT NULL,
    storage_key TEXT NOT NULL,
    original_filename VARCHAR(500),
    source_type VARCHAR(30) NOT NULL,
    provider VARCHAR(50),
    checksum VARCHAR(128),
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_by BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_subtitle_tracks_media_item_id FOREIGN KEY (media_item_id)
        REFERENCES media_items (id),
    CONSTRAINT fk_subtitle_tracks_episode_id FOREIGN KEY (episode_id)
        REFERENCES episodes (id),
    CONSTRAINT fk_subtitle_tracks_media_source_item_id FOREIGN KEY (media_source_item_id)
        REFERENCES media_source_items (id) ON DELETE CASCADE,
    CONSTRAINT fk_subtitle_tracks_created_by FOREIGN KEY (created_by)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT chk_subtitle_tracks_single_target
        CHECK (num_nonnulls(media_item_id, episode_id, media_source_item_id) = 1)
);

CREATE INDEX idx_subtitle_tracks_media_item_id ON subtitle_tracks (media_item_id);
CREATE INDEX idx_subtitle_tracks_episode_id ON subtitle_tracks (episode_id);
CREATE INDEX idx_subtitle_tracks_media_source_item_id ON subtitle_tracks (media_source_item_id);
CREATE INDEX idx_subtitle_tracks_created_by ON subtitle_tracks (created_by);

CREATE TABLE user_words (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    entry_type VARCHAR(20) NOT NULL,
    original_text VARCHAR(500) NOT NULL,
    normalized_text VARCHAR(500) NOT NULL,
    lemma VARCHAR(255),
    transcription VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_user_words_user_id FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_user_words_user_entry_normalized UNIQUE (user_id, entry_type, normalized_text)
);

CREATE TABLE word_translations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_word_id BIGINT NOT NULL,
    language_code VARCHAR(10) NOT NULL,
    translation TEXT NOT NULL,
    definition TEXT,
    part_of_speech VARCHAR(50),
    provider VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_word_translations_user_word_id FOREIGN KEY (user_word_id)
        REFERENCES user_words (id) ON DELETE CASCADE
);

CREATE INDEX idx_word_translations_user_word_id ON word_translations (user_word_id);

CREATE TABLE word_contexts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_word_id BIGINT NOT NULL,
    media_item_id BIGINT,
    episode_id BIGINT,
    subtitle_track_id BIGINT,
    sentence TEXT NOT NULL,
    translated_sentence TEXT,
    video_position_ms BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_word_contexts_user_word_id FOREIGN KEY (user_word_id)
        REFERENCES user_words (id) ON DELETE CASCADE,
    CONSTRAINT fk_word_contexts_media_item_id FOREIGN KEY (media_item_id)
        REFERENCES media_items (id) ON DELETE SET NULL,
    CONSTRAINT fk_word_contexts_episode_id FOREIGN KEY (episode_id)
        REFERENCES episodes (id) ON DELETE SET NULL,
    CONSTRAINT fk_word_contexts_subtitle_track_id FOREIGN KEY (subtitle_track_id)
        REFERENCES subtitle_tracks (id) ON DELETE SET NULL
);

CREATE INDEX idx_word_contexts_user_word_id ON word_contexts (user_word_id);
CREATE INDEX idx_word_contexts_media_item_id ON word_contexts (media_item_id);
CREATE INDEX idx_word_contexts_episode_id ON word_contexts (episode_id);
CREATE INDEX idx_word_contexts_subtitle_track_id ON word_contexts (subtitle_track_id);

CREATE TABLE watch_history (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    media_item_id BIGINT,
    episode_id BIGINT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    watched_seconds INTEGER NOT NULL DEFAULT 0,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_watch_history_user_id FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_watch_history_media_item_id FOREIGN KEY (media_item_id)
        REFERENCES media_items (id),
    CONSTRAINT fk_watch_history_episode_id FOREIGN KEY (episode_id)
        REFERENCES episodes (id),
    CONSTRAINT chk_watch_history_single_target
        CHECK (num_nonnulls(media_item_id, episode_id) = 1)
);

CREATE INDEX idx_watch_history_user_id ON watch_history (user_id);
CREATE INDEX idx_watch_history_media_item_id ON watch_history (media_item_id);
CREATE INDEX idx_watch_history_episode_id ON watch_history (episode_id);

CREATE TABLE watch_progress (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    media_item_id BIGINT,
    episode_id BIGINT,
    position_seconds NUMERIC(12,3) NOT NULL DEFAULT 0,
    duration_seconds NUMERIC(12,3),
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_watch_progress_user_id FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_watch_progress_media_item_id FOREIGN KEY (media_item_id)
        REFERENCES media_items (id),
    CONSTRAINT fk_watch_progress_episode_id FOREIGN KEY (episode_id)
        REFERENCES episodes (id),
    CONSTRAINT chk_watch_progress_single_target
        CHECK (num_nonnulls(media_item_id, episode_id) = 1)
);

CREATE UNIQUE INDEX uq_watch_progress_user_media_item
    ON watch_progress (user_id, media_item_id)
    WHERE media_item_id IS NOT NULL;

CREATE UNIQUE INDEX uq_watch_progress_user_episode
    ON watch_progress (user_id, episode_id)
    WHERE episode_id IS NOT NULL;

CREATE INDEX idx_watch_progress_user_id ON watch_progress (user_id);
CREATE INDEX idx_watch_progress_media_item_id ON watch_progress (media_item_id);
CREATE INDEX idx_watch_progress_episode_id ON watch_progress (episode_id);

CREATE TABLE user_favorites (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    media_item_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_user_favorites_user_id FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_user_favorites_media_item_id FOREIGN KEY (media_item_id)
        REFERENCES media_items (id) ON DELETE CASCADE,
    CONSTRAINT uq_user_favorites_user_media_item UNIQUE (user_id, media_item_id)
);

CREATE INDEX idx_user_favorites_media_item_id ON user_favorites (media_item_id);
