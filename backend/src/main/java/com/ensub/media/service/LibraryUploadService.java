package com.ensub.media.service;

import com.ensub.media.api.dto.LibraryUploadResponse;
import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.InvalidRequestException;
import com.ensub.media.exception.PayloadTooLargeException;
import com.ensub.media.exception.ResourceNotFoundException;
import com.ensub.media.repository.LibraryFolderRepository;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.util.unit.DataSize;
import org.springframework.web.multipart.MultipartFile;

@Service
public class LibraryUploadService {

    private final LibraryFolderRepository folderRepository;
    private final LibraryPathGuard pathGuard;
    private final MediaScanReconciler reconciler;
    private final MediaScanner mediaScanner;
    private final long maxVideoSizeBytes;
    private final long maxSubtitleSizeBytes;

    public LibraryUploadService(
            LibraryFolderRepository folderRepository,
            LibraryPathGuard pathGuard,
            MediaScanReconciler reconciler,
            MediaScanner mediaScanner,
            @Value("${app.library.upload.max-file-size:20GB}") DataSize maxVideoSize,
            @Value("${app.subtitles.max-file-size:10MB}") DataSize maxSubtitleSize) {
        this.folderRepository = folderRepository;
        this.pathGuard = pathGuard;
        this.reconciler = reconciler;
        this.mediaScanner = mediaScanner;
        this.maxVideoSizeBytes = maxVideoSize.toBytes();
        this.maxSubtitleSizeBytes = maxSubtitleSize.toBytes();
    }

    public UploadOutcome upload(MultipartFile file, long folderId, String subdir) {
        LibraryFolderEntity folder = folderRepository.findWithSourceById(folderId)
                .orElseThrow(() -> new ResourceNotFoundException("Library folder not found: " + folderId));
        if (!folder.isEnabled()) {
            throw new InvalidRequestException("Library folder is disabled");
        }
        if (file == null || file.isEmpty() || file.getSize() <= 0) {
            throw new InvalidRequestException("Uploaded file is empty");
        }

        String fileName = sanitizeFileName(file.getOriginalFilename());
        boolean subtitle = isSubtitleFile(fileName);
        long sizeLimit = subtitle ? maxSubtitleSizeBytes : maxVideoSizeBytes;
        if (file.getSize() > sizeLimit) {
            throw new PayloadTooLargeException("Uploaded file exceeds maximum size of " + sizeLimit + " bytes");
        }

        Path realRoot = pathGuard.requireReadableDirectory(folder.getPath());
        Path targetDir = pathGuard.resolveOrCreateDirectoryInside(realRoot, subdir);
        Path targetFile = targetDir.resolve(fileName).normalize();
        if (!targetFile.startsWith(realRoot)) {
            throw new InvalidRequestException("Target file escapes library folder");
        }
        String localPath = LibraryFileWalker.toLocalPath(realRoot, targetFile);

        if (Files.exists(targetFile)) {
            return registerExisting(folderId, targetFile, localPath, subtitle, false);
        }

        writeAtomically(file, targetDir, targetFile, sizeLimit);
        try {
            return registerExisting(folderId, targetFile, localPath, subtitle, true);
        } catch (RuntimeException e) {
            try {
                Files.deleteIfExists(targetFile);
            } catch (IOException cleanupError) {
                e.addSuppressed(cleanupError);
            }
            throw e;
        }
    }

    private UploadOutcome registerExisting(
            long folderId, Path targetFile, String localPath, boolean subtitle, boolean newlyWritten) {
        if (subtitle) {
            AtomicReference<Long> videoId = new AtomicReference<>();
            mediaScanner.forEachSidecarIndexer(indexer ->
                    videoId.compareAndSet(null, indexer.indexSidecarsForUploadedSubtitle(folderId, localPath)));
            Long matchedVideoId = videoId.get();
            return new UploadOutcome(
                    new LibraryUploadResponse(null, localPath, sizeOf(targetFile), "SUBTITLE", matchedVideoId),
                    newlyWritten);
        }

        MediaSourceItemEntity saved = reconciler.registerUploadedFile(
                folderId, localPath, sizeOf(targetFile), modifiedAtOf(targetFile));
        mediaScanner.indexSidecars(List.of(saved.getId()));
        return new UploadOutcome(
                new LibraryUploadResponse(saved.getId(), localPath, saved.getFileSize(), "VIDEO", saved.getId()),
                newlyWritten);
    }

    private static void writeAtomically(MultipartFile file, Path targetDir, Path targetFile, long sizeLimit) {
        Path partFile = targetDir.resolve(targetFile.getFileName() + ".part");
        try (InputStream input = file.getInputStream()) {
            Files.copy(input, partFile, StandardCopyOption.REPLACE_EXISTING);
            if (Files.size(partFile) > sizeLimit) {
                throw new PayloadTooLargeException("Uploaded file exceeds maximum size of " + sizeLimit + " bytes");
            }
            try {
                Files.move(partFile, targetFile, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(partFile, targetFile, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException | RuntimeException e) {
            try {
                Files.deleteIfExists(partFile);
            } catch (IOException cleanupError) {
                e.addSuppressed(cleanupError);
            }
            if (e instanceof RuntimeException runtime) {
                throw runtime;
            }
            throw new InvalidRequestException("Failed to store uploaded file: " + e.getMessage(), e);
        }
    }

    private static String sanitizeFileName(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank() || originalFilename.indexOf('\0') >= 0) {
            throw new InvalidRequestException("Uploaded file name is required");
        }
        String cleaned = StringUtils.cleanPath(originalFilename).replace('\\', '/');
        String fileName = cleaned.substring(cleaned.lastIndexOf('/') + 1).trim();
        if (fileName.isEmpty() || fileName.equals(".") || fileName.equals("..")) {
            throw new InvalidRequestException("Invalid uploaded file name");
        }
        if (!LibraryFileWalker.isVideoFile(Path.of(fileName)) && !isSubtitleFile(fileName)) {
            throw new InvalidRequestException("Only video (mp4, mkv, avi, webm, m4v, mov) and subtitle (.srt, .vtt) files are supported");
        }
        return fileName;
    }

    private static boolean isSubtitleFile(String fileName) {
        String lower = fileName.toLowerCase(Locale.ROOT);
        return lower.endsWith(".srt") || lower.endsWith(".vtt");
    }

    private static long sizeOf(Path file) {
        try {
            return Files.size(file);
        } catch (IOException e) {
            throw new InvalidRequestException("Cannot read stored file size", e);
        }
    }

    private static Instant modifiedAtOf(Path file) {
        try {
            return Files.getLastModifiedTime(file).toInstant().truncatedTo(ChronoUnit.MICROS);
        } catch (IOException e) {
            throw new InvalidRequestException("Cannot read stored file modification time", e);
        }
    }

    public record UploadOutcome(LibraryUploadResponse response, boolean created) {
    }
}
