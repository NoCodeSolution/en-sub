package com.ensub.translation.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.ensub.translation.exception.ProviderTimeoutException;
import com.ensub.translation.exception.ProviderUnavailableException;
import java.net.SocketTimeoutException;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

class FreeDictionaryProviderTest {

    private static final String BASE_URL = "https://dict.test/api/v2/entries/en";

    private MockRestServiceServer server;
    private FreeDictionaryProvider provider;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE_URL);
        server = MockRestServiceServer.bindTo(builder).build();
        provider = new FreeDictionaryProvider(builder.build(), BASE_URL);
    }

    @Test
    void mapsDictionaryEntryWithPhoneticAudioAndPartsOfSpeech() {
        String json = """
                [{
                  "word": "went",
                  "phonetic": "/went/",
                  "phonetics": [
                    {"text": "/went/", "audio": ""},
                    {"text": "/went2/", "audio": "https://cdn.test/went.mp3"}
                  ],
                  "meanings": [
                    {"partOfSpeech": "verb", "definitions": [{"definition": "past of go"}]},
                    {"partOfSpeech": "noun", "definitions": []},
                    {"partOfSpeech": "verb", "definitions": []}
                  ]
                }]
                """;
        server.expect(requestTo("https://dict.test/api/v2/entries/en/went"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess(json, MediaType.APPLICATION_JSON));

        Optional<DictionaryEntry> result = provider.lookup("went", "en");

        assertThat(result).isPresent();
        DictionaryEntry entry = result.get();
        assertThat(entry.lemma()).isEqualTo("went");
        assertThat(entry.transcription()).isEqualTo("/went/");
        assertThat(entry.audioUrl()).isEqualTo("https://cdn.test/went.mp3");
        assertThat(entry.partsOfSpeech()).containsExactly("verb", "noun");
        server.verify();
    }

    @Test
    void returnsEmptyOn404WordNotFound() {
        server.expect(requestTo("https://dict.test/api/v2/entries/en/zzzznope"))
                .andRespond(withStatus(HttpStatus.NOT_FOUND).body("{\"title\":\"No Definitions Found\"}"));

        Optional<DictionaryEntry> result = provider.lookup("zzzznope", "en");

        assertThat(result).isEmpty();
        server.verify();
    }

    @Test
    void maps5xxToProviderUnavailable() {
        server.expect(requestTo("https://dict.test/api/v2/entries/en/hello"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

        assertThatThrownBy(() -> provider.lookup("hello", "en"))
                .isInstanceOfSatisfying(ProviderUnavailableException.class,
                        ex -> assertThat(ex.getProvider()).isEqualTo("free-dictionary"));
        server.verify();
    }

    @Test
    void mapsTimeoutToProviderTimeout() {
        server.expect(requestTo("https://dict.test/api/v2/entries/en/hello"))
                .andRespond(request -> {
                    throw new ResourceAccessException("Read timed out", new SocketTimeoutException("timeout"));
                });

        assertThatThrownBy(() -> provider.lookup("hello", "en"))
                .isInstanceOfSatisfying(ProviderTimeoutException.class,
                        ex -> assertThat(ex.getProvider()).isEqualTo("free-dictionary"));
        server.verify();
    }
}
