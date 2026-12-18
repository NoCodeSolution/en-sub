package com.ensub.translation.service;

import com.ensub.translation.api.dto.PhraseTranslationResponse;
import com.ensub.translation.api.dto.SentenceTranslationResponse;
import com.ensub.translation.provider.DictionaryEntry;
import com.ensub.translation.provider.TranslationResult;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class TranslationCache {

    private static final int DEFAULT_MAX_ENTRIES = 10_000;

    private final CacheBucket<TranslationResult> words = new CacheBucket<>();
    private final CacheBucket<PhraseTranslationResponse> phrases = new CacheBucket<>();
    private final CacheBucket<SentenceTranslationResponse> sentences = new CacheBucket<>();
    private final CacheBucket<DictionaryValue> dictionary = new CacheBucket<>();

    private final Duration defaultTtl;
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
        this.defaultTtl = ttl;
        this.clock = clock;
        this.maxEntries = maxEntries;
    }

    public Optional<TranslationResult> getWordTranslation(String sourceLang, String targetLang, String normalizedText) {
        return get(words, cacheKey("word", sourceLang, targetLang, normalizedText));
    }

    public void putWordTranslation(String sourceLang, String targetLang, String normalizedText, TranslationResult value) {
        put(words, cacheKey("word", sourceLang, targetLang, normalizedText), value, defaultTtl);
    }

    public Optional<PhraseTranslationResponse> getPhrase(String sourceLang, String targetLang, String normalizedText) {
        return get(phrases, cacheKey("phrase", sourceLang, targetLang, normalizedText));
    }

    public void putPhrase(String sourceLang, String targetLang, String normalizedText, PhraseTranslationResponse value) {
        put(phrases, cacheKey("phrase", sourceLang, targetLang, normalizedText), value, defaultTtl);
    }

    public Optional<SentenceTranslationResponse> getSentence(String sourceLang, String targetLang, String normalizedText) {
        return get(sentences, cacheKey("sentence", sourceLang, targetLang, normalizedText));
    }

    public void putSentence(String sourceLang, String targetLang, String normalizedText, SentenceTranslationResponse value) {
        put(sentences, cacheKey("sentence", sourceLang, targetLang, normalizedText), value, defaultTtl);
    }

    public Optional<DictionaryValue> getDictionary(String normalizedWord) {
        return get(dictionary, cacheKey("dictionary", "en", "", normalizedWord));
    }

    public void putDictionary(String normalizedWord, DictionaryValue value, Duration ttl) {
        put(dictionary, cacheKey("dictionary", "en", "", normalizedWord), value, ttl);
    }

    public Duration defaultTtl() {
        return defaultTtl;
    }

    public int size() {
        return words.size() + phrases.size() + sentences.size() + dictionary.size();
    }

    private <T> Optional<T> get(CacheBucket<T> bucket, String key) {
        return bucket.get(key, clock.instant());
    }

    private <T> void put(CacheBucket<T> bucket, String key, T value, Duration ttl) {
        if (value == null) {
            return;
        }
        if (size() >= maxEntries) {
            evictOverflow();
        }
        Instant now = clock.instant();
        bucket.put(key, value, now, now.plus(ttl));
    }

    private void evictOverflow() {
        Instant now = clock.instant();
        words.evictExpired(now);
        phrases.evictExpired(now);
        sentences.evictExpired(now);
        dictionary.evictExpired(now);
        if (size() < maxEntries) {
            return;
        }

        List<EvictCandidate> candidates = new ArrayList<>();
        words.collectCandidates(candidates);
        phrases.collectCandidates(candidates);
        sentences.collectCandidates(candidates);
        dictionary.collectCandidates(candidates);
        candidates.sort(Comparator.comparing(EvictCandidate::createdAt));

        int toEvict = Math.max(1, (int) Math.ceil(maxEntries * 0.2));
        for (int i = 0; i < Math.min(toEvict, candidates.size()); i++) {
            candidates.get(i).remover().run();
        }
    }

    private static String cacheKey(String kind, String sourceLang, String targetLang, String normalizedText) {
        return kind + '|' + sourceLang + '|' + targetLang + '|' + normalizedText;
    }

    public record DictionaryValue(DictionaryEntry entry, boolean failure) {
        public static DictionaryValue found(DictionaryEntry entry) {
            return new DictionaryValue(entry, false);
        }

        public static DictionaryValue notFound() {
            return new DictionaryValue(null, false);
        }

        public static DictionaryValue failed() {
            return new DictionaryValue(null, true);
        }
    }

    private record CacheEntry<T>(T value, Instant createdAt, Instant expiresAt) {
    }

    private record EvictCandidate(Instant createdAt, Runnable remover) {
    }

    private static final class CacheBucket<T> {
        private final Map<String, CacheEntry<T>> map = new ConcurrentHashMap<>();

        Optional<T> get(String key, Instant now) {
            CacheEntry<T> entry = map.get(key);
            if (entry == null) {
                return Optional.empty();
            }
            if (!now.isBefore(entry.expiresAt())) {
                map.remove(key, entry);
                return Optional.empty();
            }
            return Optional.of(entry.value());
        }

        void put(String key, T value, Instant createdAt, Instant expiresAt) {
            map.put(key, new CacheEntry<>(value, createdAt, expiresAt));
        }

        int size() {
            return map.size();
        }

        void evictExpired(Instant now) {
            map.entrySet().removeIf(e -> !now.isBefore(e.getValue().expiresAt()));
        }

        void collectCandidates(List<EvictCandidate> sink) {
            for (Map.Entry<String, CacheEntry<T>> entry : map.entrySet()) {
                String key = entry.getKey();
                sink.add(new EvictCandidate(entry.getValue().createdAt(), () -> map.remove(key)));
            }
        }
    }
}
