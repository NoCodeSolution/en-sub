package com.ensub.subtitle.service;

import com.ensub.subtitle.exception.InvalidSubtitleException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;

public final class SubtitleTextCodec {

    private SubtitleTextCodec() {
    }

    public static String decode(byte[] raw) {
        if (raw == null || raw.length == 0) {
            throw new InvalidSubtitleException("Subtitle file is empty");
        }
        String text;
        if (startsWith(raw, 0xEF, 0xBB, 0xBF)) {
            text = decodeStrict(raw, 3, StandardCharsets.UTF_8);
        } else if (startsWith(raw, 0xFF, 0xFE)) {
            text = decodeStrict(raw, 2, StandardCharsets.UTF_16LE);
        } else if (startsWith(raw, 0xFE, 0xFF)) {
            text = decodeStrict(raw, 2, StandardCharsets.UTF_16BE);
        } else {
            text = decodeStrict(raw, 0, StandardCharsets.UTF_8);
        }
        if (!text.isEmpty() && text.charAt(0) == '\uFEFF') {
            text = text.substring(1);
        }
        return text;
    }

    public static byte[] encodeUtf8(String text) {
        return text.getBytes(StandardCharsets.UTF_8);
    }

    private static boolean startsWith(byte[] raw, int... prefix) {
        if (raw.length < prefix.length) {
            return false;
        }
        for (int i = 0; i < prefix.length; i++) {
            if ((raw[i] & 0xFF) != prefix[i]) {
                return false;
            }
        }
        return true;
    }

    private static String decodeStrict(byte[] raw, int offset, java.nio.charset.Charset charset) {
        try {
            return charset.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(raw, offset, raw.length - offset))
                    .toString();
        } catch (CharacterCodingException e) {
            throw new InvalidSubtitleException("Subtitle file must be valid " + charset.name() + " text", e);
        }
    }
}
