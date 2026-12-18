package com.ensub.translation.provider;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.ensub.translation.exception.InvalidTranslationRequestException;
import com.ensub.translation.exception.ProviderUnavailableException;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Component
public class LibreTranslateProvider implements TranslationProvider {

    private final RestClient restClient;
    private final String apiKey;

    @Autowired
    public LibreTranslateProvider(
            @Qualifier("libreTranslateRestClient") RestClient restClient,
            @Value("${ensub.translation.libretranslate-api-key:}") String apiKey) {
        this.restClient = restClient;
        this.apiKey = apiKey;
    }

    public LibreTranslateProvider(RestClient restClient) {
        this(restClient, "");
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
        String key = StringUtils.hasText(apiKey) ? apiKey.trim() : null;
        try {
            LibreTranslateResponse response = restClient.post()
                    .uri("/translate")
                    .body(new LibreTranslateRequest(text, normalizeLang(sourceLang), normalizeLang(targetLang), "text", key))
                    .retrieve()
                    .body(LibreTranslateResponse.class);
            if (response == null || response.translatedText() == null || response.translatedText().isBlank()) {
                throw new ProviderUnavailableException(getProviderCode(), "Translation provider returned empty translation");
            }
            return new TranslationResult(response.translatedText(), getProviderCode());
        } catch (HttpStatusCodeException e) {
            if (e.getStatusCode() == HttpStatus.BAD_REQUEST) {
                throw new InvalidTranslationRequestException(
                        getProviderCode(), "Translation provider rejected request: unsupported language or invalid input");
            }
            throw ProviderErrorMapper.map(getProviderCode(), "Translation", e);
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

    @JsonInclude(JsonInclude.Include.NON_EMPTY)
    record LibreTranslateRequest(
            String q,
            String source,
            String target,
            String format,
            @JsonProperty("api_key") String apiKey) {
    }

    record LibreTranslateResponse(String translatedText) {
    }
}
