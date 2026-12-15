package com.ensub.media.service;

import java.io.IOException;
import java.nio.file.FileVisitOption;
import java.nio.file.FileVisitResult;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.stereotype.Component;

@Component
public class LibraryFileWalker {

    public static final Set<String> VIDEO_EXTENSIONS = Set.of("mp4", "mkv", "avi", "webm", "m4v", "mov");

    public List<ScannedVideoFile> scan(Path folderRoot) throws IOException {
        Path realRoot = folderRoot.toRealPath();
        if (!Files.isDirectory(realRoot) || !Files.isReadable(realRoot)) {
            throw new IOException("Library folder is not a readable directory: " + folderRoot);
        }

        List<ScannedVideoFile> files = new ArrayList<>();
        Files.walkFileTree(
                realRoot,
                EnumSet.noneOf(FileVisitOption.class),
                Integer.MAX_VALUE,
                new SimpleFileVisitor<Path>() {
                    @Override
                    public FileVisitResult preVisitDirectory(Path dir, BasicFileAttributes attrs) {
                        if (!Files.isReadable(dir) || !isInsideRoot(realRoot, dir)) {
                            return FileVisitResult.SKIP_SUBTREE;
                        }
                        return FileVisitResult.CONTINUE;
                    }

                    @Override
                    public FileVisitResult visitFile(Path file, BasicFileAttributes attrs) {
                        if (attrs.isRegularFile() && isVideoFile(file) && isInsideRoot(realRoot, file)) {
                            files.add(new ScannedVideoFile(
                                    toLocalPath(realRoot, file),
                                    attrs.size(),
                                    attrs.lastModifiedTime().toInstant()
                                            .truncatedTo(java.time.temporal.ChronoUnit.MICROS)));
                        }
                        return FileVisitResult.CONTINUE;
                    }

                    @Override
                    public FileVisitResult visitFileFailed(Path file, IOException exc) {
                        return FileVisitResult.CONTINUE;
                    }
                });
        return files;
    }

    public static boolean isVideoFile(Path file) {
        Path name = file.getFileName();
        if (name == null) {
            return false;
        }
        String fileName = name.toString();
        int dot = fileName.lastIndexOf('.');
        if (dot <= 0 || dot == fileName.length() - 1) {
            return false;
        }
        return VIDEO_EXTENSIONS.contains(fileName.substring(dot + 1).toLowerCase(Locale.ROOT));
    }

    public static String toLocalPath(Path root, Path file) {
        return root.relativize(file).toString().replace('\\', '/');
    }

    private static boolean isInsideRoot(Path realRoot, Path path) {
        try {
            return path.toRealPath().startsWith(realRoot);
        } catch (IOException | SecurityException e) {
            return false;
        }
    }
}
