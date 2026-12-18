package com.ensub.translation.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class WordNormalizer {

    private static final Map<String, String> IRREGULAR_LEMMAS = Map.ofEntries(
            Map.entry("went", "go"),
            Map.entry("gone", "go"),
            Map.entry("was", "be"),
            Map.entry("were", "be"),
            Map.entry("is", "be"),
            Map.entry("are", "be"),
            Map.entry("am", "be"),
            Map.entry("been", "be"),
            Map.entry("has", "have"),
            Map.entry("had", "have"),
            Map.entry("did", "do"),
            Map.entry("done", "do"),
            Map.entry("does", "do"),
            Map.entry("made", "make"),
            Map.entry("took", "take"),
            Map.entry("taken", "take"),
            Map.entry("came", "come"),
            Map.entry("saw", "see"),
            Map.entry("seen", "see"),
            Map.entry("knew", "know"),
            Map.entry("known", "know"),
            Map.entry("spoke", "speak"),
            Map.entry("spoken", "speak"),
            Map.entry("wrote", "write"),
            Map.entry("written", "write"),
            Map.entry("thought", "think"));

    public String normalize(String text) {
        if (text == null) {
            return "";
        }
        return text.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    public String lemmatize(String word) {
        String normalized = normalize(word).replaceAll("^[^\\p{L}]+|[^\\p{L}']+$", "");
        if (normalized.endsWith("'s")) {
            normalized = normalized.substring(0, normalized.length() - 2);
        }
        if (normalized.isEmpty()) {
            return normalized;
        }
        String irregular = IRREGULAR_LEMMAS.get(normalized);
        if (irregular != null) {
            return irregular;
        }
        if (normalized.length() > 5 && normalized.endsWith("ing")) {
            return undouble(normalized.substring(0, normalized.length() - 3));
        }
        if (normalized.length() > 4 && normalized.endsWith("ed")) {
            return undouble(normalized.substring(0, normalized.length() - 2));
        }
        if (normalized.length() > 4
                && (normalized.endsWith("ches") || normalized.endsWith("shes")
                        || normalized.endsWith("sses") || normalized.endsWith("xes") || normalized.endsWith("zes"))) {
            return normalized.substring(0, normalized.length() - 2);
        }
        if (normalized.length() > 3 && normalized.endsWith("s")
                && !normalized.endsWith("ss") && !normalized.endsWith("us") && !normalized.endsWith("is")) {
            return normalized.substring(0, normalized.length() - 1);
        }
        return normalized;
    }

    public String contextHash(String context) {
        String normalized = normalize(context);
        if (normalized.isEmpty()) {
            return "";
        }
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(normalized.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash).substring(0, 16);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is not available", e);
        }
    }

    private static String undouble(String base) {
        int len = base.length();
        if (len >= 2) {
            char last = base.charAt(len - 1);
            if (Character.isLetter(last) && last == base.charAt(len - 2) && last != 'l' && last != 's' && last != 'z') {
                return base.substring(0, len - 1);
            }
        }
        return base;
    }
}
