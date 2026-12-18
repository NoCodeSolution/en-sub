package com.ensub.translation.provider;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

@Component
public class FreeDictionaryProvider implements DictionaryDataProvider {

    private final RestClient restClient;
    private final String baseUrl;

    public FreeDictionaryProvider(
            @Qualifier("freeDictionaryRestClient") RestClient restClient,
            @Value("${ensub.dictionary.free-dictionary-url:https://api.dictionaryapi.dev/api/v2/entries/en}") String baseUrl) {
        this.restClient = restClient;
        this.baseUrl = baseUrl;
    }

    @Override
    public String getProviderCode() {
        return "free-dictionary";
    }

    @Override
    public Optional<DictionaryEntry> lookup(String word, String languageCode) {
        if (word == null || word.isBlank()) {
            return Optional.empty();
        }
        String lang = languageCode == null || languageCode.isBlank()
                ? "en"
                : languageCode.trim().toLowerCase(Locale.ROOT);
        if (lang.length() != 2) {
            lang = "en";
        }
        var uri = UriComponentsBuilder.fromUriString(baseUrl)
                .pathSegment(word.trim())
                .build()
                .encode()
                .toUri();

        try {
            FreeDictionaryEntry[] entries = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(FreeDictionaryEntry[].class);
            if (entries == null || entries.length == 0) {
                return Optional.empty();
            }
            return Optional.of(toEntry(entries));
        } catch (HttpStatusCodeException e) {
            if (e.getStatusCode() == HttpStatus.NOT_FOUND) {
                return Optional.empty();
            }
            throw ProviderErrorMapper.map(getProviderCode(), "Dictionary lookup", e);
        } catch (RestClientException e) {
            throw ProviderErrorMapper.map(getProviderCode(), "Dictionary lookup", e);
        }
    }

    private DictionaryEntry toEntry(FreeDictionaryEntry[] entries) {
        String lemma = null;
        String transcription = null;
        String audioUrl = null;
        List<String> partsOfSpeech = new ArrayList<>();

        for (FreeDictionaryEntry entry : entries) {
            if (entry == null) {
                continue;
            }
            if (lemma == null && entry.word() != null && !entry.word().isBlank()) {
                lemma = entry.word().trim().toLowerCase(Locale.ROOT);
            }
            if (transcription == null && entry.phonetic() != null && !entry.phonetic().isBlank()) {
                transcription = entry.phonetic();
            }
            if (entry.phonetics() != null) {
                for (Phonetic phonetic : entry.phonetics()) {
                    if (phonetic == null) {
                        continue;
                    }
                    if (transcription == null && phonetic.text() != null && !phonetic.text().isBlank()) {
                        transcription = phonetic.text();
                    }
                    if (audioUrl == null && phonetic.audio() != null && !phonetic.audio().isBlank()) {
                        audioUrl = phonetic.audio();
                    }
                }
            }
            if (entry.meanings() != null) {
                for (Meaning meaning : entry.meanings()) {
                    if (meaning != null && meaning.partOfSpeech() != null && !meaning.partOfSpeech().isBlank()
                            && !partsOfSpeech.contains(meaning.partOfSpeech())) {
                        partsOfSpeech.add(meaning.partOfSpeech());
                    }
                }
            }
        }
        return new DictionaryEntry(lemma, transcription, audioUrl, partsOfSpeech);
    }

    record FreeDictionaryEntry(
            String word,
            String phonetic,
            List<Phonetic> phonetics,
            List<Meaning> meanings) {
    }

    record Phonetic(String text, String audio) {
    }

    record Meaning(String partOfSpeech) {
    }
}
