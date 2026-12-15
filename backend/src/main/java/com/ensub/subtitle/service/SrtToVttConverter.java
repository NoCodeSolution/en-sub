package com.ensub.subtitle.service;

import com.ensub.subtitle.exception.InvalidSubtitleException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

@Component
public class SrtToVttConverter {

    private static final Pattern SRT_TIMING = Pattern.compile(
            "^(\\d{1,3}):(\\d{2}):(\\d{2})[,.](\\d{1,3})\\s*-->\\s*(\\d{1,3}):(\\d{2}):(\\d{2})[,.](\\d{1,3})(?:\\s+.*)?$");
    private static final Pattern VTT_TIMING = Pattern.compile(
            "^(?:(\\d{2,}):)?(\\d{2}):([0-5]\\d)\\.(\\d{3})\\s+-->\\s+(?:(\\d{2,}):)?(\\d{2}):([0-5]\\d)\\.(\\d{3})(?:\\s+.*)?$");
    private static final Pattern NUMERIC_INDEX = Pattern.compile("^\\d+$");

    public byte[] toWebVtt(String originalFilename, byte[] raw) {
        String text = SubtitleTextCodec.decode(raw);
        String vtt = isVttFilename(originalFilename) ? normalizeVtt(text) : convertSrt(text);
        return SubtitleTextCodec.encodeUtf8(vtt);
    }

    public String convertSrt(String srt) {
        if (srt == null || srt.isBlank()) {
            throw new InvalidSubtitleException("Subtitle file is empty");
        }
        String normalized = stripBom(srt).replace("\r\n", "\n").replace('\r', '\n');
        String[] blocks = normalized.split("\\n[ \\t]*\\n+");
        List<String> cues = new ArrayList<>();

        for (String rawBlock : blocks) {
            String block = trimBlankLines(rawBlock);
            if (block.isEmpty()) {
                continue;
            }
            String[] lines = block.split("\\n", -1);
            int timingIndex = findTimingLineIndex(lines);
            if (timingIndex < 0) {
                throw new InvalidSubtitleException("Invalid SRT block: missing '-->' timing line");
            }

            Matcher matcher = SRT_TIMING.matcher(lines[timingIndex].trim());
            if (!matcher.matches()) {
                throw new InvalidSubtitleException("Invalid SRT timestamp: " + lines[timingIndex].trim());
            }
            long startMs = toMillis(matcher, 1);
            long endMs = toMillis(matcher, 5);
            if (startMs >= endMs) {
                throw new InvalidSubtitleException("Cue start time must be before end time: " + lines[timingIndex].trim());
            }

            StringBuilder text = new StringBuilder();
            for (int i = timingIndex + 1; i < lines.length; i++) {
                if (text.length() > 0) {
                    text.append('\n');
                }
                text.append(lines[i]);
            }
            String cueText = trimBlankLines(text.toString());
            if (cueText.isEmpty()) {
                continue;
            }

            cues.add(formatTimestamp(startMs) + " --> " + formatTimestamp(endMs) + "\n" + cueText);
        }

        if (cues.isEmpty()) {
            throw new InvalidSubtitleException("Subtitle file contains no cues");
        }
        return "WEBVTT\n\n" + String.join("\n\n", cues) + "\n";
    }

