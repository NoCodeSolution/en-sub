package com.ensub.translation.api;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ensub.translation.api.dto.PhraseTranslationResponse;
import com.ensub.translation.api.dto.SentenceTranslationResponse;
import com.ensub.translation.api.dto.WordTranslationResponse;
import com.ensub.translation.exception.InvalidTranslationRequestException;
import com.ensub.translation.exception.ProviderTimeoutException;
import com.ensub.translation.exception.ProviderUnavailableException;
import com.ensub.translation.service.TranslationService;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class TranslationControllerTest {

    private TranslationService service;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        service = mock(TranslationService.class);
        mockMvc = MockMvcBuilders.standaloneSetup(new TranslationController(service))
                .setControllerAdvice(new TranslationExceptionHandler())
                .build();
    }

    @Test
    void translatesWordWithValidRequest() throws Exception {
        when(service.translateWord(any())).thenReturn(new WordTranslationResponse(
                "go",
                "/ɡoʊ/",
                "https://cdn/go.mp3",
                List.of(new WordTranslationResponse.TranslationItem("идти", "verb")),
                "libretranslate"));

        mockMvc.perform(post("/api/translations/word")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"word\":\"went\",\"sourceLang\":\"en\",\"targetLang\":\"ru\",\"context\":\"He went home\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lemma").value("go"))
                .andExpect(jsonPath("$.transcription").value("/ɡoʊ/"))
                .andExpect(jsonPath("$.audioUrl").value("https://cdn/go.mp3"))
                .andExpect(jsonPath("$.translations[0].text").value("идти"))
                .andExpect(jsonPath("$.translations[0].partOfSpeech").value("verb"))
                .andExpect(jsonPath("$.provider").value("libretranslate"));
    }

    @Test
    void translatesPhraseWithValidRequest() throws Exception {
        when(service.translatePhrase(any())).thenReturn(new PhraseTranslationResponse("Добро пожаловать", "libretranslate"));

        mockMvc.perform(post("/api/translations/phrase")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"Welcome\",\"sourceLang\":\"en\",\"targetLang\":\"ru\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.translation").value("Добро пожаловать"))
                .andExpect(jsonPath("$.provider").value("libretranslate"));
    }

    @Test
    void translatesSentenceWithValidRequest() throws Exception {
        when(service.translateSentence(any())).thenReturn(new SentenceTranslationResponse("Он пошёл домой.", "libretranslate"));

        mockMvc.perform(post("/api/translations/sentence")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"He went home.\",\"sourceLang\":\"en\",\"targetLang\":\"ru\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.translation").value("Он пошёл домой."))
                .andExpect(jsonPath("$.provider").value("libretranslate"));

        mockMvc.perform(post("/api/translations/sentence")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"" + "x".repeat(501) + "\",\"sourceLang\":\"en\",\"targetLang\":\"ru\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/translations/sentence")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"Hello.\",\"sourceLang\":\"x\",\"targetLang\":\"ru\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidRequestsWith400() throws Exception {
        List<String> invalidBodies = List.of(
                "{\"word\":\"\",\"sourceLang\":\"en\",\"targetLang\":\"ru\"}",
                "{\"word\":\"" + "a".repeat(501) + "\",\"sourceLang\":\"en\",\"targetLang\":\"ru\"}",
                "{\"word\":\"go\",\"sourceLang\":\"e\",\"targetLang\":\"ru\"}",
                "{\"word\":\"go\",\"sourceLang\":\"abcdefghijk\",\"targetLang\":\"ru\"}",
                "{\"word\":\"go\",\"sourceLang\":\"en!\",\"targetLang\":\"ru\"}",
                "{\"word\":\"go\",\"sourceLang\":\"en\"}",
                "{\"word\":\"go\",\"sourceLang\":\"en\",\"targetLang\":\"ru\",\"context\":\"" + "c".repeat(501) + "\"}");

        for (String body : invalidBodies) {
            mockMvc.perform(post("/api/translations/word")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(body))
                    .andExpect(status().isBadRequest());
        }

        mockMvc.perform(post("/api/translations/phrase")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"" + "x".repeat(501) + "\",\"sourceLang\":\"en\",\"targetLang\":\"ru\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/translations/phrase")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"hello\",\"sourceLang\":\"en\",\"targetLang\":\"toolonglang\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/translations/phrase")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{broken json"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void returns502AsProblemDetailWhenProviderFails() throws Exception {
        when(service.translatePhrase(any()))
                .thenThrow(new ProviderUnavailableException("libretranslate", "Translation failed with upstream HTTP 500"));

        mockMvc.perform(post("/api/translations/phrase")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"hello\",\"sourceLang\":\"en\",\"targetLang\":\"ru\"}"))
                .andExpect(status().isBadGateway())
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.status").value(502))
                .andExpect(jsonPath("$.error").value("UPSTREAM_ERROR"))
                .andExpect(jsonPath("$.provider").value("libretranslate"))
                .andExpect(jsonPath("$.detail").value("Translation failed with upstream HTTP 500"));
    }

    @Test
    void returns504AsProblemDetailWhenProviderTimesOut() throws Exception {
        when(service.translateWord(any()))
                .thenThrow(new ProviderTimeoutException("libretranslate", "Translation timed out"));

        mockMvc.perform(post("/api/translations/word")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"word\":\"hello\",\"sourceLang\":\"en\",\"targetLang\":\"ru\"}"))
                .andExpect(status().isGatewayTimeout())
                .andExpect(content().contentType("application/problem+json"))
                .andExpect(jsonPath("$.status").value(504))
                .andExpect(jsonPath("$.error").value("UPSTREAM_TIMEOUT"))
                .andExpect(jsonPath("$.provider").value("libretranslate"))
                .andExpect(jsonPath("$.detail").value("Translation timed out"));
    }

    @Test
    void returns400WhenUpstreamRejectsLanguageOrInput() throws Exception {
        when(service.translatePhrase(any()))
                .thenThrow(new InvalidTranslationRequestException("libretranslate", "Translation provider rejected request"));

        mockMvc.perform(post("/api/translations/phrase")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"hello\",\"sourceLang\":\"xx\",\"targetLang\":\"ru\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.provider").value("libretranslate"))
                .andExpect(jsonPath("$.error").value("UPSTREAM_REJECTED_REQUEST"));
    }
}
