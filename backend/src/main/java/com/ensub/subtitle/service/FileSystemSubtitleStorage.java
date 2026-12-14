package com.ensub.subtitle.service;

import com.ensub.subtitle.exception.InvalidSubtitleException;
import com.ensub.subtitle.exception.SubtitleNotFoundException;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class FileSystemSubtitleStorage implements SubtitleStorage {

    private static final String KEY_PATTERN = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\.vtt";

    private final Path storageDir;

    public FileSystemSubtitleStorage(@Value("${app.subtitles.storage-dir:./data/subtitles}") String storageDir) {
        this.storageDir = Path.of(storageDir);
    }

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(storageDir);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot create subtitle storage directory: " + storageDir, e);
        }
    }

    @Override
    public String save(byte[] content) {
        String key = UUID.randomUUID() + ".vtt";
        try {
            Files.write(resolveKey(key), content, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
            return key;
        } catch (IOException e) {
            throw new IllegalStateException("Failed to write subtitle file to storage", e);
        }
    }

    @Override
    public byte[] load(String storageKey) {
        Path file = resolveExisting(storageKey);
        try {
            return Files.readAllBytes(file);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to read subtitle file from storage", e);
        }
    }

    @Override
    public void delete(String storageKey) {
        Path file = resolveSafePath(storageKey);
        try {
            Files.deleteIfExists(file);
        } catch (IOException e) {
            throw new IllegalStateException("Failed to delete subtitle file from storage", e);
        }
    }

    private Path resolveExisting(String storageKey) {
        Path file = resolveSafePath(storageKey);
        if (!Files.isRegularFile(file)) {
            throw new SubtitleNotFoundException("Subtitle file is missing from storage");
        }
        try {
            Path realFile = file.toRealPath();
            if (!realFile.startsWith(storageDir.toRealPath())) {
                throw new InvalidSubtitleException("Subtitle file escapes storage directory");
            }
            return realFile;
        } catch (IOException e) {
            throw new SubtitleNotFoundException("Subtitle file is missing from storage");
        }
    }

    private Path resolveSafePath(String storageKey) {
        if (storageKey == null || !storageKey.matches(KEY_PATTERN)) {
            throw new InvalidSubtitleException("Invalid subtitle storage key");
        }
        try {
            Path realRoot = storageDir.toRealPath();
            Path candidate = realRoot.resolve(storageKey).normalize();
            if (!candidate.startsWith(realRoot)) {
                throw new InvalidSubtitleException("Subtitle storage key escapes storage directory");
            }
            return candidate;
        } catch (IOException e) {
            throw new IllegalStateException("Subtitle storage directory is unavailable", e);
        }
    }

    private Path resolveKey(String storageKey) {
        return storageDir.resolve(storageKey).normalize();
    }
}
