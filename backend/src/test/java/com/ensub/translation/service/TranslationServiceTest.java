package com.ensub.translation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class TranslationServiceTest {

    @Mock
    private TranslationProvider translationProvider;

    @Mock
    private DictionaryDataProvider dictionaryDataProvider;

    private TranslationService service;

    @BeforeEach
    void setUp() {
        TranslationCache cache = new TranslationCache(Duration.ofHours(24));
        service = new TranslationService(translationProvider, dictionaryDataProvider, new WordNormalizer(), cache);
    }

    @Test
    void combinesDictionaryMetadataAndMachineTranslationForEnglishWord() {
        when(dictionaryDataProvider.lookup("go", "en"))
                .thenReturn(Optional.of(new DictionaryEntry("go", "/ɡoʊ/", "https://cdn/go.mp3", List.of("verb"))));
        when(translationProvider.translate("went", "en", "ru")).thenReturn(new TranslationResult("пошёл", "libretranslate"));

        WordTranslationResponse response = service.translateWord(new TranslateWordRequest("went", "en", "ru", null));

        assertThat(response.lemma()).isEqualTo("go");
        assertThat(response.transcription()).isEqualTo("/ɡoʊ/");
        assertThat(response.audioUrl()).isEqualTo("https://cdn/go.mp3");
        assertThat(response.provider()).isEqualTo("libretranslate");
        assertThat(response.translations()).hasSize(1);
        assertThat(response.translations().get(0).text()).isEqualTo("пошёл");
        assertThat(response.translations().get(0).partOfSpeech()).isEqualTo("verb");
    }

    @Test
    void fallsBackToOriginalWordWhenDictionaryReturns404() {
        when(dictionaryDataProvider.lookup("go", "en")).thenReturn(Optional.empty());
        when(dictionaryDataProvider.lookup("went", "en")).thenReturn(Optional.empty());
        when(translationProvider.translate("went", "en", "ru")).thenReturn(new TranslationResult("пошёл", "libretranslate"));

        WordTranslationResponse response = service.translateWord(new TranslateWordRequest("went", "en", "ru", null));

        assertThat(response.lemma()).isEqualTo("went");
        assertThat(response.transcription()).isNull();
        assertThat(response.audioUrl()).isNull();
        assertThat(response.translations().get(0).partOfSpeech()).isNull();
        assertThat(response.translations().get(0).text()).isEqualTo("пошёл");
    }

    @Test
    void dictionary5xxDoesNotFailWordTranslation() {
        when(dictionaryDataProvider.lookup("go", "en"))
                .thenThrow(new ProviderUnavailableException("free-dictionary", "Dictionary lookup failed with upstream HTTP 503"));
        when(translationProvider.translate("went", "en", "ru")).thenReturn(new TranslationResult("пошёл", "libretranslate"));

        WordTranslationResponse response = service.translateWord(new TranslateWordRequest("went", "en", "ru", null));

        assertThat(response.translations().get(0).text()).isEqualTo("пошёл");
        assertThat(response.lemma()).isEqualTo("went");
        assertThat(response.transcription()).isNull();
        assertThat(response.audioUrl()).isNull();
        assertThat(response.provider()).isEqualTo("libretranslate");

        when(translationProvider.translate("gone", "en", "ru")).thenReturn(new TranslationResult("пошёл", "libretranslate"));
        service.translateWord(new TranslateWordRequest("gone", "en", "ru", null));
        verify(dictionaryDataProvider, times(1)).lookup("go", "en");
        verify(dictionaryDataProvider, never()).lookup("went", "en");
    }

    @Test
    void dictionaryTimeoutStillReturnsTranslation() {
        when(dictionaryDataProvider.lookup("go", "en"))
                .thenThrow(new ProviderTimeoutException("free-dictionary", "Dictionary lookup timed out"));
        when(translationProvider.translate("went", "en", "ru")).thenReturn(new TranslationResult("пошёл", "libretranslate"));

        WordTranslationResponse response = service.translateWord(new TranslateWordRequest("went", "en", "ru", null));

        assertThat(response.translations().get(0).text()).isEqualTo("пошёл");
        assertThat(response.lemma()).isEqualTo("went");
        assertThat(response.transcription()).isNull();
        assertThat(response.audioUrl()).isNull();
    }

    @Test
    void dictionaryNegativeCacheExpiresAfterFiveMinutes() {
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-12-18T10:00:00Z"));
        Clock clock = new Clock() {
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
        TranslationCache cache = new TranslationCache(Duration.ofHours(24), clock, 100);
        TranslationService timedService = new TranslationService(translationProvider, dictionaryDataProvider, new WordNormalizer(), cache);

        when(dictionaryDataProvider.lookup("go", "en"))
                .thenThrow(new ProviderUnavailableException("free-dictionary", "HTTP 500"))
                .thenReturn(Optional.of(new DictionaryEntry("go", "/go/", null, List.of("verb"))));
        when(translationProvider.translate("went", "en", "ru")).thenReturn(new TranslationResult("пошёл", "libretranslate"));

        timedService.translateWord(new TranslateWordRequest("went", "en", "ru", null));
        now.updateAndGet(t -> t.plus(Duration.ofMinutes(6)));
        WordTranslationResponse recovered = timedService.translateWord(new TranslateWordRequest("went", "en", "ru", null));

        assertThat(recovered.transcription()).isEqualTo("/go/");
        assertThat(recovered.lemma()).isEqualTo("go");
        verify(dictionaryDataProvider, times(2)).lookup("go", "en");
    }

    @Test
    void skipsDictionaryForNonEnglishSourceLanguageAndSupportsEnRegionPrefixes() {
        when(translationProvider.translate("привет", "ru", "en")).thenReturn(new TranslationResult("hello", "libretranslate"));
        service.translateWord(new TranslateWordRequest("привет", "ru", "en", null));
        verify(dictionaryDataProvider, never()).lookup(anyString(), anyString());

        when(dictionaryDataProvider.lookup(anyString(), eq("en"))).thenReturn(Optional.empty());
        when(translationProvider.translate("cat", "en-us", "ru")).thenReturn(new TranslationResult("кот", "libretranslate"));
        when(translationProvider.translate("dog", "en_gb", "ru")).thenReturn(new TranslationResult("пёс", "libretranslate"));
        service.translateWord(new TranslateWordRequest("cat", "en-US", "ru", null));
        service.translateWord(new TranslateWordRequest("dog", "en_GB", "ru", null));
        verify(dictionaryDataProvider, times(2)).lookup(anyString(), eq("en"));
    }

    @Test
    void cachesWordTranslationSoRepeatedRequestDoesNotCallExternalApis() {
        when(dictionaryDataProvider.lookup("hello", "en"))
                .thenReturn(Optional.of(new DictionaryEntry("hello", "/həˈləʊ/", null, List.of("noun"))));
        when(translationProvider.translate("hello", "en", "ru")).thenReturn(new TranslationResult("привет", "libretranslate"));
        TranslateWordRequest request = new TranslateWordRequest("Hello", "en", "ru", "Hello world");

        WordTranslationResponse first = service.translateWord(request);
        WordTranslationResponse second = service.translateWord(new TranslateWordRequest("  hello ", "en", "ru", "Other context"));

        assertThat(second).isEqualTo(first);
        verify(translationProvider, times(1)).translate("hello", "en", "ru");
        verify(dictionaryDataProvider, times(1)).lookup("hello", "en");
    }

    @Test
    void sameTextWithDifferentContextHitsCache() {
        when(translationProvider.translate("bank", "en", "ru"))
                .thenReturn(new TranslationResult("банк", "libretranslate"));

        PhraseTranslationResponse first = service.translatePhrase(new TranslatePhraseRequest("bank", "en", "ru", "river bank"));
        PhraseTranslationResponse second = service.translatePhrase(new TranslatePhraseRequest("bank", "en", "ru", "money bank"));

        assertThat(second).isEqualTo(first);
        verify(translationProvider, times(1)).translate("bank", "en", "ru");
    }

    @Test
    void cachesPhraseTranslationByNormalizedText() {
        when(translationProvider.translate("Good morning", "en", "ru")).thenReturn(new TranslationResult("Доброе утро", "libretranslate"));

        PhraseTranslationResponse first = service.translatePhrase(new TranslatePhraseRequest("Good morning", "en", "ru", null));
        PhraseTranslationResponse second = service.translatePhrase(new TranslatePhraseRequest("  good   morning ", "en", "ru", null));

        assertThat(second).isEqualTo(first);
        verify(translationProvider, times(1)).translate("Good morning", "en", "ru");
    }

    @Test
    void translatesAndCachesSentence() {
        when(translationProvider.translate("He went home.", "en", "ru")).thenReturn(new TranslationResult("Он пошёл домой.", "libretranslate"));

        SentenceTranslationResponse first = service.translateSentence(new TranslateSentenceRequest("He went home.", "en", "ru"));
        SentenceTranslationResponse second = service.translateSentence(new TranslateSentenceRequest("He went home.", "en", "ru"));

        assertThat(first.translation()).isEqualTo("Он пошёл домой.");
        assertThat(second).isEqualTo(first);
        verify(translationProvider, times(1)).translate("He went home.", "en", "ru");
    }
}
