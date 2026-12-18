package com.ensub.translation.service;

import com.ensub.translation.api.dto.PhraseTranslationResponse;
import com.ensub.translation.api.dto.TranslatePhraseRequest;
import com.ensub.translation.api.dto.TranslateWordRequest;
import com.ensub.translation.api.dto.WordTranslationResponse;
import com.ensub.translation.provider.DictionaryDataProvider;
import com.ensub.translation.provider.DictionaryEntry;
import com.ensub.translation.provider.TranslationProvider;
import com.ensub.translation.provider.TranslationResult;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class TranslationService {

    private static final String KIND_WORD = "word";
    private static final String KIND_PHRASE = "phrase";
    private static final String KIND_DICTIONARY = "dictionary";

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
        String contextHash = normalizer.contextHash(request.context());

        Optional<Object> cached = cache.get(KIND_WORD, sourceLang, targetLang, normalizedWord, contextHash);
        if (cached.isPresent()) {
            return (WordTranslationResponse) cached.get();
        }

        String lemma = normalizer.lemmatize(normalizedWord);
        DictionaryEntry entry = isEnglish(sourceLang) ? lookupDictionary(lemma, normalizedWord) : null;
        TranslationResult translation = translationProvider.translate(normalizedWord, sourceLang, targetLang);

        String responseLemma = entry != null && entry.lemma() != null && !entry.lemma().isBlank()
                ? entry.lemma()
                : lemma;
        String partOfSpeech = entry != null && !entry.partsOfSpeech().isEmpty()
                ? entry.partsOfSpeech().get(0)
                : null;
        WordTranslationResponse response = new WordTranslationResponse(
                responseLemma,
                entry != null ? entry.transcription() : null,
                entry != null ? entry.audioUrl() : null,
                List.of(new WordTranslationResponse.TranslationItem(translation.text(), partOfSpeech)),
                translation.provider());

        cache.put(KIND_WORD, sourceLang, targetLang, normalizedWord, contextHash, response);
        return response;
    }

    public PhraseTranslationResponse translatePhrase(TranslatePhraseRequest request) {
        String sourceLang = normalizeLang(request.sourceLang());
        String targetLang = normalizeLang(request.targetLang());
        String normalizedText = normalizer.normalize(request.text());
        String contextHash = normalizer.contextHash(request.context());

        Optional<Object> cached = cache.get(KIND_PHRASE, sourceLang, targetLang, normalizedText, contextHash);
        if (cached.isPresent()) {
            return (PhraseTranslationResponse) cached.get();
        }

        TranslationResult result = translationProvider.translate(request.text().trim(), sourceLang, targetLang);
        PhraseTranslationResponse response = new PhraseTranslationResponse(result.text(), result.provider());
        cache.put(KIND_PHRASE, sourceLang, targetLang, normalizedText, contextHash, response);
        return response;
    }

    private DictionaryEntry lookupDictionary(String lemma, String normalizedWord) {
        Optional<DictionaryEntry> byLemma = lookupDictionaryCached(lemma);
        if (byLemma.isPresent() || lemma.equals(normalizedWord)) {
            return byLemma.orElse(null);
        }
        return lookupDictionaryCached(normalizedWord).orElse(null);
    }

    @SuppressWarnings("unchecked")
    private Optional<DictionaryEntry> lookupDictionaryCached(String word) {
        if (word == null || word.isBlank()) {
            return Optional.empty();
        }
        Optional<Object> cached = cache.get(KIND_DICTIONARY, "en", "", word, "");
        if (cached.isPresent()) {
            return (Optional<DictionaryEntry>) cached.get();
        }
        Optional<DictionaryEntry> result = dictionaryDataProvider.lookup(word, "en");
        cache.put(KIND_DICTIONARY, "en", "", word, "", result);
        return result;
    }

    private static boolean isEnglish(String sourceLang) {
        return "en".equals(sourceLang) || "eng".equals(sourceLang);
    }

    private static String normalizeLang(String lang) {
        return lang == null ? "" : lang.trim().toLowerCase(Locale.ROOT);
    }
}
