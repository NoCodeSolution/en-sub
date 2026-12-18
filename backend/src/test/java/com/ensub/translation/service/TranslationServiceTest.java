package com.ensub.translation.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ensub.translation.api.dto.PhraseTranslationResponse;
import com.ensub.translation.api.dto.TranslatePhraseRequest;
import com.ensub.translation.api.dto.TranslateWordRequest;
import com.ensub.translation.api.dto.WordTranslationResponse;
import com.ensub.translation.provider.DictionaryDataProvider;
import com.ensub.translation.provider.DictionaryEntry;
import com.ensub.translation.provider.TranslationProvider;
import com.ensub.translation.provider.TranslationResult;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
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

        WordTranslationResponse response = service.translateWord(new TranslateWordRequest("Went", "en", "ru", null));

        assertThat(response.lemma()).isEqualTo("go");
        assertThat(response.transcription()).isEqualTo("/ɡoʊ/");
        assertThat(response.audioUrl()).isEqualTo("https://cdn/go.mp3");
        assertThat(response.provider()).isEqualTo("libretranslate");
        assertThat(response.translations()).hasSize(1);
        assertThat(response.translations().get(0).text()).isEqualTo("пошёл");
        assertThat(response.translations().get(0).partOfSpeech()).isEqualTo("verb");
    }

    @Test
    void fallsBackGracefullyWhenDictionaryReturns404() {
        when(dictionaryDataProvider.lookup("go", "en")).thenReturn(Optional.empty());
        when(dictionaryDataProvider.lookup("went", "en")).thenReturn(Optional.empty());
        when(translationProvider.translate("went", "en", "ru")).thenReturn(new TranslationResult("пошёл", "libretranslate"));

        WordTranslationResponse response = service.translateWord(new TranslateWordRequest("went", "en", "ru", null));

        assertThat(response.lemma()).isEqualTo("go");
        assertThat(response.transcription()).isNull();
        assertThat(response.audioUrl()).isNull();
        assertThat(response.translations().get(0).partOfSpeech()).isNull();
        assertThat(response.translations().get(0).text()).isEqualTo("пошёл");
    }

    @Test
    void skipsDictionaryForNonEnglishSourceLanguage() {
        when(translationProvider.translate("привет", "ru", "en")).thenReturn(new TranslationResult("hello", "libretranslate"));

        WordTranslationResponse response = service.translateWord(new TranslateWordRequest("привет", "ru", "en", null));

        assertThat(response.translations().get(0).text()).isEqualTo("hello");
        verify(dictionaryDataProvider, never()).lookup(anyString(), anyString());
    }

    @Test
    void cachesWordTranslationSoRepeatedRequestDoesNotCallExternalApis() {
        when(dictionaryDataProvider.lookup("hello", "en"))
                .thenReturn(Optional.of(new DictionaryEntry("hello", "/həˈləʊ/", null, List.of("noun"))));
        when(translationProvider.translate("hello", "en", "ru")).thenReturn(new TranslationResult("привет", "libretranslate"));
        TranslateWordRequest request = new TranslateWordRequest("Hello", "en", "ru", "Hello world");

        WordTranslationResponse first = service.translateWord(request);
        WordTranslationResponse second = service.translateWord(new TranslateWordRequest("  hello ", "EN", "ru", "hello world"));

        assertThat(second).isEqualTo(first);
        verify(translationProvider, times(1)).translate("hello", "en", "ru");
        verify(dictionaryDataProvider, times(1)).lookup("hello", "en");
    }

    @Test
    void differentContextMissesCache() {
        when(translationProvider.translate("bank", "en", "ru"))
                .thenReturn(new TranslationResult("банк", "libretranslate"))
                .thenReturn(new TranslationResult("берег", "libretranslate"));

        PhraseTranslationResponse river = service.translatePhrase(new TranslatePhraseRequest("bank", "en", "ru", "river bank"));
        PhraseTranslationResponse money = service.translatePhrase(new TranslatePhraseRequest("bank", "en", "ru", "money bank"));

        assertThat(river.translation()).isEqualTo("банк");
        assertThat(money.translation()).isEqualTo("берег");
        verify(translationProvider, times(2)).translate("bank", "en", "ru");
    }

    @Test
    void cachesPhraseTranslationByNormalizedText() {
        when(translationProvider.translate("Good morning", "en", "ru")).thenReturn(new TranslationResult("Доброе утро", "libretranslate"));

        PhraseTranslationResponse first = service.translatePhrase(new TranslatePhraseRequest("Good morning", "en", "ru", null));
        PhraseTranslationResponse second = service.translatePhrase(new TranslatePhraseRequest("  good   morning ", "en", "ru", null));

        assertThat(second).isEqualTo(first);
        verify(translationProvider, times(1)).translate("Good morning", "en", "ru");
    }
}
