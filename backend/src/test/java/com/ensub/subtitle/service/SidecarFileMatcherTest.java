package com.ensub.subtitle.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SidecarFileMatcherTest {

    private final SidecarFileMatcher matcher = new SidecarFileMatcher();

    @Test
    void matchesLanguageSuffixes() {
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.en.srt", null)).contains("en");
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.rus.SRT", null)).contains("ru");
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.eng.vtt", null)).contains("en");
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.de.vtt", null)).contains("de");
    }

    @Test
    void fallsBackToDefaultLanguageOrUndWhenNoSuffix() {
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.srt", null)).contains("und");
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.vtt", "ru")).contains("ru");
    }

    @Test
    void ignoresUnrelatedOrNonLanguageFiles() {
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.1080p.srt", null)).isEmpty();
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Other.2020.en.srt", null)).isEmpty();
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.en.txt", null)).isEmpty();
        assertThat(matcher.matchLanguage("Movie.2020.mkv", "Movie.2020.en.forced.srt", null)).isEmpty();
    }
}
