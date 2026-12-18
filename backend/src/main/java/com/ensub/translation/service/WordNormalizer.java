package com.ensub.translation.service;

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
        if (normalized.length() > 4 && normalized.endsWith("ies")) {
            return normalized.substring(0, normalized.length() - 3) + "y";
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
}
