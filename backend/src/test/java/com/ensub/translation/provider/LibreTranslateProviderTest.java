package com.ensub.translation.provider;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.ensub.translation.exception.ProviderTimeoutException;
import com.ensub.translation.exception.ProviderUnavailableException;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

class LibreTranslateProviderTest {

    private MockRestServiceServer server;
    private LibreTranslateProvider provider;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder().baseUrl("https://libre.test");
        server = MockRestServiceServer.bindTo(builder).build();
        provider = new LibreTranslateProvider(builder.build());
    }

    @Test
    void translatesWordSuccessfully() {
        server.expect(requestTo("https://libre.test/translate"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("{\"q\":\"hello\",\"source\":\"en\",\"target\":\"ru\",\"format\":\"text\"}"))
                .andRespond(withSuccess("{\"translatedText\":\"привет\"}", MediaType.APPLICATION_JSON));

        TranslationResult result = provider.translate("hello", "en", "ru");

        assertThat(result.text()).isEqualTo("привет");
        assertThat(result.provider()).isEqualTo("libretranslate");
        server.verify();
    }

    @Test
    void maps5xxToProviderUnavailable() {
        server.expect(requestTo("https://libre.test/translate"))
                .andRespond(withServerError().body("{\"error\":\"Internal Server Error\"}"));

        assertThatThrownBy(() -> provider.translate("hello", "en", "ru"))
                .isInstanceOfSatisfying(ProviderUnavailableException.class,
                        ex -> assertThat(ex.getProvider()).isEqualTo("libretranslate"));
        server.verify();
    }

    @Test
    void mapsUpstream400ToInvalidTranslationRequest() {
        server.expect(requestTo("https://libre.test/translate"))
                .andRespond(withStatus(HttpStatus.BAD_REQUEST).body("{\"error\":\"Invalid source language\"}"));

        assertThatThrownBy(() -> provider.translate("hello", "xx", "ru"))
                .isInstanceOfSatisfying(
                        com.ensub.translation.exception.InvalidTranslationRequestException.class,
                        ex -> assertThat(ex.getProvider()).isEqualTo("libretranslate"));
        server.verify();
    }

    @Test
    void omitsApiKeyWhenBlankAndSendsWhenPresent() {
        server.expect(requestTo("https://libre.test/translate"))
                .andExpect(content().string(not(containsString("api_key"))))
                .andRespond(withSuccess("{\"translatedText\":\"привет\"}", MediaType.APPLICATION_JSON));
        provider.translate("hello", "en", "ru");
        server.verify();

        RestClient.Builder withKeyBuilder = RestClient.builder().baseUrl("https://libre.test");
        MockRestServiceServer keyServer = MockRestServiceServer.bindTo(withKeyBuilder).build();
        LibreTranslateProvider keyedProvider = new LibreTranslateProvider(withKeyBuilder.build(), "secret123");
        keyServer.expect(requestTo("https://libre.test/translate"))
                .andExpect(jsonPath("$.api_key").value("secret123"))
                .andExpect(jsonPath("$.q").value("hello"))
                .andRespond(withSuccess("{\"translatedText\":\"привет\"}", MediaType.APPLICATION_JSON));
        keyedProvider.translate("hello", "en", "ru");
        keyServer.verify();
    }

    @Test
    void mapsReadTimeoutToProviderTimeout() {
        server.expect(requestTo("https://libre.test/translate"))
                .andRespond(request -> {
                    throw new ResourceAccessException("Read timed out", new SocketTimeoutException("Read timed out"));
                });

        assertThatThrownBy(() -> provider.translate("hello", "en", "ru"))
                .isInstanceOfSatisfying(ProviderTimeoutException.class,
                        ex -> assertThat(ex.getProvider()).isEqualTo("libretranslate"));
        server.verify();
    }

    @Test
    void mapsConnectionFailureToProviderUnavailable() {
        server.expect(requestTo("https://libre.test/translate"))
                .andRespond(request -> {
                    throw new ResourceAccessException("Connection refused", new ConnectException("Connection refused"));
                });

        assertThatThrownBy(() -> provider.translate("hello", "en", "ru"))
                .isInstanceOf(ProviderUnavailableException.class);
        server.verify();
    }

    @Test
    void rejectsEmptyProviderTranslation() {
        server.expect(requestTo("https://libre.test/translate"))
                .andRespond(withSuccess("{\"translatedText\":\"\"}", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> provider.translate("hello", "en", "ru"))
                .isInstanceOf(ProviderUnavailableException.class);
    }
}
