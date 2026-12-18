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
    void lemmatizesCommonForms() {
        assertThat(normalizer.lemmatize("went")).isEqualTo("go");
        assertThat(normalizer.lemmatize("Went")).isEqualTo("go");
        assertThat(normalizer.lemmatize("dogs")).isEqualTo("dog");
        assertThat(normalizer.lemmatize("movies")).isEqualTo("movie");
        assertThat(normalizer.lemmatize("watches")).isEqualTo("watch");
        assertThat(normalizer.lemmatize("running")).isEqualTo("run");
        assertThat(normalizer.lemmatize("walking")).isEqualTo("walk");
        assertThat(normalizer.lemmatize("walked")).isEqualTo("walk");
        assertThat(normalizer.lemmatize("dog's")).isEqualTo("dog");
        assertThat(normalizer.lemmatize(" \"Hello,\"")).isEqualTo("hello");
    }

    @Test
    void hashesContextDeterministically() {
        assertThat(normalizer.contextHash("I went home.")).isEqualTo(normalizer.contextHash("  i   WENT home. "));
        assertThat(normalizer.contextHash("I went home.")).isNotEqualTo(normalizer.contextHash("She left."));
        assertThat(normalizer.contextHash(null)).isEmpty();
        assertThat(normalizer.contextHash("   ")).isEmpty();
    }
}
