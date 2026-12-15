package com.ensub.subtitle.service;

import com.ensub.subtitle.exception.InvalidSubtitleException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.util.unit.DataSize;

@Component
public class SubtitleUploadValidator {

    public static final long MAX_FILE_SIZE_BYTES = 10L * 1024 * 1024;
    public static final int MAX_LABEL_LENGTH = 150;
    private static final int MAX_FILENAME_LENGTH = 500;

    private final long maxFileSizeBytes;

    public SubtitleUploadValidator() {
        this(DataSize.ofMegabytes(10));
    }

    @Autowired
    public SubtitleUploadValidator(@Value("${app.subtitles.max-file-size:10MB}") DataSize maxFileSize) {
        this.maxFileSizeBytes = maxFileSize.toBytes();
    }

    public ValidatedUpload validate(
            String originalFilename,
            long fileSize,
            byte[] content,
            Long mediaItemId,
            Long episodeId,
            String languageCode,
            String label) {
        if ((mediaItemId == null) == (episodeId == null)) {
            throw new InvalidSubtitleException("Exactly one of mediaItemId or episodeId must be provided");
        }
        if (!SrtToVttConverter.isSupportedSubtitleFilename(originalFilename)) {
            throw new InvalidSubtitleException("Only .srt and .vtt files are supported");
        }
        if (content == null || content.length == 0 || fileSize <= 0) {
            throw new InvalidSubtitleException("Subtitle file is empty");
        }
        if (fileSize > maxFileSizeBytes || content.length > maxFileSizeBytes) {
            throw new InvalidSubtitleException("Subtitle file exceeds maximum size of " + maxFileSizeBytes + " bytes");
        }
        String normalizedLanguage = SubtitleLanguages.normalizeAndValidate(languageCode);
        if (label != null && label.length() > MAX_LABEL_LENGTH) {
            throw new InvalidSubtitleException("label must not exceed " + MAX_LABEL_LENGTH + " characters");
        }

        String cleanedPath = StringUtils.cleanPath(originalFilename).replace('\\', '/');
        String cleanFilename = cleanedPath.substring(cleanedPath.lastIndexOf('/') + 1);
        if (cleanFilename.length() > MAX_FILENAME_LENGTH) {
            cleanFilename = cleanFilename.substring(cleanFilename.length() - MAX_FILENAME_LENGTH);
        }
        return new ValidatedUpload(cleanFilename, normalizedLanguage, label, content);
    }

    public record ValidatedUpload(String originalFilename, String languageCode, String label, byte[] content) {
    }
}
