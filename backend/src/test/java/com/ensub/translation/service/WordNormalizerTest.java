package com.ensub.translation.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class WordNormalizerTest {

    private final WordNormalizer normalizer = new WordNormalizer();

    @Test
    void normalizesCaseAndWhitespace() {
        assertThat(normalizer.normalize("  Hello   \n World  ")).isEqualTo("hello world");
        assertThat(normalizer.normalize(null)).isEmpty();
    }

    @Test
    void lemmatizesOnlyReliableRulesWithoutAggressiveStemming() {
        assertThat(normalizer.lemmatize("went")).isEqualTo("go");
        assertThat(normalizer.lemmatize("Went")).isEqualTo("go");
        assertThat(normalizer.lemmatize("companies")).isEqualTo("company");
        assertThat(normalizer.lemmatize("cities")).isEqualTo("city");
        assertThat(normalizer.lemmatize("dogs")).isEqualTo("dog");
        assertThat(normalizer.lemmatize("watches")).isEqualTo("watch");
        assertThat(normalizer.lemmatize("dog's")).isEqualTo("dog");
        assertThat(normalizer.lemmatize(" \"Hello,\"")).isEqualTo("hello");

        assertThat(normalizer.lemmatize("making")).isEqualTo("making");
        assertThat(normalizer.lemmatize("loved")).isEqualTo("loved");
        assertThat(normalizer.lemmatize("running")).isEqualTo("running");
    }
}
