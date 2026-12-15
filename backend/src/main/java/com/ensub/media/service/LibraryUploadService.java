package com.ensub.media.service;

import com.ensub.media.api.dto.MediaFileResponse;
import com.ensub.media.domain.LibraryFolderEntity;
import com.ensub.media.domain.MediaSourceItemEntity;
import com.ensub.media.exception.InvalidRequestException;
import com.ensub.media.exception.ResourceNotFoundException;
import com.ensub.media.repository.LibraryFolderRepository;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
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
    private final long maxFileSizeBytes;

    public LibraryUploadService(
            LibraryFolderRepository folderRepository,
            LibraryPathGuard pathGuard,
            MediaScanReconciler reconciler,
            MediaScanner mediaScanner,
            @Value("${app.library.upload.max-file-size:20GB}") DataSize maxFileSize) {
        this.folderRepository = folderRepository;
        this.pathGuard = pathGuard;
        this.reconciler = reconciler;
        this.mediaScanner = mediaScanner;
        this.maxFileSizeBytes = maxFileSize.toBytes();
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
        if (file.getSize() > maxFileSizeBytes) {
            throw new InvalidRequestException("Uploaded file exceeds maximum size of " + maxFileSizeBytes + " bytes");
        }

        String fileName = sanitizeVideoFileName(file.getOriginalFilename());
        Path realRoot = pathGuard.requireReadableDirectory(folder.getPath());
        Path targetDir = pathGuard.resolveOrCreateDirectoryInside(realRoot, subdir);
        Path targetFile = targetDir.resolve(fileName).normalize();
        if (!targetFile.startsWith(realRoot)) {
            throw new InvalidRequestException("Target file escapes library folder");
        }
        String localPath = LibraryFileWalker.toLocalPath(realRoot, targetFile);

        if (Files.exists(targetFile)) {
            MediaSourceItemEntity existing = reconciler.registerUploadedFile(
                    folderId, localPath, sizeOf(targetFile), modifiedAtOf(targetFile));
            mediaScanner.indexSidecars(List.of(existing.getId()));
            return new UploadOutcome(MediaFileResponse.from(existing), false);
        }

        try (InputStream input = file.getInputStream()) {
            Files.copy(input, targetFile);
        } catch (IOException e) {
            throw new InvalidRequestException("Failed to store uploaded file: " + e.getMessage(), e);
        }

        final MediaSourceItemEntity saved;
        try {
            saved = reconciler.registerUploadedFile(
                    folderId, localPath, sizeOf(targetFile), modifiedAtOf(targetFile));
        } catch (RuntimeException e) {
            try {
                Files.deleteIfExists(targetFile);
            } catch (IOException cleanupError) {
                e.addSuppressed(cleanupError);
            }
            throw e;
        }

        mediaScanner.indexSidecars(List.of(saved.getId()));
        return new UploadOutcome(MediaFileResponse.from(saved), true);
    }

    private static String sanitizeVideoFileName(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank() || originalFilename.indexOf('\0') >= 0) {
            throw new InvalidRequestException("Uploaded file name is required");
        }
        String cleaned = StringUtils.cleanPath(originalFilename).replace('\\', '/');
        String fileName = cleaned.substring(cleaned.lastIndexOf('/') + 1).trim();
        if (fileName.isEmpty() || fileName.equals(".") || fileName.equals("..")) {
            throw new InvalidRequestException("Invalid uploaded file name");
        }
        if (!LibraryFileWalker.isVideoFile(Path.of(fileName))) {
            throw new InvalidRequestException("Only video files (mp4, mkv, avi, webm, m4v, mov) are supported");
        }
        return fileName;
    }

    private static long sizeOf(Path file) {
        try {
            return Files.size(file);
        } catch (IOException e) {
            throw new InvalidRequestException("Cannot read stored file size", e);
        }
    }

    private static java.time.Instant modifiedAtOf(Path file) {
        try {
            return Files.getLastModifiedTime(file).toInstant();
        } catch (IOException e) {
            throw new InvalidRequestException("Cannot read stored file modification time", e);
        }
    }

    public record UploadOutcome(MediaFileResponse file, boolean created) {
    }
}
