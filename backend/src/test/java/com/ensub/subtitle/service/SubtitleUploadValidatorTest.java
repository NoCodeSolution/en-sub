package com.ensub.subtitle.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ensub.subtitle.exception.InvalidSubtitleException;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class SubtitleUploadValidatorTest {

    private final SubtitleUploadValidator validator = new SubtitleUploadValidator();
    private final byte[] content = "1\n00:00:01,000 --> 00:00:02,000\nHi".getBytes(StandardCharsets.UTF_8);

    @Test
    void acceptsValidSrtAndVttWithSingleTarget() {
        var byMovie = validator.validate("Movie.srt", content.length, content, 10L, null, "EN", "English");
        assertThat(byMovie.languageCode()).isEqualTo("en");
        assertThat(byMovie.originalFilename()).isEqualTo("Movie.srt");

        var byEpisode = validator.validate("Episode.VTT", content.length, content, null, 20L, "rus", null);
        assertThat(byEpisode.languageCode()).isEqualTo("ru");

        var cleaned = validator.validate("C:\\fakepath\\Movie.srt", content.length, content, 10L, null, "eng", null);
        assertThat(cleaned.originalFilename()).isEqualTo("Movie.srt");
    }

    @Test
    void rejectsMissingOrMultipleTargets() {
        assertThatThrownBy(() -> validator.validate("a.srt", content.length, content, null, null, "en", null))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> validator.validate("a.srt", content.length, content, 1L, 2L, "en", null))
                .isInstanceOf(InvalidSubtitleException.class);
    }

    @Test
    void rejectsUnsupportedExtensionAndEmptyFile() {
        assertThatThrownBy(() -> validator.validate("a.txt", content.length, content, 1L, null, "en", null))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> validator.validate("a.ass", content.length, content, 1L, null, "en", null))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> validator.validate(null, content.length, content, 1L, null, "en", null))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> validator.validate("a.srt", 0, new byte[0], 1L, null, "en", null))
                .isInstanceOf(InvalidSubtitleException.class);
    }

    @Test
    void enforcesTenMbLimit() {
        long max = SubtitleUploadValidator.MAX_FILE_SIZE_BYTES;
        assertThatThrownBy(() -> validator.validate("a.srt", max + 1, content, 1L, null, "en", null))
                .isInstanceOf(InvalidSubtitleException.class);

        byte[] exact = new byte[(int) max];
        assertThat(validator.validate("a.srt", max, exact, 1L, null, "en", null).originalFilename())
                .isEqualTo("a.srt");
    }

    @Test
    void validatesLanguageCodeAndLabelLength() {
        for (String bad : new String[] {null, "", "e", "engl", "e1", "en-US"}) {
            assertThatThrownBy(() -> validator.validate("a.srt", content.length, content, 1L, null, bad, null))
                    .isInstanceOf(InvalidSubtitleException.class);
        }
        assertThatThrownBy(() -> validator.validate("a.srt", content.length, content, 1L, null, "en", "x".repeat(151)))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThat(validator.validate("a.srt", content.length, content, 1L, null, "en", "x".repeat(150)).label())
                .hasSize(150);
    }
}
