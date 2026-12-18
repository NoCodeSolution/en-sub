package com.ensub.translation.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class TranslationCache {

    private static final int DEFAULT_MAX_ENTRIES = 10_000;

    private final Map<String, CacheEntry> entries = new ConcurrentHashMap<>();
    private final Duration ttl;
    private final Clock clock;
    private final int maxEntries;

    @Autowired
    public TranslationCache(@Value("${ensub.translation.cache-ttl:PT24H}") String ttl) {
        this(Duration.parse(ttl), Clock.systemUTC(), DEFAULT_MAX_ENTRIES);
    }

    public TranslationCache(Duration ttl) {
        this(ttl, Clock.systemUTC(), DEFAULT_MAX_ENTRIES);
    }

    public TranslationCache(Duration ttl, Clock clock, int maxEntries) {
        this.ttl = ttl;
        this.clock = clock;
        this.maxEntries = maxEntries;
    }

    public Optional<Object> get(String kind, String sourceLang, String targetLang, String normalizedText, String contextHash) {
        String key = key(kind, sourceLang, targetLang, normalizedText, contextHash);
        CacheEntry entry = entries.get(key);
        if (entry == null) {
            return Optional.empty();
        }
        if (!clock.instant().isBefore(entry.expiresAt())) {
            entries.remove(key, entry);
            return Optional.empty();
        }
        return Optional.of(entry.value());
    }

    public void put(String kind, String sourceLang, String targetLang, String normalizedText, String contextHash, Object value) {
        if (value == null) {
            return;
        }
        if (entries.size() >= maxEntries) {
            evictExpired();
        }
        entries.put(
                key(kind, sourceLang, targetLang, normalizedText, contextHash),
                new CacheEntry(value, clock.instant().plus(ttl)));
    }

    public int size() {
        return entries.size();
    }

    private void evictExpired() {
        Instant now = clock.instant();
        entries.entrySet().removeIf(e -> !now.isBefore(e.getValue().expiresAt()));
        if (entries.size() >= maxEntries) {
            entries.clear();
        }
    }

    private static String key(String kind, String sourceLang, String targetLang, String normalizedText, String contextHash) {
        return kind + '|' + sourceLang + '|' + targetLang + '|' + contextHash + '|' + normalizedText;
    }

    private record CacheEntry(Object value, Instant expiresAt) {
    }
}
