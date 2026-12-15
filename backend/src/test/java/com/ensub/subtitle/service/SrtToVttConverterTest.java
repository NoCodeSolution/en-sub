package com.ensub.subtitle.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ensub.subtitle.exception.InvalidSubtitleException;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class SrtToVttConverterTest {

    private final SrtToVttConverter converter = new SrtToVttConverter();

    @Test
    void convertsTimestampsAndPreservesMultilineText() {
        String srt = """
                1
                00:00:01,000 --> 00:00:03,500
                Hello world
                Second line

                2
                0:01:02,5 --> 01:02:03,25
                <i>Later cue</i>
                """;

        String vtt = converter.convertSrt(srt);

        assertThat(vtt).isEqualTo("""
                WEBVTT

                00:00:01.000 --> 00:00:03.500
                Hello world
                Second line

                00:01:02.500 --> 01:02:03.250
                <i>Later cue</i>
                """);
    }

    @Test
    void skipsEmptyBlocksAndEmptyCues() {
        String srt = "\n\n1\n00:00:01,000 --> 00:00:02,000\n   \n\n   \n\n2\n00:00:03,000 --> 00:00:04,000\nReal text\n\n\n";

        String vtt = converter.convertSrt(srt);

        assertThat(vtt).isEqualTo("WEBVTT\n\n00:00:03.000 --> 00:00:04.000\nReal text\n");
    }

    @Test
    void handlesUtf8BomAndCrLf() throws Exception {
        byte[] bom = new byte[] {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
        byte[] body = "1\r\n00:00:00,000 --> 00:00:01,000\r\nBom text\r\n".getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(bom);
        out.write(body);

        byte[] vtt = converter.toWebVtt("sample.SRT", out.toByteArray());

        assertThat(new String(vtt, StandardCharsets.UTF_8))
                .isEqualTo("WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nBom text\n");
    }

    @Test
    void acceptsSrtWithoutNumericIndexes() {
        String vtt = converter.convertSrt("00:00:00,100 --> 00:00:01,200\nFirst\n\n00:00:02,000 --> 00:00:03,000\nSecond");

        assertThat(vtt).contains("00:00:00.100 --> 00:00:01.200\nFirst\n\n00:00:02.000 --> 00:00:03.000\nSecond");
    }

    @Test
    void rejectsMalformedSrt() {
        assertThatThrownBy(() -> converter.convertSrt(""))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> converter.convertSrt("1\nnot a timing line\nHello"))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> converter.convertSrt("1\n00:00:05,000 --> 00:00:02,000\nBackwards"))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> converter.convertSrt("1\n00:65:00,000 --> 00:66:00,000\nBad minutes"))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> converter.convertSrt("1\n00:00:01,000 --> 00:00:02,000\n\n"))
                .isInstanceOf(InvalidSubtitleException.class);
    }

    @Test
    void acceptsValidVttAndStripsBom() {
        String vtt = "\uFEFFWEBVTT - English\r\n\r\nNOTE comment --> not a cue\r\n\r\nintro\r\n00:01.000 --> 00:03.000\r\nHi\r\n";

        String normalized = converter.normalizeVtt(vtt);

        assertThat(normalized).startsWith("WEBVTT - English\n");
        assertThat(normalized).contains("00:01.000 --> 00:03.000\nHi\n");
    }

    @Test
    void rejectsInvalidVtt() {
        assertThatThrownBy(() -> converter.normalizeVtt("1\n00:00:01.000 --> 00:00:02.000\nNo header"))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> converter.normalizeVtt("WEBVTT\n\nJust a note without cues\n"))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> converter.normalizeVtt("WEBVTT\n\n00:00:aa.000 --> 00:00:02.000\nBad\n"))
                .isInstanceOf(InvalidSubtitleException.class);
    }

    @Test
    void rejectsBackwardsEmptyAndHeaderMergedVttCues() {
        assertThatThrownBy(() -> converter.normalizeVtt("WEBVTT\n\n00:00:05.000 --> 00:00:02.000\nBackwards\n"))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> converter.normalizeVtt("WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n   \n"))
                .isInstanceOf(InvalidSubtitleException.class);
        assertThatThrownBy(() -> converter.normalizeVtt("WEBVTT\n00:00:01.000 --> 00:00:02.000\nNo blank line\n"))
                .isInstanceOf(InvalidSubtitleException.class);
    }

    @Test
    void treatsNoteAsCommentOnlyAtBlockStart() {
        String vtt = "WEBVTT\n\nNOTE actual comment\nignored --> line\n\n00:00:01.000 --> 00:00:02.000\nNOTE: spoken text\n";

        String normalized = converter.normalizeVtt(vtt);

        assertThat(normalized).contains("00:00:01.000 --> 00:00:02.000\nNOTE: spoken text\n");
    }
}
