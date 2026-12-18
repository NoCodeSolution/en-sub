package com.ensub.translation.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.ensub.translation.api.dto.PhraseTranslationResponse;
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

        cache.putPhrase("en", "ru", "hello", new PhraseTranslationResponse("привет", "p"));

        assertThat(cache.getPhrase("en", "ru", "hello")).contains(new PhraseTranslationResponse("привет", "p"));

        now.updateAndGet(t -> t.plus(Duration.ofHours(23)));
        assertThat(cache.getPhrase("en", "ru", "hello")).isPresent();

        now.updateAndGet(t -> t.plus(Duration.ofHours(2)));
        assertThat(cache.getPhrase("en", "ru", "hello")).isEmpty();
    }

    @Test
    void separatesKeysByKindLanguageAndTextWithoutContext() {
        TranslationCache cache = new TranslationCache(Duration.ofHours(24), clock, 100);

        cache.putPhrase("en", "ru", "hello", new PhraseTranslationResponse("привет", "p"));

        assertThat(cache.getPhrase("en", "ru", "hello")).isPresent();
        assertThat(cache.getPhrase("en", "de", "hello")).isEmpty();
        assertThat(cache.getPhrase("ru", "en", "hello")).isEmpty();
        assertThat(cache.getWordTranslation("en", "ru", "hello")).isEmpty();
        assertThat(cache.getSentence("en", "ru", "hello")).isEmpty();
    }

    @Test
    void evictsExpiredEntriesWhenFull() {
        TranslationCache cache = new TranslationCache(Duration.ofHours(1), clock, 3);

        cache.putPhrase("en", "ru", "a", new PhraseTranslationResponse("1", "p"));
        cache.putPhrase("en", "ru", "b", new PhraseTranslationResponse("2", "p"));
        now.updateAndGet(t -> t.plus(Duration.ofHours(2)));
        cache.putPhrase("en", "ru", "c", new PhraseTranslationResponse("3", "p"));

        assertThat(cache.getPhrase("en", "ru", "a")).isEmpty();
        assertThat(cache.getPhrase("en", "ru", "c")).isPresent();
    }

    @Test
    void evictsOnlyTwentyPercentOldestWhenFullWithNonExpiredEntries() {
        int maxEntries = 10;
        TranslationCache cache = new TranslationCache(Duration.ofHours(24), clock, maxEntries);

        for (int i = 0; i < maxEntries; i++) {
            now.updateAndGet(t -> t.plusSeconds(1));
            cache.putPhrase("en", "ru", "key-" + i, new PhraseTranslationResponse("val-" + i, "p"));
        }
        now.updateAndGet(t -> t.plusSeconds(1));
        cache.putPhrase("en", "ru", "key-10", new PhraseTranslationResponse("val-10", "p"));

        assertThat(cache.size()).isEqualTo(9);
        assertThat(cache.getPhrase("en", "ru", "key-0")).isEmpty();
        assertThat(cache.getPhrase("en", "ru", "key-1")).isEmpty();
        for (int i = 2; i <= 10; i++) {
            assertThat(cache.getPhrase("en", "ru", "key-" + i)).isPresent();
        }
    }
}
