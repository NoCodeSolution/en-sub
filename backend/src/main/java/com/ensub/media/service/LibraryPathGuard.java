package com.ensub.media.service;

import com.ensub.media.exception.InvalidRequestException;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.util.Optional;
import org.springframework.stereotype.Component;

@Component
public class LibraryPathGuard {

    public Path requireReadableDirectory(String rawPath) {
        if (rawPath == null || rawPath.isBlank()) {
            throw new InvalidRequestException("Folder path must not be blank");
        }
        final Path realPath;
        try {
            realPath = Path.of(rawPath.trim()).toRealPath();
        } catch (InvalidPathException | IOException | SecurityException e) {
            throw new InvalidRequestException("Folder path does not exist or cannot be resolved: " + rawPath, e);
        }
        if (!Files.isDirectory(realPath)) {
            throw new InvalidRequestException("Path is not a directory: " + rawPath);
        }
        if (!Files.isReadable(realPath)) {
            throw new InvalidRequestException("Directory is not readable: " + rawPath);
        }
        return realPath;
    }

    public boolean overlaps(Path first, Path second) {
        return first.startsWith(second) || second.startsWith(first);
    }

    public boolean isLexicallyInside(Path folderRoot, String localPath) {
        Optional<Path> relative = normalizeRelativePath(localPath);
        if (relative.isEmpty()) {
            return false;
        }
        try {
            Path realRoot = folderRoot.toRealPath();
            Path candidate = realRoot.resolve(relative.get()).normalize();
            return !candidate.equals(realRoot) && candidate.startsWith(realRoot);
        } catch (IOException | SecurityException e) {
            return false;
        }
    }

    public Optional<Path> resolveFileInside(Path folderRoot, String localPath) {
        Optional<Path> relative = normalizeRelativePath(localPath);
        if (relative.isEmpty()) {
            return Optional.empty();
        }
        try {
            Path realRoot = folderRoot.toRealPath();
            Path candidate = realRoot.resolve(relative.get()).normalize();
            if (!candidate.startsWith(realRoot)) {
                return Optional.empty();
            }
            Path realFile = candidate.toRealPath();
            if (!realFile.startsWith(realRoot)) {
                return Optional.empty();
            }
            if (!Files.isRegularFile(realFile) || !Files.isReadable(realFile)) {
                return Optional.empty();
            }
            return Optional.of(realFile);
        } catch (IOException | SecurityException e) {
            return Optional.empty();
        }
    }

    public Path resolveOrCreateDirectoryInside(Path folderRoot, String subdir) {
        if (subdir == null || subdir.isBlank()) {
            return requireReadableDirectory(folderRoot.toString());
        }
        Optional<Path> relative = normalizeRelativePath(subdir);
        if (relative.isEmpty()) {
            throw new InvalidRequestException("Invalid subdirectory path: " + subdir);
        }
        try {
            Path realRoot = folderRoot.toRealPath();
            Path current = realRoot;
            for (Path segment : relative.get()) {
                current = current.resolve(segment);
                if (Files.exists(current, java.nio.file.LinkOption.NOFOLLOW_LINKS)) {
                    if (Files.isSymbolicLink(current)) {
                        Path realSegment = current.toRealPath();
                        if (!realSegment.startsWith(realRoot) || !Files.isDirectory(realSegment)) {
                            throw new InvalidRequestException("Subdirectory escapes library folder: " + subdir);
                        }
                        current = realSegment;
                    } else if (!Files.isDirectory(current)) {
                        throw new InvalidRequestException("Path segment is not a directory: " + current);
                    }
                } else {
                    Files.createDirectory(current);
                }
            }
            Path realDir = current.toRealPath();
            if (!realDir.startsWith(realRoot) || !Files.isDirectory(realDir) || !Files.isWritable(realDir)) {
                throw new InvalidRequestException("Subdirectory is not a writable directory inside library: " + subdir);
            }
            return realDir;
        } catch (IOException | SecurityException e) {
            throw new InvalidRequestException("Cannot prepare subdirectory: " + subdir, e);
        }
    }

    private Optional<Path> normalizeRelativePath(String localPath) {
        if (localPath == null || localPath.isBlank() || localPath.indexOf('\0') >= 0) {
            return Optional.empty();
        }
        String unified = localPath.replace('\\', '/');
        if (unified.startsWith("/") || hasWindowsDrivePrefix(unified)) {
            return Optional.empty();
        }
        try {
            Path relative = Path.of(unified).normalize();
            if (relative.isAbsolute() || relative.startsWith("..")) {
                return Optional.empty();
            }
            String normalized = relative.toString();
            if (normalized.isEmpty() || normalized.equals(".")) {
                return Optional.empty();
            }
            return Optional.of(relative);
        } catch (InvalidPathException e) {
            return Optional.empty();
        }
    }

    private static boolean hasWindowsDrivePrefix(String path) {
        return path.length() >= 2 && Character.isLetter(path.charAt(0)) && path.charAt(1) == ':';
    }
}
