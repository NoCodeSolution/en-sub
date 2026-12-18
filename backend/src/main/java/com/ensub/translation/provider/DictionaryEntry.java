package com.ensub.translation.provider;

import java.util.List;

public record DictionaryEntry(
        String lemma,
        String transcription,
        String audioUrl,
        List<String> partsOfSpeech) {

    public DictionaryEntry {
        partsOfSpeech = partsOfSpeech == null ? List.of() : List.copyOf(partsOfSpeech);
    }
}