    public String normalizeVtt(String vtt) {
        if (vtt == null || vtt.isBlank()) {
            throw new InvalidSubtitleException("Subtitle file is empty");
        }
        String normalized = stripBom(vtt).replace("\r\n", "\n").replace('\r', '\n');
        if (!normalized.startsWith("WEBVTT")
                || (normalized.length() > 6 && normalized.charAt(6) != '\n' && normalized.charAt(6) != ' ' && normalized.charAt(6) != '\t')) {
            throw new InvalidSubtitleException("WebVTT file must start with WEBVTT header");
        }

        String[] blocks = normalized.split("\\n[ \\t]*\\n+");
        boolean hasCue = false;
        for (int i = 0; i < blocks.length; i++) {
            String block = trimBlankLines(blocks[i]);
            if (block.isEmpty()) {
                continue;
            }
            String[] lines = block.split("\\n", -1);
            if (i == 0) {
                for (int j = 1; j < lines.length; j++) {
                    if (lines[j].contains("-->")) {
                        throw new InvalidSubtitleException("WebVTT header must be separated from cues by a blank line");
                    }
                }
                continue;
            }
            String firstLine = lines[0].trim();
            if (isBlockKeyword(firstLine, "NOTE") || isBlockKeyword(firstLine, "STYLE") || isBlockKeyword(firstLine, "REGION")) {
                continue;
            }

            int timingIndex = -1;
            for (int j = 0; j < Math.min(lines.length, 2); j++) {
                if (lines[j].contains("-->")) {
                    timingIndex = j;
                    break;
                }
            }
            if (timingIndex < 0) {
                throw new InvalidSubtitleException("Invalid WebVTT block: missing '-->' timing line");
            }
            Matcher matcher = VTT_TIMING.matcher(lines[timingIndex].trim());
            if (!matcher.matches()) {
                throw new InvalidSubtitleException("Invalid WebVTT timestamp: " + lines[timingIndex].trim());
            }
            long startMs = vttToMillis(matcher, 1);
            long endMs = vttToMillis(matcher, 5);
            if (startMs >= endMs) {
                throw new InvalidSubtitleException("WebVTT cue start time must be before end time: " + lines[timingIndex].trim());
            }
            boolean hasText = false;
            for (int j = timingIndex + 1; j < lines.length; j++) {
                if (!lines[j].trim().isEmpty()) {
                    hasText = true;
                    break;
                }
            }
            if (!hasText) {
                throw new InvalidSubtitleException("WebVTT cue has no text: " + lines[timingIndex].trim());
            }
            hasCue = true;
        }
        if (!hasCue) {
            throw new InvalidSubtitleException("WebVTT file contains no cues");
        }
        return normalized.endsWith("\n") ? normalized : normalized + "\n";
    }

    private static boolean isBlockKeyword(String firstLine, String keyword) {
        return firstLine.equals(keyword)
                || firstLine.startsWith(keyword + " ")
                || firstLine.startsWith(keyword + "\t");
    }

    private static long vttToMillis(Matcher matcher, int groupOffset) {
        long hours = matcher.group(groupOffset) != null ? Long.parseLong(matcher.group(groupOffset)) : 0;
        long minutes = Long.parseLong(matcher.group(groupOffset + 1));
        long seconds = Long.parseLong(matcher.group(groupOffset + 2));
        long millis = Long.parseLong(matcher.group(groupOffset + 3));
        return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
    }

    public static boolean isVttFilename(String filename) {
        return filename != null && filename.toLowerCase(Locale.ROOT).endsWith(".vtt");
    }

    public static boolean isSupportedSubtitleFilename(String filename) {
        if (filename == null) {
            return false;
        }
        String lower = filename.toLowerCase(Locale.ROOT);
        return lower.endsWith(".srt") || lower.endsWith(".vtt");
    }

    private static int findTimingLineIndex(String[] lines) {
        for (int i = 0; i < Math.min(lines.length, 2); i++) {
            String trimmed = lines[i].trim();
            if (trimmed.contains("-->")) {
                return i;
            }
            if (i == 0 && !NUMERIC_INDEX.matcher(trimmed).matches()) {
                return -1;
            }
        }
        return -1;
    }

    private static long toMillis(Matcher matcher, int groupOffset) {
        long hours = Long.parseLong(matcher.group(groupOffset));
        long minutes = Long.parseLong(matcher.group(groupOffset + 1));
        long seconds = Long.parseLong(matcher.group(groupOffset + 2));
        if (minutes >= 60 || seconds >= 60) {
            throw new InvalidSubtitleException("Invalid SRT timestamp: minutes and seconds must be < 60");
        }
        String fraction = matcher.group(groupOffset + 3);
        long millis = Long.parseLong((fraction + "00").substring(0, 3));
        return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
    }

    private static String formatTimestamp(long totalMillis) {
        long hours = totalMillis / 3_600_000;
        long minutes = (totalMillis / 60_000) % 60;
        long seconds = (totalMillis / 1000) % 60;
        long millis = totalMillis % 1000;
        return String.format(Locale.ROOT, "%02d:%02d:%02d.%03d", hours, minutes, seconds, millis);
    }

    private static String stripBom(String text) {
        return !text.isEmpty() && text.charAt(0) == '\uFEFF' ? text.substring(1) : text;
    }

    private static String trimBlankLines(String text) {
        String[] lines = text.split("\\n", -1);
        int start = 0;
        int end = lines.length;
        while (start < end && lines[start].trim().isEmpty()) {
            start++;
        }
        while (end > start && lines[end - 1].trim().isEmpty()) {
            end--;
        }
        return String.join("\n", List.of(lines).subList(start, end));
    }
}
