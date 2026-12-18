package com.ensub.translation.api.dto;

import java.util.List;

public record WordTranslationResponse(
        String lemma,
        String transcription,
        String audioUrl,
        List<TranslationItem> translations,
        String provider) {

    public WordTranslationResponse {
        translations = translations == null ? List.of() : List.copyOf(translations);
    }

    public record TranslationItem(String text, String partOfSpeech) {
    }
}
