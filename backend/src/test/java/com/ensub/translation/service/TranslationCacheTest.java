package com.ensub.translation.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class TranslationCacheTest {

    private final AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-18T10:00:00Z"));

    private final Clock clock = new Clock() {
        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now.get();
        }
    };

    @Test
    void returnsValueUntilTtlExpires() {
        TranslationCache cache = new TranslationCache(Duration.ofHours(24), clock, 100);

        cache.put("phrase", "en", "ru", "hello", "", "привет");

        assertThat(cache.get("phrase", "en", "ru", "hello", "")).contains("привет");

        now.updateAndGet(t -> t.plus(Duration.ofHours(23)));
        assertThat(cache.get("phrase", "en", "ru", "hello", "")).contains("привет");

        now.updateAndGet(t -> t.plus(Duration.ofHours(2)));
        assertThat(cache.get("phrase", "en", "ru", "hello", "")).isEmpty();
    }

    @Test
    void separatesKeysByLanguageTextAndContextHash() {
        TranslationCache cache = new TranslationCache(Duration.ofHours(24), clock, 100);

        cache.put("phrase", "en", "ru", "hello", "ctx1", "привет");

        assertThat(cache.get("phrase", "en", "ru", "hello", "ctx1")).contains("привет");
        assertThat(cache.get("phrase", "en", "ru", "hello", "ctx2")).isEmpty();
        assertThat(cache.get("phrase", "en", "de", "hello", "ctx1")).isEmpty();
        assertThat(cache.get("word", "en", "ru", "hello", "ctx1")).isEmpty();
    }

    @Test
    void evictsExpiredEntriesWhenFull() {
        TranslationCache cache = new TranslationCache(Duration.ofHours(1), clock, 2);

        cache.put("phrase", "en", "ru", "a", "", "1");
        cache.put("phrase", "en", "ru", "b", "", "2");
        now.updateAndGet(t -> t.plus(Duration.ofHours(2)));
        cache.put("phrase", "en", "ru", "c", "", "3");

        assertThat(cache.size()).isEqualTo(1);
        assertThat(cache.get("phrase", "en", "ru", "c", "")).contains("3");
    }
}
