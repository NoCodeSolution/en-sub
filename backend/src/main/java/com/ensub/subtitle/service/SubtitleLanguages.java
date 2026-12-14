package com.ensub.subtitle.service;

import com.ensub.subtitle.exception.InvalidSubtitleException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.MissingResourceException;

public final class SubtitleLanguages {

    public static final String UNDETERMINED = "und";
    private static final Map<String, String> ISO3_TO_ISO2 = new HashMap<>();

    static {
        for (String iso2 : Locale.getISOLanguages()) {
            try {
                String iso3 = new Locale(iso2).getISO3Language();
                if (iso3 != null && !iso3.isEmpty()) {
                    ISO3_TO_ISO2.putIfAbsent(iso3.toLowerCase(Locale.ROOT), iso2);
                }
            } catch (MissingResourceException ignored) {
            }
        }
    }

    private SubtitleLanguages() {
    }

    public static String normalizeAndValidate(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new InvalidSubtitleException("languageCode is required");
        }
        String normalized = normalizeOrNull(raw);
        if (normalized == null) {
            throw new InvalidSubtitleException("languageCode must be 2-3 letters");
        }
        return normalized;
    }

    public static String normalizeOrNull(String raw) {
        if (raw == null) {
            return null;
        }
        String lower = raw.trim().toLowerCase(Locale.ROOT);
        if (!lower.matches("[a-z]{2,3}")) {
            return null;
        }
        if (lower.length() == 3) {
            return ISO3_TO_ISO2.getOrDefault(lower, lower);
        }
        return lower;
    }
}
