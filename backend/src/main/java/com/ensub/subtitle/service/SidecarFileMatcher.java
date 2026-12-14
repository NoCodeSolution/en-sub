package com.ensub.subtitle.service;

import java.util.Locale;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class SidecarFileMatcher {

    public Optional<String> matchLanguage(String videoFileName, String sidecarFileName, String defaultLanguage) {
        if (videoFileName == null || !SrtToVttConverter.isSupportedSubtitleFilename(sidecarFileName)) {
            return Optional.empty();
        }
        String videoBase = stripExtension(videoFileName);
        String sidecarStem = stripExtension(sidecarFileName);
        String prefix = videoBase.toLowerCase(Locale.ROOT) + ".";

        if (sidecarStem.equalsIgnoreCase(videoBase)) {
            String fallback = defaultLanguage == null || defaultLanguage.isBlank()
                    ? SubtitleLanguages.UNDETERMINED
                    : SubtitleLanguages.normalizeAndValidate(defaultLanguage);
            return Optional.of(fallback);
        }
        if (!sidecarStem.toLowerCase(Locale.ROOT).startsWith(prefix)) {
            return Optional.empty();
        }
        String suffix = sidecarStem.substring(videoBase.length() + 1);
        return Optional.ofNullable(SubtitleLanguages.normalizeOrNull(suffix));
    }

    private static String stripExtension(String fileName) {
        int dot = fileName.lastIndexOf('.');
        return dot > 0 ? fileName.substring(0, dot) : fileName;
    }
}
