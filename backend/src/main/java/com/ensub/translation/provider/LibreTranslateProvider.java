package com.ensub.translation.provider;

import com.ensub.translation.exception.ProviderUnavailableException;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class LibreTranslateProvider implements TranslationProvider {

    private final RestClient restClient;

    public LibreTranslateProvider(@Qualifier("libreTranslateRestClient") RestClient restClient) {
        this.restClient = restClient;
    }

    @Override
    public String getProviderCode() {
        return "libretranslate";
    }

    @Override
    public TranslationResult translate(String text, String sourceLang, String targetLang) {
        if (text == null || text.isBlank()) {
            throw new IllegalArgumentException("Text to translate must not be blank");
        }
        try {
            LibreTranslateResponse response = restClient.post()
                    .uri("/translate")
                    .body(new LibreTranslateRequest(text, normalizeLang(sourceLang), normalizeLang(targetLang), "text"))
                    .retrieve()
                    .body(LibreTranslateResponse.class);
            if (response == null || response.translatedText() == null || response.translatedText().isBlank()) {
                throw new ProviderUnavailableException(getProviderCode(), "Translation provider returned empty translation");
            }
            return new TranslationResult(response.translatedText(), getProviderCode());
        } catch (RestClientException e) {
            throw ProviderErrorMapper.map(getProviderCode(), "Translation", e);
        }
    }

    private static String normalizeLang(String lang) {
        if (lang == null || lang.isBlank()) {
            throw new IllegalArgumentException("Language code must not be blank");
        }
        String normalized = lang.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "eng" -> "en";
            case "rus" -> "ru";
            default -> normalized;
        };
    }

    record LibreTranslateRequest(String q, String source, String target, String format) {
    }

    record LibreTranslateResponse(String translatedText) {
    }
}
