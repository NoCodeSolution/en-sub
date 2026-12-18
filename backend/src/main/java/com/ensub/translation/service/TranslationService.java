package com.ensub.translation.service;

import com.ensub.translation.api.dto.PhraseTranslationResponse;
import com.ensub.translation.api.dto.SentenceTranslationResponse;
import com.ensub.translation.api.dto.TranslatePhraseRequest;
import com.ensub.translation.api.dto.TranslateSentenceRequest;
import com.ensub.translation.api.dto.TranslateWordRequest;
import com.ensub.translation.api.dto.WordTranslationResponse;
import com.ensub.translation.exception.ProviderTimeoutException;
import com.ensub.translation.exception.ProviderUnavailableException;
import com.ensub.translation.provider.DictionaryDataProvider;
import com.ensub.translation.provider.DictionaryEntry;
import com.ensub.translation.provider.TranslationProvider;
import com.ensub.translation.provider.TranslationResult;
import java.time.Duration;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class TranslationService {

    private static final Logger log = LoggerFactory.getLogger(TranslationService.class);
    private static final Duration DICTIONARY_NEGATIVE_TTL = Duration.ofMinutes(5);

    private final TranslationProvider translationProvider;
    private final DictionaryDataProvider dictionaryDataProvider;
    private final WordNormalizer normalizer;
    private final TranslationCache cache;

    public TranslationService(
            TranslationProvider translationProvider,
            DictionaryDataProvider dictionaryDataProvider,
            WordNormalizer normalizer,
            TranslationCache cache) {
        this.translationProvider = translationProvider;
        this.dictionaryDataProvider = dictionaryDataProvider;
        this.normalizer = normalizer;
        this.cache = cache;
    }

    public WordTranslationResponse translateWord(TranslateWordRequest request) {
        String sourceLang = normalizeLang(request.sourceLang());
        String targetLang = normalizeLang(request.targetLang());
        String normalizedWord = normalizer.normalize(request.word());

        Optional<TranslationResult> cachedTranslation = cache.getWordTranslation(sourceLang, targetLang, normalizedWord);
        TranslationResult translation = cachedTranslation.orElseGet(() -> {
            TranslationResult result = translationProvider.translate(normalizedWord, sourceLang, targetLang);
            cache.putWordTranslation(sourceLang, targetLang, normalizedWord, result);
            return result;
        });

        String lemmaCandidate = normalizer.lemmatize(normalizedWord);
        DictionaryEntry entry = isEnglish(sourceLang) ? lookupDictionary(lemmaCandidate, normalizedWord) : null;

        String lemma = entry != null && entry.lemma() != null && !entry.lemma().isBlank()
                ? entry.lemma()
                : normalizedWord;
        String partOfSpeech = entry != null && !entry.partsOfSpeech().isEmpty()
                ? entry.partsOfSpeech().get(0)
                : null;
        return new WordTranslationResponse(
                lemma,
                entry != null ? entry.transcription() : null,
                entry != null ? entry.audioUrl() : null,
                List.of(new WordTranslationResponse.TranslationItem(translation.text(), partOfSpeech)),
                translation.provider());
    }

    public PhraseTranslationResponse translatePhrase(TranslatePhraseRequest request) {
        String sourceLang = normalizeLang(request.sourceLang());
        String targetLang = normalizeLang(request.targetLang());
        String normalizedText = normalizer.normalize(request.text());

        Optional<PhraseTranslationResponse> cached = cache.getPhrase(sourceLang, targetLang, normalizedText);
        if (cached.isPresent()) {
            return cached.get();
        }

        TranslationResult result = translationProvider.translate(request.text().trim(), sourceLang, targetLang);
        PhraseTranslationResponse response = new PhraseTranslationResponse(result.text(), result.provider());
        cache.putPhrase(sourceLang, targetLang, normalizedText, response);
        return response;
    }

    public SentenceTranslationResponse translateSentence(TranslateSentenceRequest request) {
        String sourceLang = normalizeLang(request.sourceLang());
        String targetLang = normalizeLang(request.targetLang());
        String normalizedText = normalizer.normalize(request.text());

        Optional<SentenceTranslationResponse> cached = cache.getSentence(sourceLang, targetLang, normalizedText);
        if (cached.isPresent()) {
            return cached.get();
        }

        TranslationResult result = translationProvider.translate(request.text().trim(), sourceLang, targetLang);
        SentenceTranslationResponse response = new SentenceTranslationResponse(result.text(), result.provider());
        cache.putSentence(sourceLang, targetLang, normalizedText, response);
        return response;
    }

    private DictionaryEntry lookupDictionary(String lemmaCandidate, String normalizedWord) {
        TranslationCache.DictionaryValue first = lookupDictionaryCached(lemmaCandidate);
        if (first.entry() != null || first.failure() || lemmaCandidate.equals(normalizedWord)) {
            return first.entry();
        }
        return lookupDictionaryCached(normalizedWord).entry();
    }

    private TranslationCache.DictionaryValue lookupDictionaryCached(String word) {
        if (word == null || word.isBlank()) {
            return TranslationCache.DictionaryValue.notFound();
        }
        Optional<TranslationCache.DictionaryValue> cached = cache.getDictionary(word);
        if (cached.isPresent()) {
            return cached.get();
        }
        try {
            Optional<DictionaryEntry> result = dictionaryDataProvider.lookup(word, "en");
            TranslationCache.DictionaryValue value = result.isPresent()
                    ? TranslationCache.DictionaryValue.found(result.get())
                    : TranslationCache.DictionaryValue.notFound();
            cache.putDictionary(word, value, cache.defaultTtl());
            return value;
        } catch (ProviderUnavailableException | ProviderTimeoutException e) {
            log.warn("Dictionary provider failed ({}), returning translation without dictionary metadata", e.getMessage());
            TranslationCache.DictionaryValue negative = TranslationCache.DictionaryValue.failed();
            cache.putDictionary(word, negative, DICTIONARY_NEGATIVE_TTL);
            return negative;
        }
    }

    private static boolean isEnglish(String sourceLang) {
        return "en".equals(sourceLang) || sourceLang.startsWith("en-") || sourceLang.startsWith("en_");
    }

    private static String normalizeLang(String lang) {
        return lang == null ? "" : lang.trim().toLowerCase(Locale.ROOT);
    }
}
